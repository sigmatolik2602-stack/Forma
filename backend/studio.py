import io
from typing import Annotated, Literal
from uuid import UUID

from fpdf.enums import MethodReturnValue, XPos, YPos
from pydantic import BaseModel, Field, model_validator


class Element(BaseModel):
    id: UUID
    kind: Literal["text", "frame", "line", "signature", "qr", "image", "table"] = "text"
    text: str = Field(default="", max_length=4000)
    x: float = Field(ge=0, le=600)
    y: float = Field(ge=0, le=600)
    width: float = Field(ge=1, le=600)
    height: float = Field(ge=1, le=600)
    size: float = Field(default=14, ge=6, le=96)
    align: Literal["L", "C", "R"] = "L"
    asset_id: UUID | None = None
    cells: list[list[Annotated[str, Field(max_length=800)]]] | None = Field(default=None, max_length=15)
    header: bool = False

    @model_validator(mode="after")
    def table_shape(self):
        if self.kind == "table":
            if not self.cells or not 1 <= len(self.cells[0]) <= 8 or any(len(row) != len(self.cells[0]) for row in self.cells):
                raise ValueError("Expected a rectangular table of up to 15 rows and 8 columns")
        elif self.cells is not None or self.header:
            raise ValueError("Table properties require a table element")
        return self

    def texts(self):
        return [self.text, *(cell for row in self.cells or [] for cell in row)]

    def substitute(self, replace):
        self.text = replace(self.text)
        if self.cells:
            self.cells = [[replace(cell) for cell in row] for row in self.cells]

    color: str = Field(default="#111111", pattern=r"^#[0-9a-fA-F]{6}$")


class Page(BaseModel):
    width: float = Field(default=297, ge=50, le=600)
    height: float = Field(default=210, ge=50, le=600)
    elements: list[Element] = Field(default_factory=list, max_length=60)

    @model_validator(mode="after")
    def bounds(self):
        ids = set()
        for element in self.elements:
            if element.id in ids:
                raise ValueError("Duplicate element ID")
            ids.add(element.id)
            if (element.kind == "image") != (element.asset_id is not None):
                raise ValueError("Image elements require an asset ID")
            if element.x + element.width > self.width or element.y + element.height > self.height:
                raise ValueError("Element crosses page boundary")
        if sum(element.kind == "image" for element in self.elements) > 12:
            raise ValueError("Too many image elements")
        return self


class Canvas(Page):
    pages: list[Page] = Field(default_factory=list, max_length=11)

    def all_pages(self):
        return [self, *self.pages]

    def all_elements(self):
        return (element for page in self.all_pages() for element in page.elements)


class LayoutOverflow(ValueError):
    pass


def render(canvas, output, qr=None, images=None):
    output.set_auto_page_break(False)
    for page in canvas.all_pages():
        output.add_page(orientation="P", format=(page.width, page.height))
        render_page(page, output, qr, images)


def render_page(page, output, qr, images):
    for element in page.elements:
        color = tuple(int(element.color[index:index + 2], 16) for index in (1, 3, 5))
        output.set_draw_color(*color)
        if element.kind == "image":
            if images is not None:
                data = images[str(element.asset_id)]
                output.image(io.BytesIO(data), x=element.x, y=element.y, w=element.width, h=element.height, keep_aspect_ratio=True)
            continue
        if element.kind == "table":
            render_table(element, output, color)
            continue
        if element.kind == "frame":
            output.rect(element.x, element.y, element.width, element.height)
            continue
        if element.kind in ("line", "signature"):
            y = element.y + element.height
            output.line(element.x, y, element.x + element.width, y)
        if element.kind == "line":
            continue
        if element.kind == "qr":
            if qr is not None:
                side = min(element.width, element.height)
                output.image(qr, x=element.x, y=element.y, w=side, h=side)
            continue
        output.set_text_color(*color)
        output.set_font("Forma", size=element.size)
        output.set_xy(element.x, element.y)
        line_height = element.size * 0.45
        lines = output.multi_cell(element.width, line_height, element.text, dry_run=True,
                                  output=MethodReturnValue.LINES)
        if len(lines) * line_height > element.height + 0.001:
            raise LayoutOverflow(str(element.id))
        output.multi_cell(element.width, line_height, element.text, align=element.align,
                          new_x=XPos.LEFT, new_y=YPos.NEXT)


def render_table(element, output, color):
    width = element.width / len(element.cells[0])
    height = element.height / len(element.cells)
    line_height = element.size * 0.45
    if width < 4 or height < 2:
        raise LayoutOverflow(str(element.id))
    output.set_font("Forma", size=element.size)
    output.set_text_color(*color)
    for row_index, row in enumerate(element.cells):
        for col_index, text in enumerate(row):
            x = element.x + col_index * width
            y = element.y + row_index * height
            if element.header and row_index == 0:
                output.set_fill_color(235, 235, 235)
                output.rect(x, y, width, height, style="DF")
            else:
                output.rect(x, y, width, height)
            if not text:
                continue
            output.set_xy(x + 1, y + 1)
            lines = output.multi_cell(width - 2, line_height, text, dry_run=True, output=MethodReturnValue.LINES)
            if len(lines) * line_height > height - 2 + 0.001:
                raise LayoutOverflow(str(element.id))
            output.multi_cell(width - 2, line_height, text, align=element.align,
                              new_x=XPos.LEFT, new_y=YPos.NEXT)
