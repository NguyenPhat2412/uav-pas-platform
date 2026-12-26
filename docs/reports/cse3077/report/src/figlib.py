"""Tiny SVG helpers for the report figures (black and white, same look as the course sample)."""
from html import escape as esc
FONT = "Helvetica Neue, Arial, sans-serif"; MONO = "Menlo, monospace"

class Svg:
    def __init__(s, w, h, title, sub=''):
        s.w, s.h, s.o = w, h, []
        s.text(w/2, 34, title, 21, bold=True)
        if sub: s.text(w/2, 60, sub, 15, italic=True, color='#444')
    def add(s, x): s.o.append(x)
    def text(s, x, y, t, size=15, anchor='middle', bold=False, italic=False, color='#000', mono=False, bg=False):
        if bg:
            w = len(t)*size*0.53+8; x0 = x-w/2 if anchor == 'middle' else x-4
            s.add(f'<rect x="{x0}" y="{y-size}" width="{w}" height="{size+5}" fill="#fff"/>')
        s.add(f'<text x="{x}" y="{y}" font-size="{size}" text-anchor="{anchor}" fill="{color}" font-family="{MONO if mono else FONT}"'
              f'{" font-weight=\"700\"" if bold else ""}{" font-style=\"italic\"" if italic else ""}>{esc(t)}</text>')
    def rect(s, x, y, w, h, fill='#fff', sw=1.8, rx=0, dash='', stroke='#000'):
        s.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {f"stroke-dasharray=\"{dash}\"" if dash else ""}/>')
    def path(s, pts, dash='', arrow=True, sw=1.6, start=False, color='#000', hollow=False):
        d = 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts)
        s.add(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{sw}" {f"stroke-dasharray=\"{dash}\"" if dash else ""}'
              f'{" marker-end=\"url(#%s)\"" % ("h" if hollow else "a") if arrow else ""}{" marker-start=\"url(#b)\"" if start else ""}/>')
    def lines(s, x, y, ls, size=15, lh=None, **k):
        lh = lh or size*1.28; y0 = y-(len(ls)-1)*lh/2+size*0.35
        for i, t in enumerate(ls):
            b = t.startswith('*'); s.text(x, y0+i*lh, t.lstrip('*'), size, bold=b or k.get('bold', False), **{a: v for a, v in k.items() if a != 'bold'})
    def out(s):
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{s.w}" height="{s.h}" viewBox="0 0 {s.w} {s.h}"><defs>'
                '<marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L10,5 L0,10 z"/></marker>'
                '<marker id="h" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="11" markerHeight="11" orient="auto"><path d="M1,1 L11,6 L1,11 z" fill="#fff" stroke="#000"/></marker>'
                '<marker id="b" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6"><circle cx="5" cy="5" r="4"/></marker></defs>'
                f'<rect width="{s.w}" height="{s.h}" fill="#fff"/>' + ''.join(s.o) + '</svg>')

def sequence(title, sub, parts, msgs, w=1180):
    """msgs: (from, to, text[, dashed]) or ('alt', text) / ('end',) frames."""
    n = len(parts); gap = w/n; xs = [gap*(i+.5) for i in range(n)]; y0 = 84; bh = 62; step = 50
    H = y0+bh+30+sum(34 if m[0] in ('alt', 'else', 'end') else step for m in msgs)+30+44
    s = Svg(w, H, title, sub); end = H-52
    for x in xs: s.path([(x, y0+bh), (x, end)], dash='6 5', arrow=False, sw=1.2, color='#555')
    y = y0+bh+34; frames = []; k = 0
    for m in msgs:
        if m[0] == 'alt': frames.append([y-12, m[1], []]); y += 34; continue
        if m[0] == 'else': frames[-1][2].append((y-14, m[1])); y += 34; continue
        if m[0] == 'end':
            f = frames.pop(); s.rect(14, f[0], w-28, y-12-f[0], fill='none', sw=1.2, stroke='#666'); s.rect(14, f[0], 44, 22, fill='#e6e7ea', sw=1.2, stroke='#666')
            s.text(36, f[0]+16, 'alt', 13, bold=True); s.text(66, f[0]+16, '['+f[1]+']', 13.5, anchor='start', italic=True, bg=True)
            for yy, t in f[2]: s.path([(14, yy), (w-14, yy)], dash='7 5', arrow=False, sw=1.1, color='#666'); s.text(66, yy+17, '['+t+']', 13.5, anchor='start', italic=True, bg=True)
            y += 34-20; continue
        a, b, t = m[0], m[1], m[2]; dash = '7 5' if len(m) > 3 and m[3] else ''; k += 1; t = f'{k}. {t}'
        if a == b:
            s.text(xs[a]+ (14 if a < n-1 else -14), y-5, t, 14, anchor='start' if a < n-1 else 'end', bg=False)
            d = 26 if a < n-1 else -26; s.path([(xs[a], y+2), (xs[a]+d, y+2), (xs[a]+d, y+16), (xs[a]+(4 if d > 0 else -4), y+16)])
        else:
            tw = len(t)*7.1; mid = (xs[a]+xs[b])/2; mid = min(max(mid, tw/2+18), w-tw/2-18)
            s.text(mid, y-6, t, 14, bg=True); s.path([(xs[a], y+4), (xs[b]+(-2 if xs[b] > xs[a] else 2), y+4)], dash=dash)
        y += step
    for i, p in enumerate(parts):
        s.rect(xs[i]-gap/2+8, y0, gap-16, bh, fill='#f1f2f4', rx=7); s.lines(xs[i], y0+bh/2, p, 15, bold=True)
        s.rect(xs[i]-gap/2+8, end, gap-16, 38, rx=6); s.text(xs[i], end+25, ' '.join(p), 14)
    return s.out()

