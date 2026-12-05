#!/usr/bin/env python3
"""Build BA_V4_UAV_PAS.md, BA_V4_UAV_PAS.docx (VJU Bộ 1 Times New Roman B&W), and BA_V4_UAV_PAS.pdf."""
import os
import re
import glob
import html
import base64
import tempfile
import subprocess
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls

ROOT = "/Volumes/D/Codex/projects/uav-pas-platform"
SEC_DIR = f"{ROOT}/docs/business/ba_v4_sections"
OUT_DIR = f"{ROOT}/docs/business"
LOGO_PATH = f"{OUT_DIR}/assets/vju-logo.png"
MERGED_MD = f"{OUT_DIR}/BA_V4_UAV_PAS.md"
OUT_DOCX = f"{OUT_DIR}/BA_V4_UAV_PAS.docx"
OUT_PDF = f"{OUT_DIR}/BA_V4_UAV_PAS.pdf"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

SECTION_FILES = [
    "00_front_matter.md",
    "01_ch1_overview_team.md",
    "02_ch2_actors_rbac.md",
    "03_ch3_portals_flows.md",
    "04_ch4_states_rules.md",
    "05_ch5_functional_usecases_part1.md",
    "06_ch5_functional_usecases_part2.md",
    "07_ch6_ui_ux_specs.md",
    "08_ch7_user_stories_backlog.md",
    "09_ch8_data_model_dictionary.md",
    "10_ch9_10_11_nfr_uat_roadmap.md",
]


def resolve_img(rel_path: str) -> str:
    # Markdown sections live in docs/business/ba_v4_sections/, referencing ../figures_v4/... or ../ui_v4/...
    abs_p = os.path.normpath(os.path.join(SEC_DIR, rel_path))
    if not os.path.exists(abs_p):
        raise FileNotFoundError(f"Missing referenced image: {rel_path} -> {abs_p}")
    return abs_p


def merge_markdown() -> str:
    parts = []
    for fn in SECTION_FILES:
        p = os.path.join(SEC_DIR, fn)
        txt = open(p, encoding="utf-8").read().strip()
        parts.append(txt)
    merged = "\n\n".join(parts) + "\n"
    # Rewrite relative image paths for merged file living directly in docs/business/
    merged_for_file = merged.replace("](../figures_v4/", "](figures_v4/").replace("](../ui_v4/", "](ui_v4/")
    open(MERGED_MD, "w", encoding="utf-8").write(merged_for_file)
    return merged


# ==============================================================================
# Markdown Parser (Headings, Paragraphs, Bullets, Blockquotes, Tables, Images)
# ==============================================================================
def parse_blocks(md_text: str):
    lines = md_text.splitlines()
    blocks = []
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]
        s = line.strip()
        if not s or s == "---":
            i += 1
            continue
        # Image line
        m_img = re.match(r"^!\[([^\]]*)\]\(([^)]+)\)$", s)
        if m_img:
            blocks.append(("image", m_img.group(1), resolve_img(m_img.group(2))))
            i += 1
            continue
        # Heading
        m_h = re.match(r"^(#{1,4})\s+(.*)$", s)
        if m_h:
            blocks.append(("heading", len(m_h.group(1)), m_h.group(2).strip()))
            i += 1
            continue
        # Table
        if s.startswith("|") and i + 1 < n and re.match(r"^\|[\s:\-|]+\|$", lines[i + 1].strip()):
            hdr = [c.strip() for c in s.strip("|").split("|")]
            i += 2
            rows = []
            while i < n and lines[i].strip().startswith("|"):
                row = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                while len(row) < len(hdr):
                    row.append("")
                rows.append(row[:len(hdr)])
                i += 1
            blocks.append(("table", hdr, rows))
            continue
        # Blockquote
        if s.startswith(">"):
            qlines = []
            while i < n and lines[i].strip().startswith(">"):
                qlines.append(lines[i].strip().lstrip(">").strip())
                i += 1
            blocks.append(("quote", " ".join(qlines)))
            continue
        # Bullet or numbered list
        if re.match(r"^([-*•]|\d+\.)\s+", s):
            items = []
            while i < n and re.match(r"^\s*([-*•]|\d+\.)\s+", lines[i]):
                raw = lines[i]
                indent = len(raw) - len(raw.lstrip())
                m_li = re.match(r"^\s*([-*•]|\d+\.)\s+(.*)$", raw)
                items.append((indent > 0, m_li.group(1), m_li.group(2).strip()))
                i += 1
            blocks.append(("list", items))
            continue
        # Regular paragraph
        plines = []
        while i < n:
            cur = lines[i].strip()
            if not cur or cur == "---" or cur.startswith("#") or cur.startswith("|") or cur.startswith(">") or cur.startswith("![") or re.match(r"^([-*•]|\d+\.)\s+", cur):
                break
            plines.append(cur)
            i += 1
        blocks.append(("para", " ".join(plines)))
    return blocks


