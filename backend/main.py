import csv
import hashlib
import hmac
import io
import json
import os
import re
import secrets
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
from zoneinfo import ZoneInfo

import qrcode
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from fpdf import FPDF
from fpdf.errors import FPDFException
from openpyxl import load_workbook
from pydantic import BaseModel, Field, field_validator

from backend import database, flow, studio
from backend.limits import Limiter

ROOT = Path(__file__).resolve().parents[1]
DB = Path(os.environ.get("FORMA_DB", ROOT / "data/forma.db"))
FONT = os.environ.get("FORMA_FONT", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")
API = "/api/v1"
app = FastAPI(title="Forma API", version="0.1.0")
LANGUAGES = ("ru", "uz", "en")
CATEGORIES = ("contract", "certificate", "order", "reference", "invoice", "other", "diploma", "directive",
              "decision", "minutes", "act", "recommendation", "letter", "application", "notification",
              "policy", "instruction", "power_of_attorney", "proposal", "specification")
verification_limit = Limiter(120, 60)
VARIABLE = re.compile(r"\{\{\s*([\w.]+)\s*\}\}")


def now():
    return datetime.now(timezone.utc)


def new_id():
    return str(uuid4())


def database_url():
    return os.getenv("FORMA_DATABASE_URL") or None


def db(write=False):
    return database.connect(DB, database_url(), write)


def password_hash(password, salt):
    return hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1).hex()


def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def initialize():
    postgres = bool(database_url())
    schema = (ROOT / "backend/schema.sql").read_text()
    with db(postgres) as c:
        if not postgres:
            c.execute("PRAGMA journal_mode=WAL")
        database.migrate(c, schema, postgres)
    with db(True) as c:
        if not postgres:
            database.migrate_sqlite_columns(c)
        c.execute("""INSERT INTO template_revisions(template_id,version,payload,status,created,author)
                     SELECT id,version,payload,status,created,NULL FROM templates WHERE version=1
                     ON CONFLICT(template_id,version) DO NOTHING""")
        email = os.getenv("FORMA_BOOTSTRAP_EMAIL")
        password = os.getenv("FORMA_BOOTSTRAP_PASSWORD")
        if email and password and not c.execute("SELECT 1 FROM users LIMIT 1").fetchone():
            if len(password) < 12:
                raise RuntimeError("FORMA_BOOTSTRAP_PASSWORD requires at least 12 characters")
            org = new_id()
            c.execute("INSERT INTO organizations(id,name,expires) VALUES(?,?,?)",
                      (org, os.getenv("FORMA_ORGANIZATION", "iMax IT Company"), "2099-01-01T00:00:00+00:00"))
            salt = secrets.token_hex(16)
            c.execute("INSERT INTO users VALUES(?,?,?,?,?,?)",
                      (new_id(), org, email.strip().lower(), salt, password_hash(password, salt), "owner"))


@app.on_event("startup")
def startup():
    initialize()


@app.middleware("http")
async def request_security(request: Request, call_next):
    request_id = new_id()
    origin = request.headers.get("origin")
    allowed = os.getenv("FORMA_PUBLIC_URL", "").rstrip("/")
    trusted_origin = allowed or f"{request.url.scheme}://{request.url.netloc}"
    request.state.request_id = request_id
    if request.method not in ("GET", "HEAD", "OPTIONS") and origin and origin != trusted_origin:
        return JSONResponse({"code": "invalid_origin", "message": "invalid_origin", "details": None,
                             "request_id": request_id}, status_code=403, headers={"X-Request-ID": request_id})
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Content-Security-Policy"] = "default-src 'self'; style-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'"
    if request.url.path.startswith(API):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(HTTPException)
async def api_error(request, error):
    return JSONResponse({"code": error.detail, "message": error.detail, "details": None,
                         "request_id": request.state.request_id}, status_code=error.status_code,
                        headers=error.headers)


def fail(status, code):
    raise HTTPException(status, code)


def member(c, request, action="read"):
    token = request.cookies.get("forma_session", "")
    row = c.execute("""SELECT u.id, u.org, u.email, u.role, o.name, o.expires, o.suspended, o.lifecycle, o.grace_until
                       FROM sessions s JOIN users u ON u.id=s.user_id
                       JOIN organizations o ON o.id=u.org WHERE s.token=? AND s.expires>?""",
                    (token_hash(token), now().timestamp())).fetchone()
    if not row:
        fail(401, "login_required")
    rights = {"owner": {"edit", "issue"}, "admin": {"edit", "issue"},
              "editor": {"edit"}, "approver": {"issue"}, "viewer": set()}
    if action != "read":
        if action not in rights.get(row["role"], set()):
            fail(403, "permission_denied")
        if not license_writable(row):
            fail(403, "license_inactive")
    return row


