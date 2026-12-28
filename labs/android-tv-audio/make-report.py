"""Export the maintained feasibility/change record to native Word paragraphs, tables and source hyperlinks."""

from pathlib import Path
import re
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.opc.constants import RELATIONSHIP_TYPE as RT

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'docs' / 'ANDROID-TV-FEASIBILITY.md'
OUTPUT = ROOT / 'docs' / 'Android-TV-Audio-Change-Record.docx'


def text_runs(paragraph, value):
    """Keep sources as real, inspectable hyperlinks; retain technical identifiers as ordinary text."""

    position = 0
    for match in re.finditer(r'\[([^\]]+)\]\((https?://[^)]+)\)', value):
        paragraph.add_run(value[position:match.start()].replace('`', ''))
        link = OxmlElement('w:hyperlink')
        link.set(qn('r:id'), paragraph.part.relate_to(match[2], RT.HYPERLINK, is_external=True))
        run = OxmlElement('w:r')
        properties = OxmlElement('w:rPr')
        underline = OxmlElement('w:u')
        underline.set(qn('w:val'), 'single')
        properties.append(underline)
        run.append(properties)
        content = OxmlElement('w:t')
        content.text = match[1]
        run.append(content)
        link.append(run)
        paragraph._p.append(link)
        position = match.end()
    paragraph.add_run(value[position:].replace('`', ''))


document = Document()
section = document.sections[0]
section.page_width, section.page_height = Inches(8.5), Inches(11)
section.top_margin = section.bottom_margin = section.left_margin = section.right_margin = Inches(1)
for name in ['Normal', 'Title', 'Heading 1', 'Heading 2', 'List Bullet']:
    style = document.styles[name]
    style.font.name = 'Times New Roman'
    style.font.color.rgb = RGBColor(0, 0, 0)
    style.font.size = Pt(12 if name in ['Normal', 'List Bullet'] else 18 if name == 'Title' else 15)
    style.paragraph_format.line_spacing = 1.1
    style.paragraph_format.space_after = Pt(6)
    if name.startswith('Heading'):
        style.paragraph_format.space_before = Pt(12)
        style.paragraph_format.keep_with_next = True
for border in document.styles['Title'].element.xpath('./w:pPr/w:pBdr/w:bottom'):
    border.set(qn('w:val'), 'nil')

lines = SOURCE.read_text(encoding='utf-8').splitlines()
index = 0
while index < len(lines):
    line = lines[index].strip()
    if not line:
        index += 1
        continue
    if line.startswith('|'):
        rows = []
        while index < len(lines) and lines[index].strip().startswith('|'):
            cells = [cell.strip() for cell in lines[index].strip().strip('|').split('|')]
            if not all(re.fullmatch(r'[:\- ]+', cell) for cell in cells):
                rows.append(cells)
            index += 1
        table = document.add_table(rows=0, cols=len(rows[0]))
        table.style = 'Table Grid'
        table.autofit = False
        for row_number, row_data in enumerate(rows):
            row = table.add_row()
            for cell, value in zip(row.cells, row_data):
                cell.width = Inches(6.5 / len(row_data))
                cell.vertical_alignment = 0
                text_runs(cell.paragraphs[0], value)
                for run in cell.paragraphs[0].runs:
                    run.font.size = Pt(10)
                    run.bold = row_number == 0
                if row_number == 0:
                    shade = OxmlElement('w:shd')
                    shade.set(qn('w:fill'), 'E7E6E6')
                    cell._tc.get_or_add_tcPr().append(shade)
            if row_number == 0:
                row._tr.get_or_add_trPr().append(OxmlElement('w:tblHeader'))
            row._tr.get_or_add_trPr().append(OxmlElement('w:cantSplit'))
        continue
    if line.startswith('# '):
        paragraph = document.add_paragraph(style='Title')
        text_runs(paragraph, line[2:])
    elif line.startswith('## '):
        paragraph = document.add_paragraph(style='Heading 1')
        text_runs(paragraph, line[3:])
    else:
        bullet = line.startswith('- ')
        paragraph = document.add_paragraph(style='List Bullet' if bullet else 'Normal')
        text_runs(paragraph, line[2:] if bullet else line)
    index += 1

footer = section.footer.paragraphs[0]
footer.alignment = 1
footer.add_run('Real Media Launcher audio lab. Page ')
field = OxmlElement('w:fldSimple')
field.set(qn('w:instr'), 'PAGE')
footer._p.append(field)
document.core_properties.title = 'Android TV audio feasibility and change record'
document.core_properties.subject = 'Architecture, official SDK proof of concept, capability matrix, evidence and limitations'
document.core_properties.author = 'Real Media Launcher project'
document.save(OUTPUT)

# Validate native structure and relationships independently of the unavailable visual renderer.

from zipfile import ZipFile
from lxml import etree
with ZipFile(OUTPUT) as archive:
    assert archive.testzip() is None
    for name in archive.namelist():
        if name.endswith('.xml') or name.endswith('.rels'):
            etree.fromstring(archive.read(name))
    links = etree.fromstring(archive.read('word/_rels/document.xml.rels')).xpath('//*[local-name()="Relationship" and contains(@Type,"hyperlink")]/@Target')
    assert links and all(value.startswith('https://') for value in links)
assert len(Document(OUTPUT).tables) == 2
print(f'PASS DOCX ZIP/XML/native tables and {len(links)} source links: {OUTPUT}; visual rendering requires LibreOffice/Word')