# ==============================================================================
# DOCX Builder (Exact VJU Cover + Bộ 1 Black & White Times New Roman)
# ==============================================================================
def set_run_font(run, size_pt=13, bold=False, italic=False, font_name="Times New Roman"):
    run.font.name = font_name
    run.font.size = Pt(size_pt)
    run.bold = bold
    run.italic = italic
    run.font.color.rgb = RGBColor(0x00, 0x00, 0x00)
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.insert(0, rfonts)
    rfonts.set(qn("w:ascii"), font_name)
    rfonts.set(qn("w:hAnsi"), font_name)
    rfonts.set(qn("w:cs"), font_name)
    rfonts.set(qn("w:eastAsia"), font_name)


def add_inline_formatted(p, text: str, base_pt=13, force_bold=False, force_italic=False):
    # Parse **bold**, *italic*, `code`
    tokens = re.split(r"(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)", text)
    for tok in tokens:
        if not tok:
            continue
        if tok.startswith("**") and tok.endswith("**"):
            r = p.add_run(tok[2:-2])
            set_run_font(r, base_pt, bold=True, italic=force_italic)
        elif tok.startswith("*") and tok.endswith("*"):
            r = p.add_run(tok[1:-1])
            set_run_font(r, base_pt, bold=force_bold, italic=True)
        elif tok.startswith("`") and tok.endswith("`"):
            r = p.add_run(tok[1:-1])
            set_run_font(r, max(9.5, base_pt - 1.5), bold=force_bold, italic=False, font_name="Courier New")
        else:
            r = p.add_run(tok)
            set_run_font(r, base_pt, bold=force_bold, italic=force_italic)


def set_section_a4_vju(sect, with_double_border=False):
    sect.page_width = Cm(21.0)
    sect.page_height = Cm(29.7)
    sect.top_margin = Cm(2.0)
    sect.bottom_margin = Cm(2.0)
    sect.left_margin = Cm(3.0)
    sect.right_margin = Cm(2.0)
    sectPr = sect._sectPr
    # Remove any old borders
    for old in sectPr.findall(qn("w:pgBorders")):
        sectPr.remove(old)
    if with_double_border:
        pgBorders = OxmlElement("w:pgBorders")
        pgBorders.set(qn("w:offsetFrom"), "page")
        for side in ("top", "left", "bottom", "right"):
            el = OxmlElement(f"w:{side}")
            el.set(qn("w:val"), "double")
            el.set(qn("w:sz"), "12")
            el.set(qn("w:space"), "24")
            el.set(qn("w:color"), "000000")
            pgBorders.append(el)
        sectPr.append(pgBorders)


def add_page_number_footer(sect):
    sect.footer.is_linked_to_previous = False
    p = sect.footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    run = p.add_run()
    set_run_font(run, 11)
    fld1 = parse_xml(f'<w:fldChar {nsdecls("w")} w:fldCharType="begin"/>')
    instr = parse_xml(f'<w:instrText {nsdecls("w")} xml:space="preserve"> PAGE </w:instrText>')
    fld2 = parse_xml(f'<w:fldChar {nsdecls("w")} w:fldCharType="separate"/>')
    fld3 = parse_xml(f'<w:fldChar {nsdecls("w")} w:fldCharType="end"/>')
    run._r.append(fld1)
    run._r.append(instr)
    run._r.append(fld2)
    run._r.append(fld3)


def add_toc_field(doc):
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_before = Pt(6)
    p_title.paragraph_format.space_after = Pt(12)
    r = p_title.add_run("MỤC LỤC")
    set_run_font(r, 15, bold=True)

    p = doc.add_paragraph()
    r = p.add_run()
    set_run_font(r, 12)
    r._r.append(parse_xml(f'<w:fldChar {nsdecls("w")} w:fldCharType="begin"/>'))
    r._r.append(parse_xml(f'<w:instrText {nsdecls("w")} xml:space="preserve"> TOC \\o "1-3" \\h \\z \\u </w:instrText>'))
    r._r.append(parse_xml(f'<w:fldChar {nsdecls("w")} w:fldCharType="separate"/>'))
    r_hint = p.add_run("(Nhấp chuột phải chọn Update Field / Cập nhật trường trong Word để đồng bộ số trang tự động)")
    set_run_font(r_hint, 11, italic=True)
    r2 = p.add_run()
    r2._r.append(parse_xml(f'<w:fldChar {nsdecls("w")} w:fldCharType="end"/>'))