def billing_enabled():
    return os.getenv("FORMA_BILLING_ENABLED", "").strip().lower() in ("1", "true")


def license_status(row):
    if row["lifecycle"] == "archived":
        return "archived"
    if row["suspended"]:
        return "suspended"
    if not billing_enabled():
        return "free"
    stamp = now()
    if datetime.fromisoformat(row["expires"]) > stamp:
        return "trial" if row["lifecycle"] == "trial" else "active"
    if row["grace_until"] and datetime.fromisoformat(row["grace_until"]) > stamp:
        return "grace"
    return "expired"


def license_writable(row):
    return license_status(row) in ("active", "trial", "grace", "free")


class Login(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=256)


@app.get(API + "/health")
def health():
    with db() as c:
        c.execute("SELECT 1").fetchone()
    return {"status": "ok"}


@app.post(API + "/auth/login")
def login(body: Login, request: Request, response: Response):
    email = body.email.strip().lower()
    ip = request.client.host if request.client else "unknown"
    window = now().timestamp() - 300
    with db(True) as c:
        c.execute("DELETE FROM login_attempts WHERE time<?", (window,))
        count = c.execute("SELECT count(*) FROM login_attempts WHERE ip=?", (ip,)).fetchone()[0]
        if count >= 20:
            fail(429, "too_many_attempts")
        c.execute("INSERT INTO login_attempts VALUES(?,?)", (ip, now().timestamp()))
        user = c.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
        salt = user["salt"] if user else "0" * 32
        valid = hmac.compare_digest(password_hash(body.password, salt), user["password"] if user else "0" * 128)
        if valid:
            token = secrets.token_urlsafe(32)
            c.execute("DELETE FROM sessions WHERE expires<=?", (now().timestamp(),))
            c.execute("INSERT INTO sessions VALUES(?,?,?)",
                      (token_hash(token), user["id"], now().timestamp() + 43200))
    if not valid:
        fail(401, "bad_credentials")
    response.set_cookie("forma_session", token, httponly=True, samesite="lax",
                        secure=request.url.scheme == "https" or os.getenv("FORMA_PUBLIC_URL", "").startswith("https://"),
                        max_age=43200)
    return {"email": email}


@app.post(API + "/auth/logout")
def logout(request: Request, response: Response):
    with db(True) as c:
        c.execute("DELETE FROM sessions WHERE token=?", (token_hash(request.cookies.get("forma_session", "")),))
    response.delete_cookie("forma_session")
    return {"ok": True}


@app.get(API + "/me")
def me(request: Request):
    with db() as c:
        user = member(c, request)
        return {key: user[key] for key in ("email", "role", "name", "expires")} | {"license": license_status(user), "platform_admin": bool(c.execute("SELECT 1 FROM platform_admins WHERE user_id=?", (user["id"],)).fetchone())}


@app.get(API + "/license")
def license_info(request: Request):
    with db() as c:
        user = member(c, request)
        return {"status": license_status(user), "expires_at": user["expires"], "grace_until": user["grace_until"], "billing_enabled": billing_enabled()}


class Person(BaseModel):
    full_name: str = Field(min_length=1, max_length=250)
    group_name: str = Field(default="", max_length=120)
    email: str = Field(default="", max_length=254)
    category: str = Field(default="student", max_length=80)


def clean_person(person):
    data = {k: v.strip() for k, v in person.model_dump().items()}
    if not data["full_name"]:
        fail(422, "name_required")
    return data


def insert_person(c, org, data):
    key = new_id()
    c.execute("INSERT INTO people(id,org,full_name,group_name,email,category,created) VALUES(?,?,?,?,?,?,?)", (key, org, *data.values(), now().isoformat()))
    person = {"id": key, **data}
    automation.person_added(c, org, person)
    return person


def list_rows(c, table, org, column, q, limit, offset):
    return [dict(row) for row in c.execute(
        f"SELECT * FROM {table} WHERE org=? AND instr(FORMA_FOLD({column}),FORMA_FOLD(?))>0 ORDER BY created DESC NULLS LAST, id DESC LIMIT ? OFFSET ?"
        if q else f"SELECT * FROM {table} WHERE org=? ORDER BY created DESC NULLS LAST, id DESC LIMIT ? OFFSET ?",
        (org, q, limit, offset) if q else (org, limit, offset))]


