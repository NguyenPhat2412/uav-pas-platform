"""python3 build.py  ->  ../CSE3077 - Group Report - UAV PAS.docx (+ .pdf). Needs LibreOffice (SOFFICE) for page numbers and the PDF."""
import os, pathlib, subprocess, re, unicodedata
import pypdfium2 as pdfium
from docx.shared import Pt, Cm
from docxlib import Doc, W
from content1 import part1
from content2 import part2
D = pathlib.Path(__file__).parent; OUT = D.parent/'CSE3077 - Group Report - UAV PAS.docx'; FIG = D.parent/'figures'

def cover(d):
    p = d.fmt(d.d.paragraphs[0] if d.d.paragraphs else d.d.add_paragraph(), 480, 0, jc='center'); r = p.add_run(); pic = r.add_picture(str(D.parent/'../../../business/assets/vju-logo.png'), width=Cm(4)); pic._inline.docPr.set('descr', 'Vietnam Japan University logo')
    d.run(d.fmt(d.d.add_paragraph(), 560, 160, 276, 'center'), 'Group Report', True, size=48)
    d.run(d.fmt(d.d.add_paragraph(), 0, 560, 276, 'center'), 'CSE3077 – Software Quality Assurance', i=True, size=20)
    d.run(d.fmt(d.d.add_paragraph(), 0, 800, 276, 'center'), 'UAV PAS — Drone Flight Service Platform', True, size=16)
    ws = [2268, 397, 5273]; t = d._tbl(ws, False)
    for a, b in [('Group Name', 'UAV PAS Team — BCSE2023'), ('Member 1', 'Nguyễn Xuân Phát – 23110209'), ('Member 2', 'Đoàn Kinh Quốc – 23110215'), ('Member 3', 'Lương Gia Khánh – 23110180'), ('Instructor', 'Dr. Pham Duc Tho')]: d._row(t, [f'**{a}**', '**:**', b], ws, size=16, lr=30, tb=65, jc=['left', 'center', 'left'])
    d.run(d.fmt(d.d.add_paragraph(), 1100, 0, jc='center'), 'Hanoi, December 2026', size=13)

def make(pages, prev):
    d = Doc(pages); d.refs = dict(prev.refs) if prev else {}; cover(d)
    if prev:
        for title, items, b in (('TABLE OF CONTENTS', [(0, 'TABLE OF FIGURES', 'lof'), (0, 'LIST OF TABLES', 'lot')]+prev.toc, None), ('TABLE OF FIGURES', [(0, *x) for x in prev.figs], False), ('LIST OF TABLES', [(0, *x) for x in prev.tabs], False)):
            p = d.fmt(d.d.add_paragraph(), 0, 140, 288, 'center', keep=True, brk=True); d.run(p, title, True)
            if b is False: d.mark(p, 'lof' if 'FIG' in title else 'lot')
            for x in items: d.line_toc(*x, b)
    part1(d, FIG); part2(d, FIG)
    c = d.d.core_properties; c.title = 'CSE3077 Group Report — UAV PAS'; c.author = 'UAV PAS Team'; c.subject = 'Software Quality Assurance'; c.comments = ''
    d.d.save(OUT); return d

def pdf():
    subprocess.run([os.environ.get('SOFFICE', 'soffice'), '--headless', '--convert-to', 'pdf', '--outdir', str(OUT.parent), str(OUT)], check=True, capture_output=True); return OUT.with_suffix('.pdf')
norm = lambda s: re.sub(r'\s+', '', unicodedata.normalize('NFKC', s))
def locate(d, f):
    doc = pdfium.PdfDocument(f); txt = [norm(p.get_textpage().get_text_range()) for p in doc]; res = {}; cur = 0
    front = max(i for i, t in enumerate(txt) if '.....' in t); miss = []
    for t, k in [('TABLE OF FIGURES', 'lof'), ('LIST OF TABLES', 'lot')]: res[k] = next(i for i, x in enumerate(txt) if re.search(norm(t)+r'(?!\.)', x))+1
    for group in ([(t, k) for _, t, k in d.toc], d.figs, d.tabs):
        cur = front+1
        for t, k in group:
            n = next((i for i in range(cur, len(txt)) if norm(t) in txt[i]), None)
            if n is None: miss.append(t); continue
            res[k] = n+1; cur = n
    assert not miss, miss; return res, len(txt)
if __name__ == '__main__':
    a = make({}, None); a = make({}, a); pages, n = locate(a, pdf())
    for _ in range(3):
        a = make(pages, a); new, n = locate(a, pdf())
        if new == pages: break
        pages = new
    assert '?' not in ''.join(p.text for p in a.d.paragraphs if '{' in p.text) and not any('{F:' in p.text or '{T:' in p.text for p in a.d.paragraphs)
    print(n, 'pages,', len(a.figs), 'figures,', len(a.tabs), 'tables; page numbers stable:', new == pages)
