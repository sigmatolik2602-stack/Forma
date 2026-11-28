import os
import re
from typing import Literal
from pathlib import Path

import httpx
from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, Request
from pydantic import BaseModel, Field, SecretStr

from backend import main as core

router = APIRouter(prefix=core.API + "/ai/settings")
DEFAULT_MODEL = "gemini-flash-latest"
DEFAULT_NVIDIA_MODEL = "nvidia/nemotron-3-nano-30b-a3b"
NVIDIA_URL = "https://integrate.api.nvidia.com/v1/chat/completions"
BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"


def cipher(create=False):
    supplied = os.getenv("FORMA_GEMINI_MASTER_KEY")
    if supplied:
        return Fernet(supplied.encode())
    path = Path(os.getenv("FORMA_GEMINI_KEY_FILE") or core.DB.with_name("gemini-master.key"))
    if create and not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as out:
            out.write(Fernet.generate_key())
    return Fernet(path.read_bytes())


def settings(org, provider="gemini"):
    with core.db() as c:
        table = "nvidia_settings" if provider == "nvidia" else "gemini_settings"
        stored = c.execute(f"SELECT token,model FROM {table} WHERE org=?", (org,)).fetchone()
    if stored:
        try:
            return cipher().decrypt(stored["token"].encode()).decode(), stored["model"]
        except (OSError, ValueError, InvalidToken):
            core.fail(503, "ai_credentials_unavailable")
    if provider == "nvidia":
        return os.getenv("NVIDIA_API_KEY", ""), os.getenv("FORMA_NVIDIA_MODEL") or DEFAULT_NVIDIA_MODEL
    return os.getenv("GEMINI_API_KEY", ""), os.getenv("FORMA_GEMINI_MODEL") or DEFAULT_MODEL


class Configuration(BaseModel):
    key: SecretStr
    model: str = Field(default=DEFAULT_MODEL, max_length=120, pattern=r"^[A-Za-z0-9._/-]+$")
    provider: Literal["gemini","nvidia"] = "gemini"


@router.get("")
def status(request: Request):
    with core.db() as c:
        user = core.member(c, request)
    key, model = settings(user["org"])
    nvidia_key, nvidia_model = settings(user["org"], "nvidia")
    return {"configured": bool(key), "model": model, "can_configure": user["role"] == "owner",
            "providers": {"gemini":{"configured":bool(key),"model":model},
                          "nvidia":{"configured":bool(nvidia_key and nvidia_model),"model":nvidia_model}}}


@router.put("")
def configure(body: Configuration, request: Request):
    with core.db() as c:
        if core.member(c, request)["role"] != "owner":
            core.fail(403, "permission_denied")
    key = body.key.get_secret_value()
    if not re.fullmatch(r"[A-Za-z0-9_-]{10,256}", key):
        core.fail(422, "gemini_key_or_model_rejected")
    model = body.model
    provider = body.provider
    if not valid_model(model, provider):
        core.fail(422, "ai_key_or_model_rejected")
    try:
        if provider == "nvidia":
            response = httpx.post(NVIDIA_URL, headers={"Authorization": "Bearer " + key},
                json={"model":model, "messages":[{"role":"user","content":"Reply with OK."}],
                      "max_tokens":8,"stream":False}, timeout=25)
        else:
            response = httpx.get(f"{BASE_URL}/{model}", headers={"x-goog-api-key": key}, timeout=12)
        if response.status_code in (400, 401, 403, 404):
            core.fail(422, "gemini_key_or_model_rejected" if provider == "gemini" else "ai_key_or_model_rejected")
        response.raise_for_status()
        payload = response.json()
        if provider == "gemini" and "generateContent" not in payload.get("supportedGenerationMethods", []):
            core.fail(422, "gemini_key_or_model_rejected")
        if provider == "nvidia" and not payload.get("choices"):
            core.fail(422, "ai_key_or_model_rejected")
    except (httpx.HTTPError, ValueError):
        core.fail(503, "ai_unavailable")
    with core.db(True) as c:
        user = core.member(c, request)
        if user["role"] != "owner":
            core.fail(403, "permission_denied")
        try:
            token = cipher(create=True).encrypt(key.encode()).decode()
        except (OSError, ValueError):
            core.fail(503, "ai_credentials_unavailable")
        table = "nvidia_settings" if provider == "nvidia" else "gemini_settings"
        c.execute(f"INSERT INTO {table} VALUES(?,?,?) ON CONFLICT(org) DO UPDATE SET token=excluded.token,model=excluded.model",
                  (user["org"], token, model))
    return {"configured": True, "model": model, "provider":provider, "can_configure": True}


def valid_model(model, provider):
    if provider == "nvidia":
        return bool(re.fullmatch(r"[A-Za-z0-9._-]+/[A-Za-z0-9._-]+", model))
    return bool(re.fullmatch(r"[A-Za-z0-9._-]+", model))