@app.get(API + "/people")
def people(request: Request, q: str = "", limit: int = 50, offset: int = 0, group: str = "",
           category: str = "", order: str = "recent"):
    sort = {"recent": "created DESC NULLS LAST, id DESC", "name": "FORMA_FOLD(full_name), id",
            "group": "FORMA_FOLD(group_name), FORMA_FOLD(full_name), id"}
    if order not in sort:
        fail(422, "invalid_sort")
    with db() as c:
        org = member(c, request)["org"]
        return [dict(row) for row in c.execute(f"""
            SELECT * FROM people WHERE org=?
              AND (instr(FORMA_FOLD(full_name),FORMA_FOLD(?))>0 OR instr(FORMA_FOLD(email),FORMA_FOLD(?))>0)
              AND (?='' OR FORMA_FOLD(group_name)=FORMA_FOLD(?))
              AND (?='' OR FORMA_FOLD(category)=FORMA_FOLD(?))
            ORDER BY {sort[order]} LIMIT ? OFFSET ?
        """, (org, q[:250], q[:250], group[:120], group[:120], category[:80], category[:80],
              max(1, min(limit, 100)), max(0, offset)))]


@app.put(API + "/people/{key}")
def update_person(key: str, body: Person, request: Request):
    values = clean_person(body)
    with db(True) as c:
        org = member(c, request, "edit")["org"]
        scoped(c, "people", key, org)
        c.execute("UPDATE people SET full_name=?,group_name=?,email=?,category=? WHERE id=? AND org=?",
                  (*values.values(), key, org))
        return dict(scoped(c, "people", key, org))


@app.post(API + "/people", status_code=201)
def create_person(body: Person, request: Request):
    with db(True) as c:
        return insert_person(c, member(c, request, "edit")["org"], clean_person(body))


@app.post(API + "/people/import")
async def preview_import(request: Request, format: str = "csv", inspect: bool = False,
                         sheet: str | None = None, mapping: str | None = None):
    with db() as c:
        member(c, request, "edit")
    content = bytearray()
    async for chunk in request.stream():
        content.extend(chunk)
        if len(content) > 2_000_000:
            fail(413, "file_too_large")
    try:
        if format == "csv":
            rows = csv.reader(io.StringIO(content.decode("utf-8-sig")))
        elif format == "xlsx":
            from zipfile import ZipFile
            with ZipFile(io.BytesIO(content)) as archive:
                entries = archive.infolist()
                if len(entries) > 300 or sum(item.file_size for item in entries) > 15_000_000:
                    fail(413, "file_too_large")
            workbook = load_workbook(io.BytesIO(content), read_only=True, data_only=True, keep_links=False)
            if len(workbook.sheetnames) > 40:
                fail(413, "import_sheet_limit")
            if inspect:
                sheets = []
                for name in workbook.sheetnames:
                    row = next(workbook[name].iter_rows(min_row=1, max_row=1, max_col=100, values_only=True), ())
                    sheets.append({"name": name, "columns": [str(value or "")[:150] for value in row]})
                return {"sheets": sheets}
            if sheet is not None and sheet not in workbook.sheetnames:
                fail(422, "invalid_sheet")
            worksheet = workbook[sheet] if sheet is not None else workbook.active
            rows = worksheet.iter_rows(max_col=100, max_row=5002, values_only=True)
        else:
            fail(422, "unsupported_format")
        headers = [str(value or "").strip()[:150] for value in next(rows)][:100]
        if inspect:
            return {"sheets": [{"name": "", "columns": headers}]}
        fields = ("full_name", "group_name", "email", "category")
        if mapping is None:
            selected = {name: index for index, name in enumerate(map(str.casefold, headers)) if name in fields}
        else:
            selected = json.loads(mapping)
            if not isinstance(selected, dict) or any(
                key not in fields or type(index) is not int or not 0 <= index < len(headers)
                for key, index in selected.items()
            ) or len(set(selected.values())) != len(selected):
                fail(422, "invalid_mapping")
        if "full_name" not in selected:
            fail(422, "missing_full_name_column")
        records = []
        errors = []
        for line, row in enumerate(rows, 2):
            if not any(value is not None and str(value).strip() for value in row):
                continue
            if line > 5001:
                fail(413, "import_row_limit")
            values = {key: str(row[index] if index < len(row) and row[index] is not None else "").strip()
                      for key, index in selected.items()}
            try:
                records.append((line, clean_person(Person.model_validate(values))))
            except (ValueError, HTTPException):
                errors.append({"line": line, "error": "invalid_person"})
    except HTTPException:
        raise
    except Exception:
        fail(422, "invalid_file")
    finally:
        if "workbook" in locals():
            workbook.close()
    with db(True) as c:
        org = member(c, request, "edit")["org"]
        existing = {(row[0].casefold(), row[1].casefold()) for row in c.execute("SELECT full_name, group_name FROM people WHERE org=?", (org,))}
        accepted = []
        for line, record in records:
            identity = (record["full_name"].casefold(), record["group_name"].casefold())
            if identity in existing:
                errors.append({"line": line, "error": "duplicate"})
                continue
            existing.add(identity)
            accepted.append(record)
        key = new_id()
        c.execute("INSERT INTO imports VALUES(?,?,?,?,?)", (key, org, json.dumps(accepted), now().timestamp()+1800, None))
        return {"id": key, "count": len(accepted), "sample": accepted[:10], "errors": errors}


