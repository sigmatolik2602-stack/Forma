import hashlib
import hmac
import json
import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field, ValidationError

from backend import main as core

router = APIRouter(prefix=core.API)


async def read_body(request, limit=32_000):
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > limit:
            core.fail(413, "file_too_large")
    return bytes(data)


class Payment(BaseModel):
    event_id: str = Field(min_length=1, max_length=150)
    transaction_id: str = Field(min_length=1, max_length=150)
    organization_id: str = Field(min_length=1, max_length=80)
    action: Literal["paid", "cancelled", "refunded"]
    days: int = Field(default=0, ge=0, le=366)


@router.post("/payments/webhook")
async def payment(request: Request):
    key = os.getenv("FORMA_PAYMENT_WEBHOOK_KEY", "")
    if not core.billing_enabled() or len(key) < 32:
        core.fail(503, "payments_unavailable")
    stamp = request.headers.get("X-Forma-Timestamp", "")
    if not re.fullmatch(r"[0-9]{10}", stamp) or abs(core.now().timestamp() - int(stamp)) > 300:
        core.fail(401, "invalid_signature")
    data = await read_body(request)
    signature = hmac.new(key.encode(), stamp.encode() + b"." + data, hashlib.sha256).hexdigest()
    supplied = request.headers.get("X-Forma-Signature", "")
    if not re.fullmatch(r"[0-9a-f]{64}", supplied) or not hmac.compare_digest(signature, supplied):
        core.fail(401, "invalid_signature")
    try:
        body = Payment.model_validate_json(data)
    except ValidationError:
        core.fail(422, "invalid_payment")
    if (body.days > 0) != (body.action == "paid"):
        core.fail(422, "invalid_payment")
    with core.db(True) as connection:
        observed = connection.execute("SELECT digest FROM payment_events WHERE id=?", (body.event_id,)).fetchone()
        digest = hashlib.sha256(body.model_dump_json().encode()).hexdigest()
        if observed:
            if observed["digest"] != digest:
                core.fail(409, "payment_event_conflict")
            return {"accepted": True}
        org = connection.execute("SELECT * FROM organizations WHERE id=?", (body.organization_id,)).fetchone()
        if not org:
            core.fail(404, "not_found")
        previous = connection.execute("SELECT * FROM payment_transactions WHERE id=?", (body.transaction_id,)).fetchone()
        if previous and previous["org"] != body.organization_id:
            core.fail(409, "payment_event_conflict")
        if body.action == "paid" and not previous:
            expiry = max(core.now(), datetime.fromisoformat(org["expires"])) + timedelta(days=body.days)
            connection.execute("UPDATE organizations SET expires=?, lifecycle=CASE WHEN lifecycle='trial' THEN 'standard' ELSE lifecycle END WHERE id=?",
                               (expiry.astimezone(timezone.utc).isoformat(), org["id"]))
        if not previous:
            connection.execute("INSERT INTO payment_transactions VALUES(?,?,?)",
                               (body.transaction_id, org["id"], body.action))
        elif body.action == "refunded" or (body.action == "cancelled" and previous["status"] == "paid"):
            connection.execute("UPDATE payment_transactions SET status=? WHERE id=?",
                               (body.action, body.transaction_id))
        connection.execute("INSERT INTO payment_events VALUES(?,?,?,?,?)",
                           (body.event_id, body.transaction_id, digest, body.action, core.now().isoformat()))
        return {"accepted": True}


@router.get("/admin/payment-events")
def payment_events(request: Request, offset: int = 0):
    from backend.admin import identity
    with core.db() as connection:
        identity(connection, request)
        rows = connection.execute("""SELECT e.id, e.transaction_id, e.action, e.created, t.org
            FROM payment_events e JOIN payment_transactions t ON t.id=e.transaction_id
            ORDER BY e.created DESC LIMIT 50 OFFSET ?""", (max(0, offset),))
        return [dict(row) for row in rows]


def telegram_configured():
    secret = os.getenv("FORMA_TELEGRAM_WEBHOOK_SECRET", "")
    bot = os.getenv("FORMA_TELEGRAM_BOT", "")
    return bool(re.fullmatch(r"[A-Za-z0-9_-]{24,256}", secret) and re.fullmatch(r"[A-Za-z0-9_]{5,32}", bot))


@router.get("/telegram")
def telegram_status(request: Request):
    with core.db() as connection:
        user = core.member(connection, request)
        linked = connection.execute("SELECT 1 FROM telegram_links WHERE user_id=?", (user["id"],)).fetchone()
        return {"configured": telegram_configured(), "linked": bool(linked)}


@router.post("/telegram/link")
def telegram_link(request: Request):
    if not telegram_configured():
        core.fail(503, "telegram_unavailable")
    with core.db(True) as connection:
        user = core.member(connection, request)
        code = secrets.token_urlsafe(24)
        connection.execute("DELETE FROM telegram_codes WHERE user_id=? OR expires<=?", (user["id"], core.now().timestamp()))
        connection.execute("INSERT INTO telegram_codes VALUES(?,?,?)",
                           (core.token_hash(code), user["id"], core.now().timestamp() + 600))
    return {"url": f"https://t.me/{os.environ['FORMA_TELEGRAM_BOT']}?start={code}"}


