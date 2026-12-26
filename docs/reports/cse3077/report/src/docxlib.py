"""Word helpers that copy the formatting of the CSE3077 sample report (Times New Roman 11, A4, black tables)."""
import re, copy
from docx import Document
from docx.shared import Pt, Cm, RGBColor, Emu
from docx.enum.text import WD_BREAK
from docx.oxml import OxmlElement as OE, parse_xml
from docx.oxml.ns import qn, nsdecls
from PIL import Image
W = 9071  # text width in twentieths of a point

class Doc:
    def __init__(s, pages=None):
        s.d = Document(); s.pages = pages or {}; s.toc, s.figs, s.tabs = [], [], []; s.n = 0; s.refs = {}; s.prev = {}
        sec = s.d.sections[0]; sec.page_width, sec.page_height = Emu(11906*635), Emu(16838*635)
        sec.top_margin = sec.bottom_margin = sec.right_margin = Emu(1134*635); sec.left_margin = Emu(1701*635); sec.different_first_page_header_footer = True
        for name in ('Normal', 'Heading 1', 'Heading 2', 'Heading 3', 'Caption'):
            st = s.d.styles[name]; st.font.name = 'Times New Roman'; st.font.size = Pt(11); st.font.color.rgb = RGBColor(0, 0, 0); st.font.italic = False; st.font.bold = name != 'Normal'
            f = st.element.get_or_add_rPr().get_or_add_rFonts()
            for a in list(f.attrib):
                if 'heme' in a: del f.attrib[a]
            for a in ('ascii', 'hAnsi', 'cs', 'eastAsia'): f.set(qn('w:'+a), 'Times New Roman')
        z = s.d.settings.element.find(qn('w:zoom')); z is not None and z.set(qn('w:percent'), '100')
        s.d.styles['Normal'].paragraph_format.space_after = Pt(0)
        p = sec.footer.paragraphs[0]; s.fmt(p, 0, 0, jc='center'); s.field(p, 'PAGE', '1')
    # -- low level
    def fmt(s, p, before=0, after=0, line=None, jc='left', first=0, left=0, hang=0, keep=False, brk=False):
        pp = p._p.get_or_add_pPr()
        for t in ('keepNext', 'pageBreakBefore', 'spacing', 'ind', 'jc'):
            e = pp.find(qn('w:'+t))
            if e is not None: pp.remove(e)
        x = ''
        if keep: x += '<w:keepNext/>'
        if brk: x += '<w:pageBreakBefore/>'
        x += f'<w:spacing w:before="{before}" w:after="{after}"'+(f' w:line="{line}" w:lineRule="auto"' if line else '')+'/>'
        x += f'<w:ind w:left="{left}" '+(f'w:hanging="{hang}"' if hang else f'w:firstLine="{first}"')+f'/><w:jc w:val="{jc}"/>'
        for e in parse_xml(f'<w:pPr {nsdecls("w")}>{x}</w:pPr>'): pp.append(e)
        return p
    def run(s, p, t, b=False, i=False, size=11, font=None, color=None):
        r = p.add_run(t); r.bold, r.italic = b, i; r.font.size = Pt(size)
        if font: r.font.name = font; r._r.rPr.rFonts.set(qn('w:cs'), font)
        if color: r.font.color.rgb = RGBColor.from_string(color)
        return r
    def link(s, p, text, url=None, anchor=None, **k):
        h = OE('w:hyperlink')
        if url: h.set(qn('r:id'), s.d.part.relate_to(url, 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink', is_external=True))
        else: h.set(qn('w:anchor'), anchor)
        r = s.run(p, text, color='0B3D91' if url else None, **k)
        if url: r.underline = True
        h.append(r._r); p._p.append(h); return h
    def field(s, p, code, cached, **k):
        for kind in ('begin', 'code', 'separate', 'text', 'end'):
            r = s.run(p, cached if kind == 'text' else '', **k)
            if kind == 'code': e = OE('w:instrText'); e.set(qn('xml:space'), 'preserve'); e.text = f' {code} '; r._r.append(e)
            elif kind != 'text': e = OE('w:fldChar'); e.set(qn('w:fldCharType'), kind); r._r.append(e)
    def rich(s, p, t, size=11, b=False, i=False):
        """**bold**, `code`, [text](url), {F:key} and {T:key}."""
        t = re.sub(r'\{([FT]):(\w+)\}', lambda m: str(s.refs.get(m[1]+m[2], '?')), t)
        for part in re.split(r'(\*\*.+?\*\*|`[^`]+`|\[[^\]]+\]\(https?://[^)]+\))', t):
            if not part: continue
            m = re.fullmatch(r'\[([^\]]+)\]\((.+)\)', part)
            if m: s.link(p, m[1], m[2], size=size)
            elif part.startswith('**'): s.run(p, part[2:-2], True, i, size)
            elif part.startswith('`'): s.run(p, part[1:-1], b, i, size-1.5, 'Courier New')
            else: s.run(p, part, b, i, size)
    def mark(s, p, name):
        s.n += 1
        for t in ('Start', 'End'):
            e = OE('w:bookmark'+t); e.set(qn('w:id'), str(s.n))
            if t == 'Start': e.set(qn('w:name'), name); (p._p.pPr.addnext(e) if p._p.pPr is not None else p._p.insert(0, e))
            else: p._p.append(e)
    # -- blocks
    def h1(s, t, toc=True):
        p = s.fmt(s.d.add_paragraph(style='Heading 1'), 0, 140, 288, 'center', keep=True, brk=True); s.run(p, t, True)
        if toc: k = f'h{len(s.toc)}'; s.mark(p, k); s.toc.append((0, t, k))
    def h2(s, t, toc=True):
        p = s.fmt(s.d.add_paragraph(style='Heading 2'), 160, 70, 288, 'left', keep=True); s.run(p, t, True)
        if toc: k = f'h{len(s.toc)}'; s.mark(p, k); s.toc.append((1, t, k))
    def h3(s, t): p = s.fmt(s.d.add_paragraph(style='Heading 3'), 120, 50, 288, 'left', keep=True); s.run(p, t, True, True)
    def p(s, t, first=454, after=110, keep=False): s.rich(s.fmt(s.d.add_paragraph(), 0, after, 293, 'both', first, keep=keep), t)
    def bl(s, items):
        for t in items: s.rich(s.fmt(s.d.add_paragraph(), 0, 70, 288, 'both', left=454, hang=227), '-\u00a0\u00a0'+t)
    def src(s, t, before=40, after=120): s.rich(s.fmt(s.d.add_paragraph(), before, after, jc='right'), 'Source: '+t, i=True)
    def _tbl(s, widths, borders=True):
        t = s.d.add_table(0, len(widths)); t.autofit = False; pr = t._tbl.tblPr
        for tag in ('tblStyle', 'tblW', 'tblLayout', 'jc', 'tblBorders'):
            e = pr.find(qn('w:'+tag))
            if e is not None: pr.remove(e)
        v = 'single' if borders else 'none'; b = ''.join(f'<w:{k} w:val="{v}" w:sz="4" w:space="0" w:color="000000"/>' for k in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'))
        for i, e in enumerate(parse_xml(f'<w:tblPr {nsdecls("w")}><w:tblW w:w="{sum(widths)}" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>{b}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr>')): pr.insert(i, e)
        for g, w in zip(t._tbl.tblGrid, widths): g.set(qn('w:w'), str(w))
        return t
    def _row(s, t, cells, widths, head=False, size=11, jc=None, b=False, split=False, tb=55, lr=85):
        r = t.add_row(); pr = r._tr.get_or_add_trPr()
        if not split: pr.append(OE('w:cantSplit'))
        if head: pr.append(OE('w:tblHeader'))
        for i, (c, txt) in enumerate(zip(r.cells, cells)):
            c.width = Emu(widths[i]*635); tp = c._tc.get_or_add_tcPr()
            for e in parse_xml(f'<w:tcPr {nsdecls("w")}><w:tcMar><w:top w:w="{tb}" w:type="dxa"/><w:left w:w="{lr}" w:type="dxa"/><w:bottom w:w="{tb}" w:type="dxa"/><w:right w:w="{lr}" w:type="dxa"/></w:tcMar><w:vAlign w:val="center"/></w:tcPr>'): tp.append(e)
            for j, line in enumerate(str(txt).split('\n')):
                p = c.paragraphs[0] if j == 0 else c.add_paragraph(); a = 'center' if head else (jc[i] if jc else 'left')
                s.fmt(p, 0, 0, None if head else 269, a, keep=head); s.rich(p, line, size, b=head or b)
        return r
    def table(s, key, cap, head, rows, widths, source, jc=None, bold_last=False):
        assert sum(widths) == W, (key, sum(widths)); n = len(s.tabs)+1; assert s.prev.get('T'+key, n) == n; s.refs['T'+key] = n
        t = f'Table {n}. {cap}'; p = s.fmt(s.d.add_paragraph(style='Caption'), 120, 60, 276, 'center', keep=True); s.run(p, t, True); s.mark(p, f't{n}'); s.tabs.append((t, f't{n}'))
        tb = s._tbl(widths); jc = [dict(c='center', l='left', r='right')[x] for x in jc] if jc else None
        s._row(tb, head, widths, True, tb=60)
        for i, r in enumerate(rows): assert len(r) == len(widths), (key, r); s._row(tb, r, widths, jc=jc, b=bold_last and i == len(rows)-1)
        s.src(source)
    def fig(s, key, file, cap, source, alt, maxh=20.3, width=16.0):
        n = len(s.figs)+1; assert s.prev.get('F'+key, n) == n; s.refs['F'+key] = n; w, h = Image.open(file).size
        cw = min(width, maxh*w/h); p = s.fmt(s.d.add_paragraph(), 100, 40, jc='center', keep=True); r = p.add_run(); pic = r.add_picture(str(file), width=Cm(cw))
        pic._inline.docPr.set('descr', alt); pic._inline.docPr.set('title', cap); t = f'Figure {n}. {cap}'
        p = s.fmt(s.d.add_paragraph(style='Caption'), 30, 40, 276, 'center', keep=True); s.run(p, t, True, True); s.mark(p, f'f{n}'); s.figs.append((t, f'f{n}'))
        s.src(source, 0, 100)
    def code(s, title, text, why):
        p = s.fmt(s.d.add_paragraph(), 120, 50, 288, keep=True); s.run(p, title, True, True); t = s._tbl([W]); r = t.add_row(); r._tr.get_or_add_trPr().append(OE('w:cantSplit')); c = r.cells[0]; c.width = Emu(W*635)
        for i, l in enumerate(text.strip('\n').split('\n')):
            p = c.paragraphs[0] if i == 0 else c.add_paragraph(); s.fmt(p, 40 if i == 0 else 0, 0, 245, keep=True); assert len(l) <= 86, l; s.run(p, l, size=8.5, font='Courier New')
        p = s.fmt(s.d.add_paragraph(), 50, 110, 293, 'both'); s.run(p, 'Explanation: ', True); s.rich(p, why[0].upper()+why[1:])
    def line_toc(s, lvl, t, k, b=None):
        p = s.fmt(s.d.add_paragraph(), 4, 4, 242, left=454*lvl); b = lvl == 0 if b is None else b
        pp = p._p.pPr; tabs = parse_xml(f'<w:tabs {nsdecls("w")}><w:tab w:val="right" w:leader="dot" w:pos="{W}"/></w:tabs>'); pp.insert(0, tabs)
        h = s.link(p, t, anchor=k, b=b); q = s.d.add_paragraph(); s.run(q, '\t', b); s.field(q, f'PAGEREF {k} \\h', str(s.pages.get(k, '')), b=b)
        for r in list(q._p.findall(qn('w:r'))): h.append(r)
        q._p.getparent().remove(q._p)