@app.post(API + "/imports/{key}/commit")
def commit_import(key: str, request: Request):
    with db(True) as c:
        org = member(c, request, "edit")["org"]
        row = c.execute("SELECT * FROM imports WHERE id=? AND org=?", (key, org)).fetchone()
        if not row:
            fail(404, "not_found")
        if row["result"] is not None:
            return {"imported": row["result"]}
        if row["expires"] < now().timestamp():
            fail(409, "preview_expired")
        existing = {(r[0].casefold(), r[1].casefold()) for r in c.execute("SELECT full_name,group_name FROM people WHERE org=?", (org,))}
        count = 0
        for record in json.loads(row["payload"]):
            identity = (record["full_name"].casefold(), record["group_name"].casefold())
            if identity not in existing:
                insert_person(c, org, record)
                existing.add(identity)
                count += 1
        c.execute("UPDATE imports SET result=? WHERE id=?", (count, key))
        return {"imported": count}


class Document(BaseModel):
    title: str = Field(min_length=1, max_length=180)
    category: str = "other"
    language: str = "ru"
    mode: str = "flow"
    body: str = Field(default="", max_length=30000)
    person_id: str | None = None
    layout: studio.Canvas | None = None
    formatted: bool = False

    @field_validator("layout", mode="before")
    @classmethod
    def decode_layout(cls, value):
        return json.loads(value) if isinstance(value, str) else value


class Revision(Document):
    version: int = Field(ge=1)


def scoped(c, table, key, org):
    item = c.execute(f"SELECT * FROM {table} WHERE id=? AND org=?", (key, org)).fetchone()
    if not item:
        fail(404, "not_found")
    return item


def document_data(c, org, body):
    if body.language not in LANGUAGES or body.category not in CATEGORIES or body.mode not in ("flow", "canvas"):
        fail(422, "invalid_document_properties")
    if not body.title.strip():
        fail(422, "title_required")
    if body.person_id:
        scoped(c, "people", body.person_id, org)
    if body.layout is not None:
        if body.mode != "canvas":
            fail(422, "invalid_document_properties")
        for asset_id in {str(item.asset_id) for item in body.layout.all_elements() if item.asset_id}:
            if not c.execute("SELECT 1 FROM canvas_assets WHERE id=? AND org=?", (asset_id, org)).fetchone():
                fail(404, "not_found")
    return (body.title.strip(), body.category, body.language, body.mode, body.body, body.person_id,
            body.layout.model_dump_json() if body.layout is not None else None, int(body.formatted and body.mode == "flow"))


def revision(c, row):
    c.execute("INSERT INTO revisions VALUES(?,?,?,?)", (row["id"], row["version"], json.dumps(dict(row)), now().isoformat()))


@app.get(API + "/documents")
def documents(request: Request, q: str = "", limit: int = 50, offset: int = 0, archive: bool = False):
    with db() as c:
        org = member(c, request)["org"]
        return [dict(row) for row in c.execute("""
            SELECT * FROM documents WHERE org=? AND (?=0 OR status!='draft')
            AND (instr(FORMA_FOLD(title),?)>0 OR instr(FORMA_FOLD(coalesce(number,'')),?)>0
            OR instr(FORMA_FOLD(coalesce(recipient,'')),?)>0)
            ORDER BY created DESC NULLS LAST, id DESC LIMIT ? OFFSET ?
        """, (org, int(archive), *([q[:180].casefold()] * 3), max(1, min(limit, 100)), max(0, offset)))]


