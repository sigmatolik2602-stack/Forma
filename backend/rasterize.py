"""Render one static background from stdin in a short-lived subprocess."""

import io
import re
import resource
import sys
from contextlib import closing
from xml.etree import ElementTree

from defusedxml.ElementTree import fromstring

SVG_NS = "http://www.w3.org/2000/svg"
TAGS = {"svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "text", "tspan"}
ATTRIBUTES = {
    "viewBox", "width", "height", "x", "y", "x1", "x2", "y1", "y2", "cx", "cy", "r", "rx", "ry",
    "d", "points", "fill", "stroke", "stroke-width", "fill-rule", "stroke-linecap", "stroke-linejoin",
    "font-family", "font-size", "font-weight", "text-anchor", "opacity", "transform",
}


def svg_image(data):
    from cairosvg.surface import PNGSurface

    root = fromstring(data)
    namespace = "{" + SVG_NS + "}"
    if root.tag not in ("svg", namespace + "svg"):
        raise ValueError("Expected SVG")
    nodes = list(root.iter())
    if len(nodes) > 3000:
        raise ValueError("Too many SVG elements")
    for node in nodes:
        kind = node.tag.removeprefix(namespace)
        if kind not in TAGS:
            raise ValueError("Unsupported SVG element")
        node.tag = namespace + kind
        for key, value in list(node.attrib.items()):
            if key not in ATTRIBUTES or len(value) > 60_000 or re.search(r"url\s*\(|@import", value, re.I):
                del node.attrib[key]
    def deny_resource(url, resource_type):
        raise ValueError("External resources are disabled")

    return PNGSurface.convert(bytestring=ElementTree.tostring(root), output_width=1400,
                              output_height=1400, unsafe=False, url_fetcher=deny_resource)


def pdf_image(data):
    import pypdfium2 as pdfium

    with pdfium.PdfDocument(data) as document:
        if len(document) < 1:
            raise ValueError("No PDF pages")
        with closing(document[0]) as page:
            width, height = page.get_size()
            if min(width, height) <= 0 or max(width, height) > 20000:
                raise ValueError("Invalid page size")
            with closing(page.render(scale=1400 / max(width, height), draw_annots=False)) as bitmap:
                output = io.BytesIO()
                bitmap.to_pil().save(output, "PNG")
                return output.getvalue()


def run():
    resource.setrlimit(resource.RLIMIT_CPU, (3, 4))
    resource.setrlimit(resource.RLIMIT_AS, (512_000_000, 512_000_000))
    data = sys.stdin.buffer.read(4_000_001)
    if len(data) > 4_000_000:
        raise ValueError("Background too large")
    handler = {"svg": svg_image, "pdf": pdf_image}[sys.argv[1]]
    sys.stdout.buffer.write(handler(data))


if __name__ == "__main__":
    run()
