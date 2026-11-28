import base64
import hashlib
import hmac
import secrets
import struct
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Request
from pydantic import AwareDatetime, BaseModel, Field

from backend import main as core

router = APIRouter(prefix=core.API + "/admin")


def otp(secret, counter):
    key = base64.b32decode(secret, casefold=True)
    digest = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    start = digest[-1] & 15
    value = int.from_bytes(digest[start:start + 4], "big") & 0x7FFFFFFF
    return f"{value % 1000000:06d}"


def identity(c, request, verified=True):
    user = core.member(c, request)
    session = core.token_hash(request.cookies.get("forma_session", ""))
    row = c.execute("SELECT * FROM platform_admins WHERE user_id=?", (user["id"],)).fetchone()
    if not row:
        core.fail(403, "permission_denied")
    if verified:
        proof = c.execute("SELECT expires FROM admin_proofs WHERE session=?", (session,)).fetchone()
        if not proof or proof["expires"] <= core.now().timestamp():
            core.fail(403, "mfa_required")
    return row, session


class Code(BaseModel):
    code: str = Field(pattern=r"^[0-9]{6}$")


@router.post("/mfa")
def mfa(body: Code, request: Request):
    stamp = core.now().timestamp()
    success = False
    with core.db(True) as c:
        user, session = identity(c, request, verified=False)
        c.execute("DELETE FROM admin_attempts WHERE time<?", (stamp - 300,))
        count = c.execute("SELECT count(*) FROM admin_attempts WHERE user_id=?", (user["user_id"],)).fetchone()[0]
        if count >= 8:
            core.fail(429, "too_many_attempts")
        counter = int(stamp // 30)
        for tick in (counter - 1, counter, counter + 1):
            if tick > user["last_counter"] and hmac.compare_digest(otp(user["secret"], tick), body.code):
                c.execute("UPDATE platform_admins SET last_counter=? WHERE user_id=?", (tick, user["user_id"]))
                c.execute("INSERT INTO admin_proofs VALUES(?,?) ON CONFLICT(session) DO UPDATE SET expires=excluded.expires", (session, stamp + 900))
                success = True
                break
        if not success:
            c.execute("INSERT INTO admin_attempts VALUES(?,?)", (user["user_id"], stamp))
    if not success:
        core.fail(401, "invalid_mfa")
    return {"verified": True}


class NewOrganization(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(max_length=254)
    password: str = Field(min_length=12, max_length=256)
    expires: AwareDatetime
    reason: str = Field(min_length=3, max_length=500)
    trial: bool = False


@router.post("/organizations", status_code=201)
def create_organization(body: NewOrganization, request: Request):
    from backend.organization import insert_user
    if body.expires <= core.now() or not body.name.strip() or len(body.reason.strip()) < 3:
        core.fail(422, "invalid_organization")
    with core.db(True) as c:
        actor, _ = identity(c, request)
        org = core.new_id()
        expiry = body.expires.astimezone(timezone.utc).isoformat()
        c.execute("INSERT INTO organizations(id,name,expires,lifecycle) VALUES(?,?,?,?)",
                  (org, body.name.strip(), expiry, "trial" if body.trial else "standard"))
        user = insert_user(c, org, body.email, body.password, "owner")
        c.execute("INSERT INTO admin_audit VALUES(?,?,?,?,?,?,?,?,?)",
                  (core.new_id(), actor["user_id"], org, "create", body.reason.strip(), expiry, 0, expiry, core.now().isoformat()))
        return {"id": org, "owner": user}


@router.get("/organizations")
def organizations(request: Request, q: str = "", offset: int = 0):
    with core.db() as c:
        identity(c, request)
        rows = c.execute("""
            SELECT o.*, (SELECT count(*) FROM users WHERE org=o.id) AS users
            FROM organizations o WHERE instr(FORMA_FOLD(o.name),?)>0
            ORDER BY FORMA_FOLD(o.name),o.id LIMIT 50 OFFSET ?
        """, (q[:120].casefold(), max(offset, 0)))
        return [dict(row) | {"status": core.license_status(row)} for row in rows]


class Change(BaseModel):
    reason: str = Field(min_length=3, max_length=500)
    expires: AwareDatetime | None = None


def change_license(key, body, request, operation):
    reason = body.reason.strip()
    if len(reason) < 3:
        core.fail(422, "reason_required")
    expiry = body.expires.astimezone(timezone.utc).isoformat() if body.expires else None
    if operation == "extend" and (body.expires is None or body.expires <= core.now()):
        core.fail(422, "future_expiry_required")
    with core.db(True) as c:
        admin, _ = identity(c, request)
        row = c.execute("SELECT * FROM organizations WHERE id=?", (key,)).fetchone()
        if not row:
            core.fail(404, "not_found")
        if operation == "extend" and body.expires <= datetime.fromisoformat(row["expires"]):
            core.fail(422, "extension_must_increase")
        suspended = row["suspended"] if operation == "extend" else int(operation == "suspend")
        expires = expiry if operation == "extend" else row["expires"]
        stage = row["lifecycle"]
        if operation == "extend" and stage == "trial":
            stage = "standard"
        c.execute("UPDATE organizations SET expires=?,suspended=?,lifecycle=? WHERE id=?", (expires, suspended, stage, key))
        c.execute("INSERT INTO admin_audit VALUES(?,?,?,?,?,?,?,?,?)",
                  (core.new_id(), admin["user_id"], key, operation, reason, row["expires"], row["suspended"], expires, core.now().isoformat()))
        return {"expires": expires, "suspended": bool(suspended)}


@router.post("/licenses/{key}/extend")
def extend(key: str, body: Change, request: Request):
    return change_license(key, body, request, "extend")


@router.post("/licenses/{key}/suspend")
def suspend(key: str, body: Change, request: Request):
    return change_license(key, body, request, "suspend")


@router.post("/licenses/{key}/resume")
def resume(key: str, body: Change, request: Request):
    return change_license(key, body, request, "resume")


class Archive(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    reason: str = Field(min_length=3, max_length=500)


@router.post("/organizations/{key}/archive")
def archive_company(key: str, body: Archive, request: Request):
    with core.db(True) as c:
        actor, _ = identity(c, request)
        row = c.execute("SELECT * FROM organizations WHERE id=?", (key,)).fetchone()
        if not row:
            core.fail(404, "not_found")
        if body.name != row["name"] or len(body.reason.strip()) < 3:
            core.fail(422, "organization_confirmation_required")
        if row["lifecycle"] != "archived":
            c.execute("UPDATE organizations SET lifecycle='archived' WHERE id=?", (key,))
            c.execute("INSERT INTO admin_audit VALUES(?,?,?,?,?,?,?,?,?)",
                      (core.new_id(), actor["user_id"], key, "archive", body.reason.strip(), row["expires"],
                       row["suspended"], row["expires"], core.now().isoformat()))
        return {"status": "archived"}


@router.post("/licenses/{key}/grace")
def grace(key: str, body: Change, request: Request):
    with core.db(True) as c:
        actor, _ = identity(c, request)
        row = c.execute("SELECT * FROM organizations WHERE id=?", (key,)).fetchone()
        if not row:
            core.fail(404, "not_found")
        expires = datetime.fromisoformat(row["expires"])
        if not body.expires or body.expires <= max(expires, core.now()) or body.expires > expires + timedelta(days=30):
            core.fail(422, "invalid_grace_expiry")
        end = body.expires.astimezone(timezone.utc).isoformat()
        c.execute("UPDATE organizations SET grace_until=? WHERE id=?", (end, key))
        c.execute("INSERT INTO admin_audit VALUES(?,?,?,?,?,?,?,?,?)",
                  (core.new_id(), actor["user_id"], key, "grace", body.reason.strip(), row["expires"],
                   row["suspended"], end, core.now().isoformat()))
        return {"grace_until": end}


@router.get("/audit")
def audit(request: Request, offset: int = 0):
    with core.db() as c:
        identity(c, request)
        return [dict(row) for row in c.execute("SELECT * FROM admin_audit ORDER BY created DESC LIMIT 50 OFFSET ?", (max(0, offset),))]


def enroll(c, email):
    user = c.execute("SELECT id FROM users WHERE email=?", (email.lower().strip(),)).fetchone()
    if not user:
        raise ValueError("Unknown account")
    seed = base64.b32encode(secrets.token_bytes(20)).decode()
    c.execute("INSERT INTO platform_admins VALUES(?,?,-1)", (user["id"], seed))
    return seed