@router.delete("/telegram/link")
def telegram_unlink(request: Request):
    with core.db(True) as connection:
        user = core.member(connection, request)
        connection.execute("DELETE FROM telegram_links WHERE user_id=?", (user["id"],))
        connection.execute("DELETE FROM telegram_codes WHERE user_id=?", (user["id"],))
    return {"linked": False}


def telegram_reply(chat_id, text):
    return {"method": "sendMessage", "chat_id": chat_id, "text": text}


@router.post("/telegram/webhook")
async def telegram_webhook(request: Request):
    if not telegram_configured():
        core.fail(503, "telegram_unavailable")
    supplied = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "").encode()
    if not hmac.compare_digest(os.environ["FORMA_TELEGRAM_WEBHOOK_SECRET"].encode(), supplied):
        core.fail(401, "invalid_signature")
    try:
        update = json.loads(await read_body(request, 64_000))
        update_id = update["update_id"]
        message = update["message"]
        chat = message["chat"]
        sender = message["from"]
        text = message.get("text", "")
        if chat["type"] != "private" or type(update_id) is not int or type(chat["id"]) is not int or chat["id"] != sender["id"]:
            return {"ok": True}
    except (ValueError, KeyError, TypeError, AttributeError):
        return {"ok": True}
    if not isinstance(text, str):
        return {"ok": True}
    chat_id = str(chat["id"])
    with core.db(True) as connection:
        recorded = connection.execute("INSERT INTO telegram_updates VALUES(?,?) ON CONFLICT DO NOTHING",
                                      (update_id, core.now().timestamp()))
        if recorded.rowcount != 1:
            return {"ok": True}
        connection.execute("DELETE FROM telegram_updates WHERE created<?", (core.now().timestamp() - 86400 * 7,))
        paragraph = text.split(maxsplit=1)
        command = paragraph[0] if paragraph else ""
        argument = paragraph[1] if len(paragraph) > 1 else ""
        if command == "/start" and re.fullmatch(r"[A-Za-z0-9_-]{32}", argument):
            code = connection.execute("SELECT * FROM telegram_codes WHERE hash=? AND expires>?",
                                      (core.token_hash(argument), core.now().timestamp())).fetchone()
            if not code:
                return telegram_reply(chat_id, "Ссылка недействительна. Запросите новую в Forma.")
            bound = connection.execute("SELECT user_id FROM telegram_links WHERE chat_id=?", (chat_id,)).fetchone()
            if bound and bound["user_id"] != code["user_id"]:
                return telegram_reply(chat_id, "Этот Telegram уже привязан. Отвяжите его в Forma.")
            connection.execute("DELETE FROM telegram_links WHERE user_id=?", (code["user_id"],))
            connection.execute("INSERT INTO telegram_links VALUES(?,?)", (chat_id, code["user_id"]))
            connection.execute("DELETE FROM telegram_codes WHERE hash=?", (code["hash"],))
            return telegram_reply(chat_id, "Аккаунт привязан. Доступны /status, /draft certificate и /draft letter.")
        user = connection.execute("""SELECT o.expires,o.suspended,o.lifecycle,o.grace_until,u.org,u.role FROM telegram_links l
            JOIN users u ON u.id=l.user_id JOIN organizations o ON o.id=u.org WHERE l.chat_id=?""", (chat_id,)).fetchone()
        if not user:
            return telegram_reply(chat_id, "Откройте настройки Forma и привяжите Telegram.")
        if command == "/status":
            label = {"active": "активна", "free": "бесплатная", "expired": "истекла", "suspended": "приостановлена", "trial": "пробная", "grace": "льготный период", "archived": "архивирована"}[core.license_status(user)]
            return telegram_reply(chat_id, f"Лицензия {label}. Дата окончания {user['expires'][:10]}.")
        if command == "/draft":
            if user["role"] not in ("owner", "admin", "editor") or not core.license_writable(user):
                return telegram_reply(chat_id, "Создание черновиков отключено для вашего аккаунта.")
            template = next((item for item in core.TEMPLATES if item["id"] == argument), None)
            if not template:
                return telegram_reply(chat_id, "Укажите /draft certificate или /draft letter.")
            document = core.insert_document(connection, user["org"], core.Document(
                title=template["titles"]["ru"], body=template["bodies"]["ru"], category=template["category"], mode=template["mode"]))
            base = os.getenv("FORMA_PUBLIC_URL", "").rstrip("/")
            if base.startswith("https://"):
                return telegram_reply(chat_id, f"Черновик сохранён. Открыть в Forma: {base}/?document={document['id']}")
            return telegram_reply(chat_id, "Черновик сохранён в разделе «Документы» приложения Forma.")
        return telegram_reply(chat_id, "Доступны /status, /draft certificate и /draft letter.")
