import io
import os
import subprocess
import sys
from typing import Literal

from anyio import CapacityLimiter, to_thread
from fastapi import APIRouter, Request, Response
from PIL import Image, ImageOps, UnidentifiedImageError

from backend import main as core
from backend import storage

router = APIRouter(prefix=core.API + "/assets")
layout_limit = CapacityLimiter(2)


@router.post("", status_code=201)
async def upload_image(request: Request, format: Literal["image", "svg", "pdf"] = "image"):
    with core.db() as connection:
        core.member(connection, request, "edit")
    raw = bytearray()
    async for chunk in request.stream():
        raw.extend(chunk)
        if len(raw) > 4_000_000:
            core.fail(413, "file_too_large")
    if format != "image":
        from starlette.concurrency import run_in_threadpool
        try:
            result = await run_in_threadpool(
                subprocess.run, [sys.executable, "-m", "backend.rasterize", format],
                input=raw, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=6, check=True,
                cwd=core.ROOT, env={"LANG": "C.UTF-8", "PATH": os.defpath})
            raw = result.stdout
        except (subprocess.SubprocessError, OSError):
            core.fail(422, "invalid_image")
    data, width, height = clean_image(raw)
    with core.db(True) as connection:
        org = core.member(connection, request, "edit")["org"]
        key = store_images(connection, org, [data])[0]
        return {"id": key, "width": width, "height": height}


def clean_image(raw):
    try:
        with Image.open(io.BytesIO(raw)) as image:
            if image.format not in ("PNG", "JPEG") or image.width * image.height > 8_000_000:
                core.fail(422, "invalid_image")
            clean = ImageOps.exif_transpose(image).convert("RGBA")
            clean.thumbnail((1750, 1750))
            sanitized = Image.new("RGBA", clean.size)
            sanitized.paste(clean)
            data = io.BytesIO()
            sanitized.save(data, format="PNG")
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        core.fail(422, "invalid_image")
    if data.tell() > storage.MAX_ASSET:
        core.fail(413, "file_too_large")
    return data.getvalue(), clean.width, clean.height


def store_images(connection, org, images):
    used = connection.execute("SELECT coalesce(sum(coalesce(object_bytes,length(data))),0) FROM canvas_assets WHERE org=?", (org,)).fetchone()[0]
    if any(len(payload) > storage.MAX_ASSET for payload in images):
        core.fail(413, "file_too_large")
    if used + sum(map(len, images)) > 100_000_000:
        core.fail(409, "asset_quota_exceeded")
    keys = []
    for payload in images:
        key = core.new_id()
        object_key = f"organizations/{org}/assets/{key}" if storage.bucket() else None
        if object_key:
            try:
                storage.put(object_key, payload)
            except storage.StorageError:
                core.fail(503, "storage_unavailable")
        connection.execute("""INSERT INTO canvas_assets(id,org,data,created,object_key,object_bytes)
                              VALUES(?,?,?,?,?,?)""",
                           (key, org, b"" if object_key else payload, core.now().isoformat(), object_key, len(payload)))
        keys.append(key)
    return keys


@router.get("/{key}")
def image_asset(key: str, request: Request):
    with core.db() as connection:
        org = core.member(connection, request)["org"]
        row = core.scoped(connection, "canvas_assets", key, org)
    return Response(asset_data(row), media_type="image/png")


def asset_data(row):
    try:
        return storage.get(row)
    except storage.StorageError:
        core.fail(503, "storage_unavailable")


@router.post("/import-layout")
async def import_layout(request: Request, format: Literal["pdf", "docx", "html"]):
    import base64
    import json
    import shutil
    from functools import partial

    with core.db() as connection:
        core.member(connection, request, "edit")
    office = os.getenv("FORMA_SOFFICE") or shutil.which("soffice")
    if format == "docx" and not office:
        core.fail(503, "layout_converter_unavailable")
    raw = bytearray()
    async for chunk in request.stream():
        raw.extend(chunk)
        if len(raw) > 8_000_000:
            core.fail(413, "file_too_large")
    settings = {"LANG": "C.UTF-8", "PATH": os.defpath}
    if office:
        settings["FORMA_SOFFICE"] = office
    try:
        result = await to_thread.run_sync(partial(
            subprocess.run, [sys.executable, "-m", "backend.layout_import", format],
            input=raw, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=40, check=True,
            cwd=core.ROOT, env=settings), limiter=layout_limit)
        converted = json.loads(result.stdout)
        images = [base64.b64decode(item["image"], validate=True) for item in converted]
    except (subprocess.SubprocessError, OSError, ValueError, KeyError):
        core.fail(422, "layout_import_failed")
    with core.db(True) as connection:
        user = core.member(connection, request, "edit")
        keys = store_images(connection, user["org"], images)
        pages = []
        for item, key in zip(converted, keys):
            width, height = item["size"]
            pages.append({"width": width, "height": height, "elements": [{
                "id": core.new_id(), "kind": "image", "asset_id": key, "x": 0, "y": 0,
                "width": width, "height": height,
            }]})
    layout = core.studio.Canvas.model_validate(pages[0] | {"pages": pages[1:]})
    return {"layout": layout, "page_count": len(pages)}
