"""Convert untrusted document input into fixed, editable-overlay pages."""

import base64
import io
import json
import os
import posixpath
import re
import resource
import shutil
import subprocess
import sys
import tempfile
from contextlib import closing
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile
from lxml import etree

from defusedxml.ElementTree import fromstring

MAX_PAGES = 12
MAX_INPUT = 8_000_000
PACKAGE = "{http://schemas.openxmlformats.org/package/2006/relationships}"
WORD_RELATION = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/"


def clean_docx(data):
    allowed_relations = {"officeDocument", "header", "footer", "theme", "styles", "fontTable",
                         "numbering", "settings", "footnotes", "endnotes", "image"}
    blocked_tags = {"altChunk", "object", "control", "pict", "fldSimple", "fldChar", "instrText",
                    "updateFields", "attachedTemplate", "mailMerge", "dataSource", "saveThroughXslt",
                    "OLEObject", "applet", "script", "iframe", "externalData"}
    output = io.BytesIO()
    with ZipFile(io.BytesIO(data)) as source, ZipFile(output, "w", ZIP_DEFLATED) as clean:
        entries = source.infolist()
        if len(entries) > 400 or sum(entry.file_size for entry in entries) > 32_000_000:
            raise ValueError("Archive limit")
        if len({entry.filename for entry in entries}) != len(entries):
            raise ValueError("Duplicate part")
        for entry in entries:
            name = entry.filename
            if name == "[Content_Types].xml":
                raw = source.read(entry)
                fromstring(raw, forbid_dtd=True)
                root = etree.fromstring(raw, parser=etree.XMLParser(resolve_entities=False, no_network=True))
                for node in list(root):
                    media_type = node.get("ContentType", "").lower()
                    if ("macroenabled" in media_type or "vba" in media_type or "oleobject" in media_type):
                        root.remove(node)
                clean.writestr(name, etree.tostring(root))
            elif name == "_rels/.rels" or re.fullmatch(r"word/_rels/[\w.-]+\.xml\.rels", name):
                raw = source.read(entry)
                fromstring(raw, forbid_dtd=True)
                root = etree.fromstring(raw, parser=etree.XMLParser(resolve_entities=False, no_network=True))
                for node in list(root):
                    target = node.get("Target", "")
                    kind = node.get("Type", "")
                    base = "word" if name.startswith("word/") else ""
                    resolved = posixpath.normpath(target.lstrip("/") if target.startswith("/") else posixpath.join(base, target))
                    if (node.tag != PACKAGE + "Relationship" or node.get("TargetMode") not in (None, "Internal")
                            or not kind.startswith(WORD_RELATION) or kind.removeprefix(WORD_RELATION) not in allowed_relations
                            or not re.fullmatch(r"word/[\w./-]+", resolved) or target.startswith("//") or "%" in target):
                        root.remove(node)
                    else:
                        node.set("Target", posixpath.relpath(resolved, base or "."))
                clean.writestr(name, etree.tostring(root))
            elif re.fullmatch(r"word/(?:theme/)?[\w.-]+\.xml", name):
                raw = source.read(entry)
                fromstring(raw, forbid_dtd=True)
                parsed = etree.fromstring(raw, parser=etree.XMLParser(resolve_entities=False, no_network=True))
                for node in list(parsed.iter()):
                    if not isinstance(node.tag, str):
                        continue
                    if etree.QName(node).localname in blocked_tags and node.getparent() is not None:
                        node.getparent().remove(node)
                        continue
                    for attribute in list(node.attrib):
                        if etree.QName(attribute).localname in {"base", "href", "src"}:
                            del node.attrib[attribute]
                raw = etree.tostring(parsed)
                clean.writestr(name, raw)
            elif re.fullmatch(r"word/media/[\w.-]+\.(?:png|jpe?g|gif|bmp)", name, re.I):
                clean.writestr(name, source.read(entry))
        if "word/document.xml" not in clean.namelist():
            raise ValueError("Missing document")
    return output.getvalue()


def office_pdf(data):
    command = os.getenv("FORMA_SOFFICE") or shutil.which("soffice")
    if not command:
        raise RuntimeError("LibreOffice is unavailable")
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory)
        source = root / "input.docx"
        source.write_bytes(clean_docx(data))
        os.environ["XDG_CACHE_HOME"] = str(root / "cache")
        profile = root / "profile" / "user"
        profile.mkdir(parents=True)
        (profile / "registrymodifications.xcu").write_text(
            '<oor:items xmlns:oor="http://openoffice.org/2001/registry">'
            '<item oor:path="/org.openoffice.Office.Common/Security/Scripting">'
            '<prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop>'
            '</item></oor:items>', encoding="utf-8")

        subprocess.run([command, "-env:UserInstallation=" + (root / "profile").as_uri(),
                        "--headless", "--nologo", "--nodefault", "--norestore", "--convert-to",
                        "pdf", "--outdir", directory, str(source)],
                       cwd=root, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                       stderr=subprocess.DEVNULL, timeout=28, check=True)
        target = root / "input.pdf"
        if target.stat().st_size > 30_000_000:
            raise ValueError("Converted file limit")
        return target.read_bytes()


def html_pdf(data):
    from weasyprint import HTML, default_url_fetcher

    def embedded_images_only(url, *args, **kwargs):
        if re.match(r"^data:image/(?:png|jpeg);base64,", url, re.I) and len(url) <= 2_000_000:
            return default_url_fetcher(url, *args, **kwargs)
        raise ValueError("External resources are disabled")

    return HTML(string=data.decode("utf-8-sig"), url_fetcher=embedded_images_only).write_pdf()


def pages(pdf):
    import pypdfium2 as pdfium
    with pdfium.PdfDocument(pdf) as document:
        if not 1 <= len(document) <= MAX_PAGES:
            raise ValueError("Page limit")
        for index in range(len(document)):
            with closing(document[index]) as page:
                width, height = page.get_size()
                size = [round(points * 25.4 / 72, 3) for points in (width, height)]
                if min(size) < 50 or max(size) > 600:
                    raise ValueError("Unsupported page size")
                with closing(page.render(scale=1850 / max(width, height), draw_annots=False)) as bitmap:
                    image = io.BytesIO()
                    bitmap.to_pil().convert("RGB").save(image, "PNG")
                    yield size, image.getvalue()


def run():
    resource.setrlimit(resource.RLIMIT_CPU, (22, 25))
    resource.setrlimit(resource.RLIMIT_AS, (1_100_000_000, 1_100_000_000))
    data = sys.stdin.buffer.read(MAX_INPUT + 1)
    if len(data) > MAX_INPUT:
        raise ValueError("Input limit")
    kind = sys.argv[1]
    pdf = {"pdf": lambda content: content, "docx": office_pdf, "html": html_pdf}[kind](data)
    result = []
    total = 0
    for size, png in pages(pdf):
        total += len(png)
        if total > 24_000_000 or len(png) > 5_000_000:
            raise ValueError("Image limit")
        result.append({"size": size, "image": base64.b64encode(png).decode("ascii")})
    json.dump(result, sys.stdout)


if __name__ == "__main__":
    run()