@app.post(API + "/documents", status_code=201)
def create_document(body: Document, request: Request):
    with db(True) as c:
        org = member(c, request, "edit")["org"]
        return dict(insert_document(c, org, body))


def insert_document(c, org, body):
    key = new_id()
    c.execute("""INSERT INTO documents(id,org,title,category,language,mode,body,person_id,layout,formatted,created)
                 VALUES(?,?,?,?,?,?,?,?,?,?,?)""", (key, org, *document_data(c, org, body), now().isoformat()))
    row = scoped(c, "documents", key, org)
    revision(c, row)
    return row


@app.patch(API + "/documents/{key}")
def update_document(key: str, body: Revision, request: Request):
    with db(True) as c:
        org = member(c, request, "edit")["org"]
        return dict(revise_document(c, org, key, body))


def revise_document(c, org, key, body):
    row = scoped(c, "documents", key, org)
    if row["version"] != body.version or row["status"] != "draft":
        fail(409, "version_conflict_or_locked")
    c.execute("""UPDATE documents SET title=?,category=?,language=?,mode=?,body=?,person_id=?,layout=?,formatted=?,version=version+1 WHERE id=?""",
              (*document_data(c, org, body), key))
    row = scoped(c, "documents", key, org)
    revision(c, row)
    return row


@app.get(API + "/documents/{key}/versions")
def versions(key: str, request: Request):
    with db() as c:
        org = member(c, request)["org"]
        scoped(c, "documents", key, org)
        return [{"version": row[0], "document": json.loads(row[1]), "created": row[2]} for row in c.execute(
            "SELECT version,snapshot,created FROM revisions WHERE document_id=? ORDER BY version DESC LIMIT 100", (key,))]


class ConfirmIssue(BaseModel):
    version: int
    parameters: dict[str, str] = Field(default_factory=dict, max_length=2)


@app.post(API + "/documents/{key}/issue")
def issue(key: str, body: ConfirmIssue, request: Request):
    with db(True) as c:
        user = member(c, request, "issue")
        row = scoped(c, "documents", key, user["org"])
        if row["status"] == "issued" and row["version"] == body.version + 1:
            return dict(row)
        if row["status"] != "draft" or row["version"] != body.version:
            fail(409, "version_conflict_or_locked")
        return dict(issue_document(c, row, user["name"], parameters=workflows.batch_parameters(body.parameters)))


def issue_document(c, row, company, snapshot=None, parameters=None):
    org, key = row["org"], row["id"]
    stamp = now().astimezone(ZoneInfo("Asia/Tashkent"))
    c.execute("UPDATE organizations SET sequence=sequence+1 WHERE id=?", (org,))
    sequence = c.execute("SELECT sequence FROM organizations WHERE id=?", (org,)).fetchone()[0]
    profile = organization.profile(c, org, company)
    prefix = profile.number_prefix + "-" if profile.number_prefix else ""
    number = f"{prefix}{stamp.year}-{sequence:06d}"
    person = snapshot if snapshot is not None else (scoped(c, "people", row["person_id"], org) if row["person_id"] else None)
    values = {"person.full_name": person["full_name"] if person else "", "person.group": person["group_name"] if person else "",
              "document.number": number, "document.date": stamp.date().isoformat(), "company.name": company, "company.director": profile.director,
              "company.contacts": profile.contacts, "company.address": profile.address}
    if parameters:
        values.update(parameters)

    def substitute(match):
        value = values.get(match[1])
        if not value:
            fail(422, "unfilled_variable")
        return value

    if row["formatted"]:
        rendered = flow.substitute(row["body"], lambda line: VARIABLE.sub(
            lambda match: " ".join(substitute(match).splitlines()), line))
    else:
        rendered = VARIABLE.sub(substitute, row["body"])
    rendered_layout = None
    if row["layout"]:
        canvas = studio.Canvas.model_validate_json(row["layout"])
        for element in canvas.all_elements():
            element.substitute(lambda text: VARIABLE.sub(substitute, text))
        try:
            output = canvas_pdf(canvas)
            try:
                studio.render(canvas, output)
            finally:
                for font in output.fonts.values():
                    font.close()
        except (ValueError, FPDFException):
            fail(422, "layout_overflow")
        rendered_layout = canvas.model_dump_json()
    token = secrets.token_urlsafe(32)
    c.execute("""UPDATE documents SET status='issued', number=?, issued=?, token=?, rendered=?, rendered_layout=?, recipient=?, issuer=?,
                 version=version+1 WHERE id=?""",
              (number, stamp.isoformat(), token, rendered, rendered_layout, person["full_name"] if person else "", company, key))
    row = scoped(c, "documents", key, org)
    revision(c, row)
    return row