def flow(title, sub, w, h, nodes, edges, extra=None):
    """nodes: id -> (cx, cy, w, h, kind, [lines]); edges: (a, sideA, b, sideB, label[, via points])."""
    s = Svg(w, h, title, sub)
    if extra: extra(s)
    def port(i, side):
        x, y, a, b = nodes[i][:4]
        return {'l': (x-a/2, y), 'r': (x+a/2, y), 't': (x, y-b/2), 'b': (x, y+b/2)}[side]
    labels = []
    for e in edges:
        p, q = port(e[0], e[1]), port(e[2], e[3]); via = e[5] if len(e) > 5 else None
        if via is None:
            if abs(p[0]-q[0]) < 1 or abs(p[1]-q[1]) < 1: via = []
            elif e[1] in 'lr' and e[3] in 'lr': m = (p[0]+q[0])/2; via = [(m, p[1]), (m, q[1])]
            elif e[1] in 'tb' and e[3] in 'tb': m = (p[1]+q[1])/2; via = [(p[0], m), (q[0], m)]
            elif e[1] in 'lr': via = [(q[0], p[1])]
            else: via = [(p[0], q[1])]
        pts = [p]+via+[q]; s.path(pts, dash='6 4' if len(e) > 6 else '')
        if e[4]:
            a, b = pts[0], pts[1]
            if abs(a[1]-b[1]) < 1: labels.append(((a[0]+b[0])/2, a[1]-7, e[4], 'middle'))
            else: labels.append((a[0]+8, a[1]+(18 if b[1] > a[1] else -10), e[4], 'start'))
    for i, (x, y, a, b, kind, ls) in nodes.items():
        if kind == 'd': s.add(f'<polygon points="{x},{y-b/2} {x+a/2},{y} {x},{y+b/2} {x-a/2},{y}" fill="#fff" stroke="#000" stroke-width="1.8"/>')
        elif kind == 'end': s.rect(x-a/2, y-b/2, a, b, fill='#222', rx=b/2)
        elif kind == 's': s.rect(x-a/2, y-b/2, a, b, fill='#fff', rx=b/2, sw=2.4)
        else: s.rect(x-a/2, y-b/2, a, b, fill={'g': '#e6e7ea', 'p': '#fff', 'x': '#f7e4e4'}.get(kind, '#fff'), rx=6)
        s.lines(x, y, ls, 14.5 if kind == 'd' else 15, color='#fff' if kind == 'end' else '#000')
    for x, y, t, an in labels: s.text(x, y, t, 14, anchor=an, bold=True, bg=True)
    return s.out()

def erd(title, sub, cols, schema, fks, uks, w=1180, rh=22, skip=()):
    """cols: list of columns, each a list of (table, [columns]) ; edges come from the real foreign keys."""
    n = len(cols); gut = 74; side = 34; bw = (w-2*side-gut*(n-1))/n; pos = {}; H = 0
    for ci, col in enumerate(cols):
        y = 84
        for t, cs in col:
            h = 32+rh*len(cs)+8; pos[t] = (side+ci*(bw+gut), y, h, ci, cs); y += h+30
        H = max(H, y)
    s = Svg(w, H+4, title, sub); lanes = {}; inn = {}
    for t, (x, y, h, ci, cs) in pos.items():
        for c in cs:
            p = fks.get((t, c))
            if not p or p not in pos or (t, c) in skip: continue
            px, py, ph, pc, _ = pos[p]
            if abs(pc-ci) > 1: continue
            ry = y+32+rh*cs.index(c)+rh/2+3
            if p == t: continue
            g = min(ci, pc) if pc != ci else (ci if ci < n-1 else ci-1)
            k = lanes[g] = lanes.get(g, 0)+1; q = inn[(p, g)] = inn.get((p, g), 0)+1
            lx = side+g*(bw+gut)+bw+8+((k*9) % (gut-18)); yy = py+10+min(q*7, ph-14)
            cx = x+bw if g == ci else x; ex = px+bw if g == pc else px
            s.path([(cx, ry), (lx, ry), (lx, yy), (ex, yy)], sw=1.3, start=True)
    for t, (x, y, h, ci, cs) in pos.items():
        s.rect(x, y, bw, h, sw=2); s.rect(x, y, bw, 30, fill='#e6e7ea', sw=2); s.text(x+bw/2, y+21, t, 15.5, bold=True)
        for i, c in enumerate(cs):
            yy = y+32+rh*i+rh*.72; key = 'PK' if c == 'id' else 'FK' if (t, c) in fks else 'UK' if c in uks.get(t, ()) else ''
            if t in ('customer_billing_profiles', 'auth_session_revocations') and c == 'user_id': key = 'PK'
            s.text(x+8, yy, key, 12, anchor='start', bold=True)
            s.text(x+34, yy, c, 13.5, anchor='start'); s.text(x+bw-8, yy, schema[t][c], 11, anchor='end', mono=True, color='#444')
    return s.out()
