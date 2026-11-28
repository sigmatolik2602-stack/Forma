import json

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

from backend import main as core

router = APIRouter(prefix=core.API + "/automations")


class Rule(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    group_name: str = Field(default="", max_length=120)
    template_id: str
    language: str = "ru"


def template(c, org, body):
    if body.language not in core.LANGUAGES:
        core.fail(422, "invalid_document_properties")
    system = next((item for item in core.TEMPLATES if item["id"] == body.template_id), None)
    if system:
        return core.Document(title=system["titles"][body.language], body=system["bodies"][body.language],
                             category=system["category"], mode=system["mode"], language=body.language)
    row = core.scoped(c, "templates", body.template_id, org)
    return core.Document.model_validate_json(row["payload"])


@router.post("", status_code=201)
def create(body: Rule, request: Request):
    with core.db(True) as c:
        user = core.member(c, request, "edit")
        if not body.name.strip():
            core.fail(422, "title_required")
        if c.execute("SELECT count(*) FROM automation_rules WHERE org=?", (user["org"],)).fetchone()[0] >= 25:
            core.fail(409, "automation_limit")
        doc = template(c, user["org"], body)
        key = core.new_id()
        c.execute("INSERT INTO automation_rules VALUES(?,?,?,?,?,?,0,0)",
                  (key, user["org"], user["id"], body.name.strip(), body.group_name.strip(), doc.model_dump_json()))
        return {"id": key}


@router.get("")
def rules(request: Request, offset: int = 0):
    with core.db() as c:
        org = core.member(c, request)["org"]
        return [dict(row) for row in c.execute("""
            SELECT id,name,group_name,enabled,tested FROM automation_rules
            WHERE org=? ORDER BY FORMA_FOLD(name), id LIMIT 50 OFFSET ?
        """, (org, max(0, offset)))]


@router.post("/{key}/test")
def test_rule(key: str, request: Request):
    with core.db(True) as c:
        org = core.member(c, request, "edit")["org"]
        row = core.scoped(c, "automation_rules", key, org)
        draft = core.Document.model_validate_json(row["payload"])
        core.document_data(c, org, draft)
        c.execute("UPDATE automation_rules SET tested=1 WHERE id=?", (key,))
        return {"title": draft.title, "group_name": row["group_name"]}


class Activation(BaseModel):
    enabled: bool


@router.patch("/{key}")
def activate(key: str, body: Activation, request: Request):
    with core.db(True) as c:
        org = core.member(c, request, "edit" if body.enabled else "read")["org"]
        if not body.enabled and core.member(c, request)["role"] not in ("owner", "admin", "editor"):
            core.fail(403, "permission_denied")
        row = core.scoped(c, "automation_rules", key, org)
        if body.enabled and not row["tested"]:
            core.fail(409, "automation_needs_test")
        c.execute("UPDATE automation_rules SET enabled=? WHERE id=?", (int(body.enabled), key))
        return {"enabled": body.enabled}


@router.get("/{key}/runs")
def runs(key: str, request: Request, offset: int = 0):
    with core.db() as c:
        org = core.member(c, request)["org"]
        core.scoped(c, "automation_rules", key, org)
        return [dict(row) for row in c.execute("""
            SELECT document_id,created FROM automation_runs WHERE rule_id=?
            ORDER BY created DESC LIMIT 50 OFFSET ?
        """, (key, max(0, offset)))]


def person_added(c, org, person):
    stamp = core.now().isoformat()
    rules = c.execute("""
        SELECT r.id,r.payload FROM automation_rules r JOIN organizations o ON o.id=r.org
        JOIN users u ON u.id=r.owner AND u.org=r.org
        WHERE r.org=? AND r.enabled=1 AND (r.group_name='' OR FORMA_FOLD(r.group_name)=?)
          AND o.suspended=0 AND o.lifecycle!='archived' AND (?=0 OR FORMA_EPOCH(o.expires)>FORMA_EPOCH(?)
              OR FORMA_EPOCH(o.grace_until)>FORMA_EPOCH(?)) AND u.role IN ('owner','admin','editor')
        ORDER BY r.id
    """, (org, person["group_name"].casefold(), int(core.billing_enabled()), stamp, stamp)).fetchall()
    for rule in rules:
        values = json.loads(rule["payload"]) | {"person_id": person["id"]}
        doc = core.insert_document(c, org, core.Document.model_validate(values))
        c.execute("INSERT INTO automation_runs VALUES(?,?,?,?)", (rule["id"], person["id"], doc["id"], stamp))