@app.post(API + "/documents/{key}/revoke")
def revoke(key: str, request: Request):
    with db(True) as c:
        org = member(c, request, "issue")["org"]
        row = scoped(c, "documents", key, org)
        if row["status"] not in ("issued", "revoked"):
            fail(409, "not_issued")
        if row["status"] == "issued":
            c.execute("UPDATE documents SET status='revoked',version=version+1 WHERE id=?", (key,))
            row = scoped(c, "documents", key, org)
            revision(c, row)
        return dict(row)


@app.get(API + "/verify/{token}")
def verify(token: str, request: Request):
    address = request.client.host if request.client else "unknown"
    if not verification_limit.allow(address):
        fail(429, "too_many_attempts")
    if not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
        fail(404, "not_found")
    with db() as c:
        row = c.execute("SELECT issuer,category,number,issued,status FROM documents WHERE token=?", (token,)).fetchone()
        if not row:
            fail(404, "not_found")
        return dict(row)


def canvas_pdf(canvas):
    output = FPDF(format=(canvas.width, canvas.height))
    output.add_font("Forma", fname=FONT)
    bold = Path(FONT).with_name(Path(FONT).stem + "-Bold" + Path(FONT).suffix)
    if bold.is_file():
        output.add_font("Forma", style="B", fname=bold)
    return output


def verification_image(row, request):
    if row["token"]:
        base = os.getenv("FORMA_PUBLIC_URL") or str(request.base_url)
        return qrcode.make(f"{base.rstrip('/')}/verify.html?t={row['token']}").get_image().convert("RGB")
    return None


@app.get(API + "/documents/{key}/pdf")
def pdf(key: str, request: Request, version: int | None = None):
    with db() as c:
        row = scoped(c, "documents", key, member(c, request)["org"])
        if version is not None and row["version"] != version:
            fail(409, "version_conflict_or_locked")
        canvas = studio.Canvas.model_validate_json(row["rendered_layout"] or row["layout"]) if row["layout"] else None
        if canvas:
            asset_ids = {str(item.asset_id) for item in canvas.all_elements() if item.asset_id}
            image_rows = {asset_id: scoped(c, "canvas_assets", asset_id, row["org"]) for asset_id in asset_ids}
    if canvas:
        images = {key: assets.asset_data(image_row) for key, image_row in image_rows.items()}
        output = canvas_pdf(canvas)
        try:
            studio.render(canvas, output, verification_image(row, request), images)
        except (ValueError, FPDFException):
            for font in output.fonts.values():
                font.close()
            fail(422, "layout_overflow")
        return pdf_response(output, key)
    output = FPDF(orientation="L" if row["mode"] == "canvas" else "P")
    output.set_margins(23, 24, 23)
    output.set_auto_page_break(True, 24)
    output.add_font("Forma", fname=FONT)
    output.add_page()
    if row["mode"] == "canvas":
        output.rect(9, 9, output.w - 18, output.h - 18)
        output.rect(12, 12, output.w - 24, output.h - 24)
    output.set_font("Forma", size=25)
    output.multi_cell(0, 13, row["title"], align="C" if row["mode"] == "canvas" else "L")
    output.ln(8)
    flow.pdf_body(output, row["rendered"] if row["rendered"] is not None else row["body"], row["formatted"], Path(FONT))
    if row["token"]:
        image = verification_image(row, request)
        output.ln(5)
        output.set_font("Forma", size=12)
        output.multi_cell(0, 7, f"{row['number']} · {row['issued'][:10]}")
        output.image(image, w=26, h=26)
    return pdf_response(output, key)


