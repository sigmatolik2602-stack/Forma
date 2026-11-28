import io
from html.parser import HTMLParser
from zipfile import BadZipFile, ZIP_DEFLATED, ZipFile

from defusedxml import ElementTree as safe_xml
from defusedxml.common import DefusedXmlException
from lxml.etree import Element, SubElement, tostring

from fastapi import APIRouter, Request, Response

from backend import flow, main as core

router = APIRouter(prefix=core.API)
WORD = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
CONTENT = "http://schemas.openxmlformats.org/package/2006/content-types"
RELATIONSHIPS = "http://schemas.openxmlformats.org/package/2006/relationships"
OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"


def tag(namespace, name):
    return f"{{{namespace}}}{name}"


def export(title, body, formatted=False):
    types = Element(tag(CONTENT, "Types"), nsmap={None: CONTENT})
    SubElement(types, tag(CONTENT, "Default"), Extension="rels",
               ContentType="application/vnd.openxmlformats-package.relationships+xml")
    SubElement(types, tag(CONTENT, "Override"), PartName="/word/document.xml",
               ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml")
    rels = Element(tag(RELATIONSHIPS, "Relationships"), nsmap={None: RELATIONSHIPS})
    SubElement(rels, tag(RELATIONSHIPS, "Relationship"), Id="rId1", Type=OFFICE + "/officeDocument", Target="word/document.xml")
    document = Element(tag(WORD, "document"), nsmap={"w": WORD})
    contents = SubElement(document, tag(WORD, "body"))
    for block in [flow.Paragraph("title", title), *flow.paragraphs(body, formatted)]:
        text = ("• " if block.kind == "list" else "") + block.text
        paragraph = SubElement(contents, tag(WORD, "p"))
        run = SubElement(paragraph, tag(WORD, "r"))
        if block.kind == "page":
            SubElement(run, tag(WORD, "br"), {tag(WORD, "type"): "page"})
            continue
        if block.kind in ("title", "heading1", "heading2"):
            props = SubElement(run, tag(WORD, "rPr"))
            SubElement(props, tag(WORD, "b"))
            sizes = {"title": "48", "heading1": "42", "heading2": "32"}
            SubElement(props, tag(WORD, "sz"), {tag(WORD, "val"): sizes[block.kind]})
        node = SubElement(run, tag(WORD, "t"), {"{http://www.w3.org/XML/1998/namespace}space": "preserve"})
        node.text = "".join(char for char in text if ord(char) >= 32 or char == "\t")
    archive = io.BytesIO()
    with ZipFile(archive, "w", ZIP_DEFLATED) as output:
        for name, value in (("[Content_Types].xml", types), ("_rels/.rels", rels), ("word/document.xml", document)):
            output.writestr(name, tostring(value, encoding="UTF-8", xml_declaration=True))
    return archive.getvalue()


@router.get("/documents/{key}/docx")
def document_docx(key: str, request: Request, version: int | None = None):
    with core.db() as connection:
        org = core.member(connection, request)["org"]
        row = core.scoped(connection, "documents", key, org)
    if version is not None and row["version"] != version:
        core.fail(409, "version_conflict_or_locked")
    if row["mode"] != "flow":
        core.fail(422, "unsupported_format")
    body = row["rendered"] if row["rendered"] is not None else row["body"]
    if row["number"]:
        body += f"\n\n{row['number']} · {row['issued'][:10]}"
    return Response(export(row["title"], body, row["formatted"]),
                    media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    headers={"Content-Disposition": f'attachment; filename="forma-{key}.docx"'})


@router.post("/templates/import-docx")
async def preview_docx(request: Request):
    with core.db() as connection:
        core.member(connection, request, "edit")
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > 2_000_000:
            core.fail(413, "file_too_large")
    try:
        with ZipFile(io.BytesIO(data)) as source:
            file = source.getinfo("word/document.xml")
            if file.file_size > 2_000_000:
                core.fail(413, "file_too_large")
            root = safe_xml.fromstring(source.read(file))
        body = root.find(tag(WORD, "body"))
        paragraphs = []
        for paragraph in body.iter(tag(WORD, "p")):
            paragraphs.append("".join(node.text or "" for node in paragraph.iter(tag(WORD, "t"))))
    except core.HTTPException:
        raise
    except (AttributeError, RuntimeError, ValueError, OSError, KeyError, SyntaxError, BadZipFile, DefusedXmlException):
        core.fail(422, "invalid_file")
    title = next((value.strip() for value in paragraphs if value.strip()), "")
    text = "\n".join(paragraphs).strip()
    if not title or len(text) > 30000:
        core.fail(422, "invalid_file")
    return {"title": title[:180], "body": text}


class TextFromHTML(HTMLParser):
    block = {"p", "div", "li", "br", "h1", "h2", "h3", "h4", "blockquote", "tr"}
    hidden = {"script", "style", "head", "svg", "iframe", "object", "template", "noscript"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.skipped = []

    def handle_starttag(self, tag, attrs):
        if tag in self.hidden:
            self.skipped.append(tag)
        elif not self.skipped and tag in self.block:
            self.parts.append("\n")

    def handle_startendtag(self, tag, attrs):
        if not self.skipped and tag in self.block:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if self.skipped:
            if self.skipped[-1] == tag:
                self.skipped.pop()
        elif tag in self.block:
            self.parts.append("\n")

    def handle_data(self, data):
        if not self.skipped:
            self.parts.append(data)


@router.post("/templates/import-html")
async def preview_html(request: Request):
    with core.db() as connection:
        core.member(connection, request, "edit")
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > 150_000:
            core.fail(413, "file_too_large")
    parser = TextFromHTML()
    try:
        parser.feed(data.decode("utf-8-sig"))
        parser.close()
    except UnicodeDecodeError:
        core.fail(422, "invalid_file")
    paragraphs = [" ".join(line.split()) for line in "".join(parser.parts).splitlines()]
    paragraphs = [line for line in paragraphs if line]
    text = "\n\n".join(paragraphs)
    if not text or len(text) > 30000:
        core.fail(422, "invalid_file")
    return {"title": paragraphs[0][:180], "body": text}