def set_cell_borders(cell, color="000000", sz="4"):
    tcPr = cell._tc.get_or_add_tcPr()
    tcBorders = OxmlElement("w:tcBorders")
    for side in ("top", "left", "bottom", "right"):
        b = OxmlElement(f"w:{side}")
        b.set(qn("w:val"), "single")
        b.set(qn("w:sz"), sz)
        b.set(qn("w:space"), "0")
        b.set(qn("w:color"), color)
        tcBorders.append(b)
    tcPr.append(tcBorders)


def set_cell_shading(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)


def set_cell_margins(cell, top=60, bottom=60, left=100, right=100):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for k, v in [("top", top), ("bottom", bottom), ("left", left), ("right", right)]:
        el = OxmlElement(f"w:{k}")
        el.set(qn("w:w"), str(v))
        el.set(qn("w:type"), "dxa")
        tcMar.append(el)
    tcPr.append(tcMar)


def build_docx(blocks):
    doc = Document()

    # Base Normal style = Times New Roman 13pt, black, line spacing 1.3
    normal = doc.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(13)
    normal.font.color.rgb = RGBColor(0x00, 0x00, 0x00)
    normal.paragraph_format.line_spacing = 1.3
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.space_before = Pt(0)

    # Configure Heading styles cleanly in Times New Roman black
    for lvl, sz, bld, itl in [(1, 15, True, False), (2, 14, True, False), (3, 13, True, True), (4, 13, True, False)]:
        st = doc.styles[f"Heading {lvl}"]
        st.font.name = "Times New Roman"
        st.font.size = Pt(sz)
        st.font.bold = bld
        st.font.italic = itl
        st.font.color.rgb = RGBColor(0x00, 0x00, 0x00)
        st.paragraph_format.keep_with_next = True
        st.paragraph_format.space_before = Pt(12 if lvl <= 2 else 8)
        st.paragraph_format.space_after = Pt(6 if lvl <= 2 else 4)
        st.paragraph_format.line_spacing = 1.25

    # Enable updateFields on open
    settings = doc.settings.element
    settings.append(parse_xml(f'<w:updateFields {nsdecls("w")} w:val="true"/>'))

    # ---------------- SECTION 1: VJU DOUBLE-BORDER COVER PAGE ----------------
    s1 = doc.sections[0]
    set_section_a4_vju(s1, with_double_border=True)

    def add_cover_p(text, sz, bold=True, sb=0, sa=4, italic=False):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(sb)
        p.paragraph_format.space_after = Pt(sa)
        p.paragraph_format.line_spacing = 1.2
        r = p.add_run(text)
        set_run_font(r, sz, bold=bold, italic=italic)
        return p

    add_cover_p("ĐẠI HỌC QUỐC GIA HÀ NỘI", 14, bold=True, sb=6, sa=2)
    add_cover_p("TRƯỜNG ĐẠI HỌC VIỆT NHẬT", 14, bold=True, sb=0, sa=2)
    add_cover_p("KHOA CÔNG NGHỆ VÀ KỸ THUẬT TIÊN TIẾN", 13, bold=True, sb=0, sa=4)
    add_cover_p("───────────────", 12, bold=False, sb=0, sa=14)

    p_logo = doc.add_paragraph()
    p_logo.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_logo.paragraph_format.space_before = Pt(4)
    p_logo.paragraph_format.space_after = Pt(18)
    p_logo.add_run().add_picture(LOGO_PATH, width=Cm(3.6))

    add_cover_p("TÀI LIỆU PHÂN TÍCH NGHIỆP VỤ (BA)", 21, bold=True, sb=6, sa=6)
    add_cover_p("Phiên bản 4.0 — Đặc tả Toàn diện Hệ thống (Single Source of Truth)", 13, bold=False, italic=True, sb=0, sa=18)
    add_cover_p("ĐỀ TÀI:", 14, bold=True, sb=4, sa=6)
    add_cover_p("NỀN TẢNG ĐIỀU PHỐI DỊCH VỤ BAY &", 15, bold=True, sb=0, sa=2)
    add_cover_p("SÀN GIAO DỊCH UAV DÂN SỰ (UAV PAS PLATFORM)", 15, bold=True, sb=0, sa=24)

    # Borderless author table matching VJU format
    tbl = doc.add_table(rows=6, cols=2)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    info_rows = [
        ("Nhóm thực hiện:", "1. Nguyễn Xuân Phát — MSSV: 23110209 (Nhóm trưởng · PO/Lead BA/Backend)"),
        ("", "2. Đoàn Kinh Quốc — MSSV: 23110215 (BA phối hợp · Frontend Web Lead)"),
        ("", "3. Lương Gia Khánh — MSSV: 23110180 (BA phối hợp · Mobile & SQA Lead)"),
        ("Lớp / Khóa học:", "BCSE2023"),
        ("Chương trình đào tạo:", "Khoa học và Kỹ thuật máy tính (CSE)"),
        ("Mốc đồng bộ mã nguồn:", "Commit 76a96828 · Flyway V1–V73 · 16 Miền · 197 Màn hình"),
    ]
    for r_idx, (k, v) in enumerate(info_rows):
        row = tbl.rows[r_idx]
        c0, c1 = row.cells[0], row.cells[1]
        c0.width = Cm(4.8)
        c1.width = Cm(10.8)
        for c in (c0, c1):
            set_cell_margins(c, top=45, bottom=45, left=60, right=60)
            tcPr = c._tc.get_or_add_tcPr()
            tcPr.append(parse_xml(f'<w:tcBorders {nsdecls("w")}><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/></w:tcBorders>'))
        p0 = c0.paragraphs[0]
        p0.paragraph_format.space_after = Pt(2)
        p0.paragraph_format.line_spacing = 1.2
        r0 = p0.add_run(k)
        set_run_font(r0, 12.5, bold=True)
        p1 = c1.paragraphs[0]
        p1.paragraph_format.space_after = Pt(2)
        p1.paragraph_format.line_spacing = 1.2
        r1 = p1.add_run(v)
        set_run_font(r1, 12.5, bold=(r_idx == 0))

    add_cover_p("Hà Nội, tháng 12 năm 2026", 13, bold=True, sb=42, sa=0)

    # ---------------- SECTION 2: MAIN DOCUMENT (NO PAGE BORDER, PAGE NUMBERS) ----------------
    s2 = doc.add_section(WD_SECTION.NEW_PAGE)
    set_section_a4_vju(s2, with_double_border=False)
    add_page_number_footer(s2)

    # Add TOC page + List of Figures summary
    add_toc_field(doc)

    # Build List of Figures (25 diagrams + 24 UI images)
    figs = [b[1] for b in blocks if b[0] == "image"]
    doc.add_page_break()
    p_lof = doc.add_paragraph()
    p_lof.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_lof.paragraph_format.space_after = Pt(8)
    r_lof = p_lof.add_run(f"DANH MỤC SƠ ĐỒ VÀ HÌNH ẢNH ({len(figs)} HÌNH)")
    set_run_font(r_lof, 15, bold=True)
    for idx_f, cap in enumerate(figs, 1):
        pf = doc.add_paragraph()
        pf.paragraph_format.space_before = Pt(0)
        pf.paragraph_format.space_after = Pt(3)
        pf.paragraph_format.line_spacing = 1.15
        rf = pf.add_run(f"{idx_f:02d}. {cap}")
        set_run_font(rf, 11.5)

    # Render all blocks
    first_h1 = True
    for blk in blocks:
        kind = blk[0]
        if kind == "heading":
            lvl, text = blk[1], blk[2]
            if lvl == 1:
                if first_h1:
                    doc.add_page_break()
                    first_h1 = False
                else:
                    doc.add_page_break()
                p = doc.add_heading(level=1)
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
                p.paragraph_format.keep_with_next = True
                add_inline_formatted(p, text.upper(), base_pt=15, force_bold=True)
            elif lvl == 2:
                p = doc.add_heading(level=2)
                p.paragraph_format.keep_with_next = True
                add_inline_formatted(p, text, base_pt=14, force_bold=True)
            elif lvl == 3:
                p = doc.add_heading(level=3)
                p.paragraph_format.keep_with_next = True
                add_inline_formatted(p, text, base_pt=13, force_bold=True, force_italic=True)
            else:
                p = doc.add_heading(level=4)
                p.paragraph_format.keep_with_next = True
                add_inline_formatted(p, text, base_pt=13, force_bold=True)

        elif kind == "para":
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            p.paragraph_format.line_spacing = 1.3
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(6)
            add_inline_formatted(p, blk[1], base_pt=13)

        elif kind == "quote":
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            p.paragraph_format.left_indent = Cm(0.8)
            p.paragraph_format.right_indent = Cm(0.4)
            p.paragraph_format.line_spacing = 1.25
            p.paragraph_format.space_before = Pt(4)
            p.paragraph_format.space_after = Pt(6)
            pPr = p._p.get_or_add_pPr()
            pPr.append(parse_xml(f'<w:pBdr {nsdecls("w")}><w:left w:val="single" w:sz="12" w:space="8" w:color="000000"/></w:pBdr>'))
            pPr.append(parse_xml(f'<w:shd {nsdecls("w")} w:fill="F7F7F7"/>'))
            add_inline_formatted(p, blk[1], base_pt=12, force_italic=True)

        elif kind == "list":
            for is_sub, marker, txt in blk[1]:
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
                p.paragraph_format.left_indent = Cm(1.4 if is_sub else 0.7)
                p.paragraph_format.first_line_indent = Cm(-0.4)
                p.paragraph_format.line_spacing = 1.28
                p.paragraph_format.space_before = Pt(0)
                p.paragraph_format.space_after = Pt(3.5)
                prefix = f"{marker} " if re.match(r"^\d+\.$", marker) else ("◦ " if is_sub else "• ")
                r_pre = p.add_run(prefix)
                set_run_font(r_pre, 13, bold=re.match(r"^\d+\.$", marker) is not None)
                add_inline_formatted(p, txt, base_pt=13)

        elif kind == "image":
            cap, img_path = blk[1], blk[2]
            p_im = doc.add_paragraph()
            p_im.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_im.paragraph_format.space_before = Pt(6)
            p_im.paragraph_format.space_after = Pt(3)
            p_im.paragraph_format.keep_with_next = True
            p_im.add_run().add_picture(img_path, width=Cm(15.6))

            p_cap = doc.add_paragraph()
            p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_cap.paragraph_format.space_before = Pt(0)
            p_cap.paragraph_format.space_after = Pt(8)
            p_cap.paragraph_format.line_spacing = 1.15
            rc = p_cap.add_run(cap)
            set_run_font(rc, 11, italic=True)

        elif kind == "table":
            hdr, rows = blk[1], blk[2]
            ncols = len(hdr)
            t = doc.add_table(rows=1 + len(rows), cols=ncols)
            t.alignment = WD_TABLE_ALIGNMENT.CENTER
            t.autofit = True
            tblPr = t._tbl.tblPr
            tblPr.append(parse_xml(f'<w:tblW {nsdecls("w")} w:w="9072" w:type="dxa"/>'))

            # Choose readable table font size based on column count
            t_pt = 9.5 if ncols >= 6 else (10.0 if ncols >= 5 else 10.5)

            # Header row with tblHeader & cantSplit
            hrow = t.rows[0]
            trPr = hrow._tr.get_or_add_trPr()
            trPr.append(OxmlElement("w:tblHeader"))
            trPr.append(OxmlElement("w:cantSplit"))
            for ci, htxt in enumerate(hdr):
                cell = hrow.cells[ci]
                cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
                set_cell_borders(cell, "000000", "6")
                set_cell_shading(cell, "F2F2F2")
                set_cell_margins(cell, top=65, bottom=65, left=80, right=80)
                p = cell.paragraphs[0]
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
                p.paragraph_format.space_before = Pt(0)
                p.paragraph_format.space_after = Pt(0)
                p.paragraph_format.line_spacing = 1.08
                add_inline_formatted(p, htxt, base_pt=t_pt, force_bold=True)

            # Body rows with cantSplit
            for ri, rvals in enumerate(rows):
                row = t.rows[ri + 1]
                r_trPr = row._tr.get_or_add_trPr()
                r_trPr.append(OxmlElement("w:cantSplit"))
                for ci, val in enumerate(rvals):
                    cell = row.cells[ci]
                    cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
                    set_cell_borders(cell, "000000", "4")
                    set_cell_margins(cell, top=50, bottom=50, left=80, right=80)
                    p = cell.paragraphs[0]
                    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
                    p.paragraph_format.space_before = Pt(0)
                    p.paragraph_format.space_after = Pt(0)
                    p.paragraph_format.line_spacing = 1.08
                    add_inline_formatted(p, val, base_pt=t_pt)

            p_sp = doc.add_paragraph()
            p_sp.paragraph_format.space_before = Pt(0)
            p_sp.paragraph_format.space_after = Pt(4)

    doc.save(OUT_DOCX)
    print("Saved DOCX:", OUT_DOCX, f"({os.path.getsize(OUT_DOCX)/1024/1024:.2f} MB)")


