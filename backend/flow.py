import re
from dataclasses import dataclass


@dataclass
class Paragraph:
    kind: str
    text: str


def paragraphs(text, formatted):
    if not formatted:
        return [Paragraph("body", line) for line in text.split("\n")]
    blocks = []
    for line in text.split("\n"):
        if line.startswith("\\"):
            blocks.append(Paragraph("body", line[1:]))
        elif line.strip() == "[[page]]":
            blocks.append(Paragraph("page", ""))
        elif line.startswith("## "):
            blocks.append(Paragraph("heading2", line[3:]))
        elif line.startswith("# "):
            blocks.append(Paragraph("heading1", line[2:]))
        elif line.startswith("- "):
            blocks.append(Paragraph("list", line[2:]))
        elif re.match(r"^[1-9][0-9]{0,2}\. ", line):
            blocks.append(Paragraph("ordered", line))
        elif line.startswith("> "):
            blocks.append(Paragraph("quote", line[2:]))
        else:
            blocks.append(Paragraph("body", line))
    return blocks


def pdf_body(output, text, formatted, font):
    if not formatted:
        output.set_font("Forma", size=12)
        output.multi_cell(0, 7, text)
        return
    style = {
        "heading1": (21, 10, 0), "heading2": (16, 8, 0), "list": (12, 7, 4),
        "ordered": (12, 7, 4), "quote": (11, 7, 8), "body": (12, 7, 0),
    }
    bold_path = font.with_name(font.stem + "-Bold" + font.suffix)
    if bold_path.is_file():
        output.add_font("Forma", style="B", fname=bold_path)
    for block in paragraphs(text, formatted=True):
        if block.kind == "page":
            output.add_page()
            continue
        size, height, indent = style[block.kind]
        bold = block.kind.startswith("heading") and bold_path.is_file()
        output.set_font("Forma", style="B" if bold else "", size=size)
        output.set_x(output.l_margin + indent)
        line = ("• " if block.kind == "list" else "") + block.text
        if line:
            output.multi_cell(0, height, line)
        else:
            output.ln(4)


def substitute(text, render):
    lines = []
    for original in text.split("\n"):
        replaced = render(original)
        if original != replaced and not original.startswith("\\") and paragraphs(original, True)[0].kind == "body":
            if replaced.startswith("\\") or paragraphs(replaced, True)[0].kind != "body":
                replaced = "\\" + replaced
        lines.append(replaced)
    return "\n".join(lines)
