import re
import secrets
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

from backend import main as core

router = APIRouter(prefix=core.API + "/organization")
Role = Literal["admin", "editor", "approver", "viewer"]


class Profile(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    director: str = Field(default="", max_length=150)
    address: str = Field(default="", max_length=250)
    contacts: str = Field(default="", max_length=200)
    number_prefix: str = Field(default="", pattern=r"^[A-Za-z0-9-]{0,16}$")
    logo: UUID | None = None


def profile(c, org, name):
    stored = c.execute("SELECT profile FROM organization_preferences WHERE org=?", (org,)).fetchone()
    if stored:
        return Profile.model_validate_json(stored["profile"]).model_copy(update={"name": name})
    return Profile(name=name)


def manager(c, request, edit=False):
    user = core.member(c, request, "edit" if edit else "read")
    if user["role"] not in ("admin", "owner"):
        core.fail(403, "permission_denied")
    return user


def audit(c, user, action, target):
    c.execute("INSERT INTO organization_audit VALUES(?,?,?,?,?,?)",
              (core.new_id(), user["org"], user["id"], action, target, core.now().isoformat()))


@router.get("")
def get_profile(request: Request):
    with core.db() as c:
        user = core.member(c, request)
        return profile(c, user["org"], user["name"])


@router.put("")
def update_profile(body: Profile, request: Request):
    with core.db(True) as c:
        user = manager(c, request, edit=True)
        cleaned = body.model_copy(update={"name": body.name.strip()})
        if not cleaned.name:
            core.fail(422, "name_required")
        if cleaned.logo:
            core.scoped(c, "canvas_assets", str(cleaned.logo), user["org"])
        c.execute("UPDATE organizations SET name=? WHERE id=?", (cleaned.name, user["org"]))
        c.execute("""INSERT INTO organization_preferences VALUES(?,?)
                     ON CONFLICT(org) DO UPDATE SET profile=excluded.profile""",
                  (user["org"], cleaned.model_dump_json()))
        audit(c, user, "update_profile", user["org"])
        return cleaned


class User(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=12, max_length=256)
    role: Role = "viewer"


def insert_user(c, org, email, password, role):
    normalized = email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", normalized):
        core.fail(422, "invalid_email")
    if c.execute("SELECT 1 FROM users WHERE email=?", (normalized,)).fetchone():
        core.fail(409, "user_already_exists")
    salt = secrets.token_hex(16)
    key = core.new_id()
    c.execute("INSERT INTO users VALUES(?,?,?,?,?,?)", (key, org, normalized, salt, core.password_hash(password, salt), role))
    return {"id": key, "email": normalized, "role": role}


@router.get("/users")
def list_users(request: Request, offset: int = 0):
    with core.db() as c:
        user = manager(c, request)
        return [dict(row) for row in c.execute("SELECT id,email,role FROM users WHERE org=? ORDER BY email LIMIT 50 OFFSET ?",
                                                (user["org"], max(0, offset)))]


@router.post("/users", status_code=201)
def create_user(body: User, request: Request):
    with core.db(True) as c:
        user = manager(c, request, edit=True)
        if user["role"] != "owner" and body.role == "admin":
            core.fail(403, "permission_denied")
        result = insert_user(c, user["org"], body.email, body.password, body.role)
        audit(c, user, "create_user", result["id"])
        return result


class ChangeRole(BaseModel):
    role: Role


@router.patch("/users/{key}")
def change_role(key: str, body: ChangeRole, request: Request):
    with core.db(True) as c:
        user = manager(c, request, edit=True)
        target = core.scoped(c, "users", key, user["org"])
        if user["role"] != "owner" or target["role"] == "owner":
            core.fail(403, "permission_denied")
        c.execute("UPDATE users SET role=? WHERE id=?", (body.role, key))
        c.execute("DELETE FROM sessions WHERE user_id=?", (key,))
        audit(c, user, "change_role:" + body.role, key)
        return {"id": key, "role": body.role}


@router.post("/users/{key}/revoke-sessions")
def revoke_sessions(key: str, request: Request):
    with core.db(True) as c:
        user = manager(c, request)
        target = core.scoped(c, "users", key, user["org"])
        if target["id"] != user["id"] and (target["role"] == "owner" or user["role"] != "owner" and target["role"] == "admin"):
            core.fail(403, "permission_denied")
        c.execute("DELETE FROM sessions WHERE user_id=?", (key,))
        audit(c, user, "revoke_sessions", key)
    return {"ok": True}