# ==============================================================================
# PDF Builder via Styled HTML + Chrome Headless (Exact A4 VJU Bộ 1 B&W)
# ==============================================================================
def md_inline_html(text: str) -> str:
    s = html.escape(text)
    s = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"\*([^*]+)\*", r"<em>\1</em>", s)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    return s


def build_pdf(blocks):
    # Collect TOC entries & Figures list
    toc_items = []
    fig_items = []
    for idx_b, blk in enumerate(blocks):
        if blk[0] == "heading" and blk[1] in (1, 2):
            toc_items.append((blk[1], blk[2]))
        elif blk[0] == "image":
            fig_items.append(blk[1])

    toc_html = ['<div class="front-page"><h1 class="center-title">MỤC LỤC</h1><div class="toc-list">']
    for lvl, txt in toc_items:
        cls = "toc-h1" if lvl == 1 else "toc-h2"
        toc_html.append(f'<div class="{cls}">{md_inline_html(txt)}</div>')
    toc_html.append('</div></div>')

    lof_html = [f'<div class="front-page"><h1 class="center-title">DANH MỤC SƠ ĐỒ VÀ HÌNH ẢNH ({len(fig_items)} HÌNH)</h1><div class="toc-list">']
    for i_f, cap in enumerate(fig_items, 1):
        lof_html.append(f'<div class="toc-fig">{i_f:02d}. {html.escape(cap)}</div>')
    lof_html.append('</div></div>')

    body_html = []
    first_h1 = True
    for blk in blocks:
        kind = blk[0]
        if kind == "heading":
            lvl, txt = blk[1], blk[2]
            if lvl == 1:
                cls = ' class="chapter-start"' if not first_h1 else ' class="chapter-start"'
                first_h1 = False
                body_html.append(f'<h1{cls}>{md_inline_html(txt.upper())}</h1>')
            else:
                body_html.append(f'<h{lvl}>{md_inline_html(txt)}</h{lvl}>')
        elif kind == "para":
            body_html.append(f'<p>{md_inline_html(blk[1])}</p>')
        elif kind == "quote":
            body_html.append(f'<blockquote>{md_inline_html(blk[1])}</blockquote>')
        elif kind == "list":
            body_html.append("<ul>")
            for is_sub, marker, txt in blk[1]:
                cls = ' class="sub-li"' if is_sub else ""
                body_html.append(f"<li{cls}>{md_inline_html(txt)}</li>")
            body_html.append("</ul>")
        elif kind == "image":
            cap, img_path = blk[1], blk[2]
            body_html.append(f'<figure><img src="file://{img_path}" alt="{html.escape(cap)}"/><figcaption>{html.escape(cap)}</figcaption></figure>')
        elif kind == "table":
            hdr, rows = blk[1], blk[2]
            cls = "tbl-dense" if len(hdr) >= 6 else ("tbl-med" if len(hdr) >= 5 else "tbl-std")
            t_parts = [f'<table class="{cls}"><thead><tr>']
            for h_c in hdr:
                t_parts.append(f"<th>{md_inline_html(h_c)}</th>")
            t_parts.append("</tr></thead><tbody>")
            for r in rows:
                t_parts.append("<tr>")
                for c in r:
                    t_parts.append(f"<td>{md_inline_html(c)}</td>")
                t_parts.append("</tr>")
            t_parts.append("</tbody></table>")
            body_html.append("".join(t_parts))

    full_html = f"""<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8"/>
<title>Tài liệu Phân tích Nghiệp vụ (BA v4.0) — UAV PAS Platform</title>
<style>
  @page {{
    size: A4 portrait;
    margin: 20mm 20mm 20mm 30mm;
    @top-left {{ content: none; }}
    @top-center {{ content: none; }}
    @top-right {{ content: none; }}
    @bottom-left {{ content: none; }}
    @bottom-right {{ content: none; }}
    @bottom-center {{
      content: counter(page);
      font-family: "Times New Roman", Times, serif;
      font-size: 11pt;
      color: #000000;
    }}
  }}
  @page :first {{
    margin: 14mm 14mm 14mm 20mm;
    @top-left {{ content: none; }}
    @top-center {{ content: none; }}
    @top-right {{ content: none; }}
    @bottom-center {{ content: none; }}
  }}
  * {{ box-sizing: border-box; }}
  body {{
    font-family: "Times New Roman", Times, serif;
    font-size: 13pt;
    line-height: 1.3;
    color: #000000;
    background: #FFFFFF;
    margin: 0;
    padding: 0;
  }}
  /* VJU Cover Page */
  .cover-page {{
    width: 100%;
    height: 266mm;
    border: 4px double #000000;
    padding: 16mm 14mm 14mm 14mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    text-align: center;
    page-break-after: always;
  }}
  .cover-top p {{ margin: 2pt 0; text-align: center; line-height: 1.25; }}
  .cover-org {{ font-size: 14pt; font-weight: bold; }}
  .cover-fac {{ font-size: 13pt; font-weight: bold; }}
  .cover-sep {{ font-size: 12pt; margin: 6pt 0 12pt 0 !important; }}
  .cover-logo {{ width: 36mm; height: auto; margin: 8pt auto 14pt auto; display: block; }}
  .cover-title {{ font-size: 21pt; font-weight: bold; margin: 10pt 0 4pt 0; }}
  .cover-sub {{ font-size: 12.5pt; font-style: italic; margin: 0 0 18pt 0; }}
  .cover-topic-lbl {{ font-size: 14pt; font-weight: bold; margin: 8pt 0 4pt 0; }}
  .cover-topic {{ font-size: 15pt; font-weight: bold; line-height: 1.35; margin: 0 0 18pt 0; }}
  .cover-info {{ width: 100%; border-collapse: collapse; margin: 10pt auto; text-align: left; }}
  .cover-info td {{ border: none !important; padding: 4pt 6pt; font-size: 12.5pt; line-height: 1.25; vertical-align: top; }}
  .cover-info td.lbl {{ width: 32%; font-weight: bold; }}
  .cover-date {{ font-size: 13pt; font-weight: bold; margin-top: 18pt; text-align: center; }}

  /* Front pages (TOC / LOF) */
  .front-page {{ page-break-after: always; }}
  h1.center-title {{ text-align: center; font-size: 15pt; font-weight: bold; margin: 0 0 12pt 0; page-break-before: auto; }}
  .toc-h1 {{ font-weight: bold; font-size: 12pt; margin: 5pt 0 2pt 0; }}
  .toc-h2 {{ font-size: 11.5pt; margin: 1.5pt 0 1.5pt 16pt; }}
  .toc-fig {{ font-size: 11pt; margin: 2pt 0; line-height: 1.22; }}

  /* Main content headings */
  h1.chapter-start {{
    page-break-before: always;
    font-size: 15pt;
    font-weight: bold;
    margin: 0 0 10pt 0;
    padding-bottom: 4pt;
    border-bottom: 1.2pt solid #000000;
    break-after: avoid;
  }}
  h2 {{ font-size: 14pt; font-weight: bold; margin: 12pt 0 6pt 0; break-after: avoid; }}
  h3 {{ font-size: 13pt; font-weight: bold; font-style: italic; margin: 9pt 0 4pt 0; break-after: avoid; }}
  h4 {{ font-size: 13pt; font-weight: bold; margin: 8pt 0 3pt 0; break-after: avoid; }}
  p {{ text-align: justify; margin: 0 0 6pt 0; orphans: 3; widows: 3; }}
  ul {{ margin: 2pt 0 6pt 18pt; padding: 0; }}
  li {{ text-align: justify; margin: 0 0 3.5pt 0; }}
  li.sub-li {{ margin-left: 16pt; list-style-type: circle; }}
  blockquote {{
    margin: 6pt 0 8pt 12pt;
    padding: 6pt 10pt;
    border-left: 3pt solid #000000;
    background: #F7F7F7;
    font-style: italic;
    font-size: 12pt;
    text-align: justify;
    break-inside: avoid;
  }}
  code {{ font-family: "Courier New", monospace; font-size: 10.5pt; }}
  table code {{ font-size: 9pt; }}

  /* Figures */
  figure {{
    margin: 8pt 0 10pt 0;
    text-align: center;
    break-inside: avoid;
  }}
  figure img {{
    max-width: 100%;
    max-height: 120mm;
    width: auto;
    height: auto;
    display: block;
    margin: 0 auto 4pt auto;
  }}
  figcaption {{
    font-size: 11pt;
    font-style: italic;
    text-align: center;
    line-height: 1.2;
  }}

  /* Tables — Strict B&W, repeat thead, no row split */
  table {{
    width: 100%;
    border-collapse: collapse;
    margin: 6pt 0 10pt 0;
    table-layout: auto;
  }}
  thead {{ display: table-header-group; }}
  tr {{ break-inside: avoid; }}
  th, td {{
    border: 0.6pt solid #000000;
    padding: 3.5pt 5pt;
    vertical-align: top;
    text-align: left;
    line-height: 1.15;
    word-wrap: break-word;
    overflow-wrap: break-word;
  }}
  th {{ background: #F2F2F2; font-weight: bold; }}
  table.tbl-std th, table.tbl-std td {{ font-size: 10.5pt; }}
  table.tbl-med th, table.tbl-med td {{ font-size: 10pt; }}
  table.tbl-dense th, table.tbl-dense td {{ font-size: 9pt; padding: 3pt 4pt; }}
</style>
</head>
<body>
  <div class="cover-page">
    <div class="cover-top">
      <p class="cover-org">ĐẠI HỌC QUỐC GIA HÀ NỘI</p>
      <p class="cover-org">TRƯỜNG ĐẠI HỌC VIỆT NHẬT</p>
      <p class="cover-fac">KHOA CÔNG NGHỆ VÀ KỸ THUẬT TIÊN TIẾN</p>
      <p class="cover-sep">───────────────</p>
      <img class="cover-logo" src="file://{LOGO_PATH}" alt="Logo VJU"/>
      <div class="cover-title">TÀI LIỆU PHÂN TÍCH NGHIỆP VỤ (BA)</div>
      <div class="cover-sub">Phiên bản 4.0 — Đặc tả Toàn diện Hệ thống (Single Source of Truth)</div>
      <div class="cover-topic-lbl">ĐỀ TÀI:</div>
      <div class="cover-topic">NỀN TẢNG ĐIỀU PHỐI DỊCH VỤ BAY &amp;<br/>SÀN GIAO DỊCH UAV DÂN SỰ (UAV PAS PLATFORM)</div>
    </div>
    <div>
      <table class="cover-info">
        <tr><td class="lbl">Nhóm thực hiện:</td><td><strong>1. Nguyễn Xuân Phát</strong> — MSSV: 23110209 (Nhóm trưởng · PO / Lead BA / Backend)</td></tr>
        <tr><td class="lbl"></td><td><strong>2. Đoàn Kinh Quốc</strong> — MSSV: 23110215 (BA phối hợp · Frontend Web Lead)</td></tr>
        <tr><td class="lbl"></td><td><strong>3. Lương Gia Khánh</strong> — MSSV: 23110180 (BA phối hợp · Mobile &amp; SQA Lead)</td></tr>
        <tr><td class="lbl">Lớp / Khóa học:</td><td>BCSE2023</td></tr>
        <tr><td class="lbl">Chương trình đào tạo:</td><td>Khoa học và Kỹ thuật máy tính (CSE)</td></tr>
        <tr><td class="lbl">Mốc đồng bộ mã nguồn:</td><td>Commit 76a96828 · Flyway V1–V73 · 16 Miền · 197 Màn hình · 49 Hình</td></tr>
      </table>
      <div class="cover-date">Hà Nội, tháng 12 năm 2026</div>
    </div>
  </div>
  {"".join(toc_html)}
  {"".join(lof_html)}
  {"".join(body_html)}
</body>
</html>"""

    tmp_html = "/Users/admin/.gemini/antigravity/brain/737b5146-6283-4099-b23f-d68ea422a61f/scratch/ba_v4_print.html"
    open(tmp_html, "w", encoding="utf-8").write(full_html)
    prof_dir = tempfile.mkdtemp(prefix="chr_pdf_")
    try:
        subprocess.check_call([
            CHROME,
            "--headless=new",
            "--disable-gpu",
            "--no-first-run",
            "--no-default-browser-check",
            f"--user-data-dir={prof_dir}",
            "--no-pdf-header-footer",
            f"--print-to-pdf={OUT_PDF}",
            f"file://{tmp_html}",
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120)
    finally:
        import shutil
        shutil.rmtree(prof_dir, ignore_errors=True)
    print("Saved PDF:", OUT_PDF, f"({os.path.getsize(OUT_PDF)/1024/1024:.2f} MB)")


def main():
    merged = merge_markdown()
    blocks = parse_blocks(merged)
    n_imgs = sum(1 for b in blocks if b[0] == "image")
    n_tbls = sum(1 for b in blocks if b[0] == "table")
    n_words = len(merged.split())
    print(f"Parsed BA v4: {n_words} words | {n_imgs} images | {n_tbls} tables | {len(blocks)} blocks")
    build_docx(blocks)
    build_pdf(blocks)


if __name__ == "__main__":
    main()