def pdf_response(output, key):
    return Response(bytes(output.output()), media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="forma-{key}.pdf"'})


@app.get(API + "/dashboard")
def dashboard(request: Request):
    with db() as c:
        user = member(c, request)
        org = user["org"]
        docs = c.execute("SELECT count(*) FROM documents WHERE org=?", (org,)).fetchone()[0]
        people_count = c.execute("SELECT count(*) FROM people WHERE org=?", (org,)).fetchone()[0]
        start = now().astimezone(ZoneInfo("Asia/Tashkent")).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        monthly = c.execute("SELECT count(*) FROM documents WHERE org=? AND created>=?", (org, start.astimezone(timezone.utc).isoformat())).fetchone()[0]
        custom_count = c.execute("SELECT count(*) FROM templates WHERE org=?", (org,)).fetchone()[0]
        return {"documents": docs, "people": people_count, "templates": len(TEMPLATES) + custom_count, "monthly": monthly,
                "recent": list_rows(c, "documents", org, "title", "", 5, 0),
                "favorites": template_list(c, user, only_favorites=True)}


TEMPLATES = [
    {"id": "imax-reference", "category": "reference", "mode": "canvas",
     "titles": {lang: values[0] + " · iMax" for lang, values in studio.REFERENCE.items()},
     "bodies": {lang: "" for lang in LANGUAGES}},
    {"id": "certificate", "category": "certificate", "mode": "canvas",
     "titles": {"ru": "Сертификат", "uz": "Sertifikat", "en": "Certificate"},
     "bodies": {"ru": "Настоящий сертификат выдан {{person.full_name}}.\n\n{{company.name}}\n\nПодпись ____________________",
                "uz": "Ushbu sertifikat {{person.full_name}}ga berildi.\n\n{{company.name}}\n\nImzo ____________________",
                "en": "This certificate is awarded to {{person.full_name}}.\n\n{{company.name}}\n\nSignature ____________________"}},
    {"id": "letter", "category": "other", "mode": "flow",
     "titles": {"ru": "Фирменный бланк", "uz": "Firma blankasi", "en": "Letterhead"},
     "bodies": {lang: "{{company.name}}\n{{document.date}} · {{document.number}}\n\n____________________" for lang in LANGUAGES}},
]


@app.get(API + "/templates")
def templates(request: Request):
    with db() as c:
        return template_list(c, member(c, request))


def template_list(c, user, only_favorites=False):
    favorites = {row["template_id"] for row in c.execute("SELECT template_id FROM template_favorites WHERE user_id=?", (user["id"],))}
    if only_favorites:
        custom = c.execute("""SELECT t.* FROM template_favorites f JOIN templates t ON f.template_id=t.id
                              WHERE f.user_id=? AND t.org=? ORDER BY f.created DESC LIMIT 10""",
                           (user["id"], user["org"])).fetchall()
        results = [item for item in TEMPLATES if item["id"] in favorites]
    else:
        custom = c.execute("SELECT * FROM templates WHERE org=? ORDER BY created DESC NULLS LAST, id DESC LIMIT 100", (user["org"],)).fetchall()
        results = list(TEMPLATES)
    for row in custom:
        draft = Document.model_validate_json(row["payload"])
        results.append({"id": row["id"], "category": draft.category, "mode": draft.mode,
                        "titles": {lang: draft.title for lang in LANGUAGES},
                        "bodies": {lang: draft.body for lang in LANGUAGES},
                        "language": draft.language, "layout": draft.layout, "formatted": draft.formatted,
                        "version": row["version"], "status": row["status"]})
    logo = organization.profile(c, user["org"], user["name"]).logo
    return [item | {"favorite": item["id"] in favorites}
            | ({"layouts": {lang: studio.reference_layout(lang, logo) for lang in LANGUAGES}}
               if item["id"] == "imax-reference" else {}) for item in results]


class Favorite(BaseModel):
    favorite: bool


@app.put(API + "/templates/{key}/favorite")
def save_favorite(key: str, body: Favorite, request: Request):
    with db(True) as c:
        user = member(c, request)
        if not any(item["id"] == key for item in TEMPLATES):
            scoped(c, "templates", key, user["org"])
        if body.favorite:
            c.execute("INSERT INTO template_favorites VALUES(?,?,?) ON CONFLICT DO NOTHING", (user["id"], key, now().isoformat()))
        else:
            c.execute("DELETE FROM template_favorites WHERE user_id=? AND template_id=?", (user["id"], key))
    return {"favorite": body.favorite}


@app.post(API + "/templates", status_code=201)
def create_template(body: Document, request: Request):
    with db(True) as c:
        return insert_template(c, member(c, request, "edit"), body)


def insert_template(c, user, body):
    org = user["org"]
    template = body.model_copy(update={"person_id": None})
    document_data(c, org, template)
    key = new_id()
    payload = template.model_dump_json()
    stamp = now().isoformat()
    c.execute("INSERT INTO templates(id,org,payload,created) VALUES(?,?,?,?)", (key, org, payload, stamp))
    c.execute("INSERT INTO template_revisions VALUES(?,?,?,?,?,?)", (key, 1, payload, "draft", stamp, user["id"]))
    return {"id": key, "version": 1, "status": "draft"}


@app.get(API + "/templates/{key}")
def get_template(key: str, request: Request):
    with db() as c:
        user = member(c, request)
        row = scoped(c, "templates", key, user["org"])
        return json.loads(row["payload"]) | {"id": key, "version": row["version"], "status": row["status"]}


@app.patch(API + "/templates/{key}")
def update_template(key: str, body: Revision, request: Request):
    with db(True) as c:
        user = member(c, request, "edit")
        row = scoped(c, "templates", key, user["org"])
        if row["version"] != body.version or row["status"] != "draft":
            fail(409, "version_conflict_or_locked")
        draft = Document.model_validate(body.model_dump() | {"person_id": None})
        document_data(c, user["org"], draft)
        payload = draft.model_dump_json()
        version = row["version"] + 1
        c.execute("UPDATE templates SET payload=?,version=? WHERE id=?", (payload, version, key))
        c.execute("INSERT INTO template_revisions VALUES(?,?,?,?,?,?)", (key, version, payload, "draft", now().isoformat(), user["id"]))
        return json.loads(payload) | {"id": key, "version": version, "status": "draft"}


@app.post(API + "/templates/{key}/approve")
def approve_template(key: str, body: ConfirmIssue, request: Request):
    with db(True) as c:
        user = member(c, request, "issue")
        row = scoped(c, "templates", key, user["org"])
        if row["status"] == "approved" and row["version"] == body.version + 1:
            return {"id": key, "version": row["version"], "status": "approved"}
        if row["status"] != "draft" or row["version"] != body.version:
            fail(409, "version_conflict_or_locked")
        version = row["version"] + 1
        c.execute("UPDATE templates SET status='approved',version=? WHERE id=?", (version, key))
        c.execute("INSERT INTO template_revisions VALUES(?,?,?,?,?,?)", (key, version, row["payload"], "approved", now().isoformat(), user["id"]))
        return {"id": key, "version": version, "status": "approved"}


@app.post(API + "/templates/{key}/duplicate", status_code=201)
def duplicate_template(key: str, request: Request, language: str = "ru"):
    with db(True) as c:
        user = member(c, request, "edit")
        system = next((item for item in TEMPLATES if item["id"] == key), None)
        if system:
            if language not in LANGUAGES:
                fail(422, "invalid_document_properties")
            body = Document(title=system["titles"][language], category=system["category"], mode=system["mode"],
                            language=language, body=system["bodies"][language],
                            layout=studio.reference_layout(language, organization.profile(c,user["org"],user["name"]).logo)
                            if key == "imax-reference" else None)
        else:
            row = scoped(c, "templates", key, user["org"])
            body = Document.model_validate_json(row["payload"])
        return insert_template(c, user, body)


@app.get(API + "/templates/{key}/versions")
def template_versions(key: str, request: Request):
    with db() as c:
        user = member(c, request)
        scoped(c, "templates", key, user["org"])
        return [{"version": row["version"], "document": json.loads(row["payload"]) | {"id": key, "status": row["status"]},
                 "created": row["created"]} for row in c.execute(
                     "SELECT version,payload,status,created FROM template_revisions WHERE template_id=? ORDER BY version DESC LIMIT 100", (key,))]



@app.get(API + "/documents/{key}")
def get_document(key: str, request: Request):
    with db() as c:
        return dict(scoped(c, "documents", key, member(c, request)["org"]))


@app.get(API + "/people/{key}")
def get_person(key: str, request: Request):
    with db() as c:
        return dict(scoped(c, "people", key, member(c, request)["org"]))


from backend import admin, assets, automation, docx, gemini, integrations, organization, workflows

workflows.register(app)
app.include_router(admin.router)
app.include_router(automation.router)
app.include_router(docx.router)
app.include_router(integrations.router)
app.include_router(assets.router)
app.include_router(gemini.router)
app.include_router(organization.router)
app.mount("/", StaticFiles(directory=ROOT / "frontend", html=True), name="frontend")
