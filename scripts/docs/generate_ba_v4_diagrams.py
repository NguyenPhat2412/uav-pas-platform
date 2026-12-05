#!/usr/bin/env python3
"""Generate 25 crisp black-and-white 300-DPI Vietnamese BA diagrams for UAV PAS v4.0."""
import os
import html
import subprocess
import tempfile
from PIL import Image

OUT_DIR = "/Volumes/D/Codex/projects/uav-pas-platform/docs/business/figures_v4"
os.makedirs(OUT_DIR, exist_ok=True)

FONT = "Times New Roman, serif"


def esc(text: str) -> str:
    return html.escape(str(text))


def svg_wrap(w: int, h: int, title: str, body: str) -> str:
    return f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">
  <defs>
    <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#000000"/>
    </marker>
    <marker id="arrOpen" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">
      <path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="#000000" stroke-width="1.4"/>
    </marker>
  </defs>
  <rect x="0" y="0" width="{w}" height="{h}" fill="#FFFFFF"/>
  <rect x="4" y="4" width="{w-8}" height="{h-8}" fill="none" stroke="#000000" stroke-width="1.2"/>
  <rect x="4" y="4" width="{w-8}" height="38" fill="#F2F2F2" stroke="#000000" stroke-width="1.2"/>
  <text x="{w/2}" y="28" text-anchor="middle" font-family="{FONT}" font-size="16" font-weight="bold" fill="#000000">{esc(title)}</text>
  {body}
</svg>'''


def box(x, y, w, h, lines, fill="#FFFFFF", bold_first=True, rx=4, fs=12.5, dashed=False, sw=1.3):
    dash = ' stroke-dasharray="5,3"' if dashed else ''
    out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="#000000" stroke-width="{sw}"{dash}/>']
    n = len(lines)
    lh = fs * 1.32
    y0 = y + (h - n * lh) / 2 + fs * 0.85
    for i, ln in enumerate(lines):
        fw = "bold" if (bold_first and i == 0) else "normal"
        fsize = fs if i == 0 else max(10.5, fs - 1.0)
        out.append(f'<text x="{x + w/2}" y="{y0 + i*lh:.1f}" text-anchor="middle" font-family="{FONT}" font-size="{fsize}" font-weight="{fw}" fill="#000000">{esc(ln)}</text>')
    return "\n".join(out)


def arrow(x1, y1, x2, y2, label="", lx=None, ly=None, dashed=False, fs=11):
    dash = ' stroke-dasharray="5,3"' if dashed else ''
    out = [f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#000000" stroke-width="1.3"{dash} marker-end="url(#arr)"/>']
    if label:
        tx = lx if lx is not None else (x1 + x2) / 2
        ty = ly if ly is not None else (y1 + y2) / 2 - 5
        bw = max(44, len(label) * fs * 0.54 + 8)
        out.append(f'<rect x="{tx - bw/2:.1f}" y="{ty - fs + 1:.1f}" width="{bw:.1f}" height="{fs + 4:.1f}" fill="#FFFFFF" stroke="none"/>')
        out.append(f'<text x="{tx:.1f}" y="{ty:.1f}" text-anchor="middle" font-family="{FONT}" font-size="{fs}" fill="#000000">{esc(label)}</text>')
    return "\n".join(out)


def poly_arrow(pts, label="", lx=None, ly=None, dashed=False, fs=11):
    dash = ' stroke-dasharray="5,3"' if dashed else ''
    pstr = " ".join(f"{x},{y}" for x, y in pts)
    out = [f'<polyline points="{pstr}" fill="none" stroke="#000000" stroke-width="1.3"{dash} marker-end="url(#arr)"/>']
    if label and lx is not None and ly is not None:
        bw = max(40, len(label) * fs * 0.52 + 8)
        out.append(f'<rect x="{lx - bw/2:.1f}" y="{ly - fs + 1:.1f}" width="{bw:.1f}" height="{fs + 4:.1f}" fill="#FFFFFF"/>')
        out.append(f'<text x="{lx:.1f}" y="{ly:.1f}" text-anchor="middle" font-family="{FONT}" font-size="{fs}" fill="#000000">{esc(label)}</text>')
    return "\n".join(out)


def actor(cx, cy, name_lines):
    out = [
        f'<circle cx="{cx}" cy="{cy}" r="11" fill="#FFFFFF" stroke="#000000" stroke-width="1.4"/>',
        f'<line x1="{cx}" y1="{cy+11}" x2="{cx}" y2="{cy+36}" stroke="#000000" stroke-width="1.4"/>',
        f'<line x1="{cx-15}" y1="{cy+20}" x2="{cx+15}" y2="{cy+20}" stroke="#000000" stroke-width="1.4"/>',
        f'<line x1="{cx}" y1="{cy+36}" x2="{cx-12}" y2="{cy+54}" stroke="#000000" stroke-width="1.4"/>',
        f'<line x1="{cx}" y1="{cy+36}" x2="{cx+12}" y2="{cy+54}" stroke="#000000" stroke-width="1.4"/>',
    ]
    for i, ln in enumerate(name_lines):
        out.append(f'<text x="{cx}" y="{cy+69+i*14}" text-anchor="middle" font-family="{FONT}" font-size="11.5" font-weight="bold" fill="#000000">{esc(ln)}</text>')
    return "\n".join(out)


def oval(cx, cy, rx, ry, lines, fs=11.5):
    out = [f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#FFFFFF" stroke="#000000" stroke-width="1.2"/>']
    n = len(lines)
    lh = fs * 1.25
    y0 = cy - (n * lh) / 2 + fs * 0.85
    for i, ln in enumerate(lines):
        out.append(f'<text x="{cx}" y="{y0 + i*lh:.1f}" text-anchor="middle" font-family="{FONT}" font-size="{fs}" fill="#000000">{esc(ln)}</text>')
    return "\n".join(out)


def diamond(cx, cy, rx, ry, lines, fs=11):
    pts = f"{cx},{cy-ry} {cx+rx},{cy} {cx},{cy+ry} {cx-rx},{cy}"
    out = [f'<polygon points="{pts}" fill="#F2F2F2" stroke="#000000" stroke-width="1.3"/>']
    n = len(lines)
    lh = fs * 1.22
    y0 = cy - (n * lh) / 2 + fs * 0.82
    for i, ln in enumerate(lines):
        out.append(f'<text x="{cx}" y="{y0 + i*lh:.1f}" text-anchor="middle" font-family="{FONT}" font-size="{fs}" font-weight="bold" fill="#000000">{esc(ln)}</text>')
    return "\n".join(out)


def erd_table(x, y, w, name, fields):
    row_h = 17
    hdr_h = 24
    h = hdr_h + len(fields) * row_h + 6
    out = [
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#FFFFFF" stroke="#000000" stroke-width="1.3"/>',
        f'<rect x="{x}" y="{y}" width="{w}" height="{hdr_h}" fill="#E6E6E6" stroke="#000000" stroke-width="1.3"/>',
        f'<text x="{x+w/2}" y="{y+16}" text-anchor="middle" font-family="{FONT}" font-size="11.5" font-weight="bold" fill="#000000">{esc(name)}</text>',
    ]
    for i, fld in enumerate(fields):
        fw = "bold" if fld.startswith("PK ") else "normal"
        out.append(f'<text x="{x+7}" y="{y+hdr_h+14+i*row_h}" font-family="{FONT}" font-size="10.5" font-weight="{fw}" fill="#000000">{esc(fld)}</text>')
    return "\n".join(out), h


CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


def render(filename: str, svg_str: str):
    svg_name = filename.replace(".png", ".svg")
    svg_path = os.path.join(OUT_DIR, svg_name)
    out_png = os.path.join(OUT_DIR, filename)
    with open(svg_path, "w", encoding="utf-8") as f:
        f.write(svg_str)
    if os.path.exists(out_png) and os.path.getsize(out_png) > 5000:
        print("Cached:", filename)
        return
    import re, shutil
    mw = re.search(r'width="(\d+)"', svg_str)
    mh = re.search(r'height="(\d+)"', svg_str)
    w = int(mw.group(1)) if mw else 980
    h = int(mh.group(1)) if mh else 560
    html_wrap = f"<!DOCTYPE html><html><head><meta charset='utf-8'><style>html,body{{margin:0;padding:0;background:#fff;overflow:hidden;}}svg{{display:block;width:{w}px;height:{h}px;}}</style></head><body>{svg_str}</body></html>"
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as tf:
        tf.write(html_wrap)
        tmp_html = tf.name
    prof_dir = tempfile.mkdtemp(prefix="chr_ba_")
    try:
        subprocess.check_call([
            CHROME,
            "--headless=new",
            "--disable-gpu",
            "--no-first-run",
            "--no-default-browser-check",
            "--hide-scrollbars",
            f"--user-data-dir={prof_dir}",
            "--force-device-scale-factor=2",
            f"--window-size={w},{h}",
            f"--screenshot={out_png}",
            f"file://{tmp_html}",
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=20)
    finally:
        if os.path.exists(tmp_html):
            os.remove(tmp_html)
        shutil.rmtree(prof_dir, ignore_errors=True)
    print("Generated:", filename)


# ==============================================================================
# H01: System Context Diagram
# ==============================================================================
def gen_h01():
    w, h = 980, 560
    b = []
    # Left actors
    b.append(box(24, 66, 200, 74, ["Khách hàng (Customer)", "Đặt bay 1P, Sàn 3P, Học viện"], fill="#F8F8F8"))
    b.append(box(24, 158, 200, 74, ["Nhà cung cấp (Provider 3P)", "Đăng dịch vụ, Báo giá, Rút tiền"], fill="#F8F8F8"))
    b.append(box(24, 250, 200, 74, ["Điều phối & Phi công (Ops)", "Phân công, Bay 3D, SAR, Bảo trì"], fill="#F8F8F8"))
    b.append(box(24, 342, 200, 74, ["Quản trị viên (Admin)", "RBAC, Duyệt NCC/Phép, Tài chính"], fill="#F8F8F8"))
    b.append(box(24, 434, 200, 74, ["Thiết bị Edge / UAV (KV260)", "MAVLink Bridge, AI DPU, Spool"], fill="#F8F8F8"))

    # Center Platform
    b.append(f'<rect x="290" y="64" width="380" height="448" rx="8" fill="#FFFFFF" stroke="#000000" stroke-width="2"/>')
    b.append(f'<rect x="290" y="64" width="380" height="36" rx="6" fill="#E6E6E6" stroke="#000000" stroke-width="1.5"/>')
    b.append(f'<text x="480" y="87" text-anchor="middle" font-family="{FONT}" font-size="14" font-weight="bold">NỀN TẢNG UAV PAS PLATFORM</text>')

    b.append(box(310, 114, 165, 56, ["Cổng Khách hàng", "customer (:3100 · 41 trang)"], fs=11.5))
    b.append(box(485, 114, 165, 56, ["Cổng Vận hành", "operations (:3200 · 36 trang)"], fs=11.5))
    b.append(box(310, 182, 165, 56, ["Cổng Quản trị", "admin (:3300 · 63 trang)"], fs=11.5))
    b.append(box(485, 182, 165, 56, ["Ứng dụng Di động", "Mobile Expo (57 màn hình)"], fs=11.5))

    b.append(box(310, 256, 340, 108, [
        "Lõi Nghiệp vụ Trung tâm (Spring Boot 4.1 · Java 21)",
        "61 Controllers · ~462 API Endpoints · 16 Miền nghiệp vụ",
        "JWT + 2FA + 58 Quyền RBAC · WebSocket Realtime",
        "Đánh giá Thời tiết · Không phận · Escrow · Thông báo 9 nhóm"
    ], fill="#F2F2F2", fs=11.5))

    b.append(box(310, 382, 165, 54, ["PostgreSQL 16", "Flyway V1–V73 · 81 bảng"], fs=11.5))
    b.append(box(485, 382, 165, 54, ["Kho Đối tượng & Cache", "MinIO / R2 + Outbox"], fs=11.5))
    b.append(box(310, 448, 340, 48, ["Kênh Kiểm toán, SLA Intelligence & Báo cáo", "Audit Log · Webhook · Đa ngôn ngữ VI/EN/JA"], fs=11.5))

    # Right External Systems
    exts = [
        ("Thời tiết & Không gian", "Open-Meteo · OWM · NOAA Kp"),
        ("Thanh toán & Ngân hàng", "VietQR · SePay / IPN"),
        ("Kho Google Drive Pool", "Cụm nhiều tài khoản Drive"),
        ("Bản đồ & Vùng cấm bay", "GeoJSON · Tọa độ Không phận"),
        ("AI Router & Trợ lý AI", "LLM · YOLOv8s SAR Detection"),
        ("Thư điện tử & Đẩy thông báo", "SMTP OTP · Web/iOS/Android Push"),
    ]
    for i, (t1, t2) in enumerate(exts):
        yy = 66 + i * 74
        b.append(box(742, yy, 214, 62, [t1, t2], fill="#F8F8F8", dashed=True, fs=11.5))
        b.append(arrow(670, yy + 31, 742, yy + 31))

    # Arrows left to center
    for yy in [103, 195, 287, 379, 471]:
        b.append(arrow(224, yy, 290, yy))

    render("H01_context_system.png", svg_wrap(w, h, "H01. Sơ đồ Ngữ cảnh Hệ thống Nền tảng UAV PAS Platform", "\n".join(b)))


# ==============================================================================
# H02: 16 Business Domains & 4 Portals Map
# ==============================================================================
def gen_h02():
    w, h = 980, 560
    b = []
    domains = [
        ("M01. Danh tính & Bảo mật", "Đăng ký, JWT, 2FA, OAuth, DeviceKey"),
        ("M02. Phân quyền RBAC", "58 mã quyền, Mẫu vai trò, Cô lập DL"),
        ("M03. Đội bay, Trạm & Kho", "UAV 3D, Trạm căn cứ, Pin/Thiết bị"),
        ("M04. Nhiệm vụ bay 1P", "Đặt bay, Dự án, Điều phối, Bàn giao"),
        ("M05. Telemetry & Giả lập 3D", "Luồng bay trực tuyến, Replay quỹ đạo"),
        ("M06. Cứu hộ SAR & AI", "Nhiệm vụ SAR, YOLOv8s, Trợ lý AI"),
        ("M07. Không phận & Phép bay", "Vùng cấm/hạn chế, Duyệt phép bay"),
        ("M08. Thời tiết An toàn bay", "Open-Meteo/OWM, NOAA Kp, GO/NO_GO"),
        ("M09. Bảo trì & Sức khỏe SOH", "Lịch định kỳ, Phiếu sửa, Vật tư"),
        ("M10. Học viện E-Learning", "Khóa học, Bài giảng, Tiến độ an toàn"),
        ("M11. Sàn 3P & Báo giá RFQ", "Hồ sơ NCC, Tin đăng, Đấu giá, Đơn 3P"),
        ("M12. Thanh toán & Ví Ký quỹ", "VietQR, IPN, Escrow, Rút tiền, Hóa đơn"),
        ("M13. Lưu trữ & Drive Pool", "Media, R2/MinIO, Cụm Google Drive"),
        ("M14. Thông báo 9 nhóm", "Nổi, Đẩy thiết bị, Chính sách khóa an toàn"),
        ("M15. Chat 5 trạng thái & i18n", "Hỗ trợ đa kênh, Web công khai VI/EN/JA"),
        ("M16. SLA, Audit & Webhook", "Cảnh báo, Báo cáo, Nhật ký, Cấu hình"),
    ]
    cols, cw, ch = 4, 218, 92
    for idx, (t1, t2) in enumerate(domains):
        r, c = divmod(idx, cols)
        x = 24 + c * (cw + 16)
        y = 66 + r * (ch + 16)
        fill = "#F2F2F2" if r in (0, 2) else "#FFFFFF"
        b.append(box(x, y, cw, ch, [t1, t2], fill=fill, fs=12))

    b.append(box(24, 500, 932, 42, ["4 Cổng Giao tiếp Tách biệt: Customer (:3100 · 41 trang)  |  Operations (:3200 · 36 trang)  |  Admin (:3300 · 63 trang)  |  Mobile Expo (57 màn hình)"], fill="#E6E6E6", fs=12))
    render("H02_16_domains_map.png", svg_wrap(w, h, "H02. Bản đồ 16 Miền Nghiệp vụ & 4 Nền tảng Giao diện UAV PAS", "\n".join(b)))


# ==============================================================================
# H03: Team Organization, RACI & 8-Branch Monorepo
# ==============================================================================
def gen_h03():
    w, h = 980, 520
    b = []
    b.append(box(310, 62, 360, 58, ["ĐỘI NGŨ DỰ ÁN UAV PAS (VJU — BCSE2023)", "Nhánh tích hợp chuẩn: main (CI/CD + Quality Gates)"], fill="#E6E6E6", fs=13))

    members = [
        ("Nguyễn Xuân Phát (23110209)", "Nhóm trưởng · PO / Lead BA / Architect", "Nhánh: main, backend, database, ba", "61 Controllers · Flyway V1–V73 · Tài liệu BA"),
        ("Đoàn Kinh Quốc (23110215)", "BA phối hợp · Frontend Web Lead", "Nhánh: customer, operations, admin", "140 trang Web (41 Cust · 36 Ops · 63 Adm)"),
        ("Lương Gia Khánh (23110180)", "BA phối hợp · Mobile & SQA/QA Lead", "Nhánh: mobile, testcase", "57 màn hình Mobile · 565 TCs · 1.758+ Tests"),
    ]
    for i, m in enumerate(members):
        x = 28 + i * 316
        b.append(box(x, 162, 292, 118, list(m), fill="#F8F8F8", fs=12))
        b.append(arrow(490, 120, x + 146, 162))

    # 8 Branches bar
    branches = [
        ("backend", "Spring Boot 4.1"), ("database", "Flyway V1–V73"),
        ("customer", "Web :3100"), ("operations", "Web :3200"),
        ("admin", "Web :3300"), ("mobile", "Expo App"),
        ("ba", "Tài liệu BA"), ("testcase", "565 TCs / E2E")
    ]
    b.append(f'<rect x="28" y="318" width="924" height="178" fill="#FFFFFF" stroke="#000000" stroke-width="1.3" stroke-dasharray="6,3"/>')
    b.append(f'<text x="490" y="340" text-anchor="middle" font-family="{FONT}" font-size="13" font-weight="bold">KIẾN TRÚC 8 NHÁNH CÔ LẬP &amp; CỔNG KIỂM ĐỊNH CHẤT LƯỢNG (SQA GATE)</text>')
    for i, (bn, desc) in enumerate(branches):
        x = 42 + i * 113
        b.append(box(x, 358, 103, 56, [bn, desc], fill="#F2F2F2", fs=11))
    b.append(box(42, 430, 896, 50, [
        "Cơ chế đồng bộ một chiều: main  →  ./scripts/sync-branches.sh --push  →  8 nhánh chuyên biệt",
        "Bắt buộc PASS: Spotless · Maven Test · Typecheck · Lint · Architecture Check · Sync Shared · 0 lỗi 500 Postman"
    ], fill="#FFFFFF", fs=11.5))

    b.append(arrow(174, 280, 174, 318))
    b.append(arrow(490, 280, 490, 318))
    b.append(arrow(806, 280, 806, 318))

    render("H03_team_branches_raci.png", svg_wrap(w, h, "H03. Tổ chức Nhóm 3 Thành viên, Phân công Vai trò & Kiến trúc 8 Nhánh", "\n".join(b)))


# ==============================================================================
# Helper for Use Case Diagrams (H04 - H08)
# ==============================================================================
def gen_uc_diagram(filename, title, left_actors, right_actors, ucs):
    w, h = 980, 560
    b = []
    # System boundary
    bx, by, bw, bh = 215, 62, 550, 476
    b.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="{bh}" fill="#FFFFFF" stroke="#000000" stroke-width="1.6"/>')
    b.append(f'<text x="{bx + bw/2}" y="{by + 22}" text-anchor="middle" font-family="{FONT}" font-size="13" font-weight="bold">Phạm vi Hệ thống UAV PAS</text>')

    # Place UCs in 2 columns inside boundary
    uc_coords = []
    n = len(ucs)
    half = (n + 1) // 2
    for idx, uc in enumerate(ucs):
        col = 0 if idx < half else 1
        row = idx if idx < half else idx - half
        rows_in_col = half if col == 0 else (n - half)
        cx = bx + 142 if col == 0 else bx + 408
        step = (bh - 50) / max(1, rows_in_col)
        cy = by + 42 + step * row + step / 2
        rx, ry = 122, min(28, step * 0.40)
        b.append(oval(cx, cy, rx, ry, uc, fs=11))
        uc_coords.append((cx, cy, rx, ry))

    # Left actors
    for idx, (aname, targets) in enumerate(left_actors):
        ay = 110 + idx * (380 // max(1, len(left_actors)))
        b.append(actor(95, ay, aname))
        for ti in targets:
            ux, uy, rx, _ = uc_coords[ti]
            b.append(f'<line x1="125" y1="{ay+26}" x2="{ux-rx}" y2="{uy:.1f}" stroke="#000000" stroke-width="1.0"/>')

    # Right actors
    for idx, (aname, targets) in enumerate(right_actors):
        ay = 110 + idx * (380 // max(1, len(right_actors)))
        b.append(actor(885, ay, aname))
        for ti in targets:
            ux, uy, rx, _ = uc_coords[ti]
            b.append(f'<line x1="855" y1="{ay+26}" x2="{ux+rx}" y2="{uy:.1f}" stroke="#000000" stroke-width="1.0"/>')

    render(filename, svg_wrap(w, h, title, "\n".join(b)))


def gen_h04_to_h08():
    # H04 Overall
    gen_uc_diagram(
        "H04_usecase_overall.png",
        "H04. Sơ đồ Use Case Tổng thể Toàn nền tảng UAV PAS",
        [
            (["Khách hàng", "(Customer)"], [0, 1, 2, 3, 4, 5]),
            (["Nhà cung cấp", "(Provider 3P)"], [0, 2, 3, 5, 6]),
            (["Điều hành /", "Phi công"], [0, 7, 8, 9, 10]),
        ],
        [
            (["Quản trị viên", "(Admin)"], [0, 6, 11, 12, 13]),
            (["Hệ thống ngoài", "(Thời tiết/QR/Drive)"], [4, 7, 12]),
        ],
        [
            ["UC-01: Đăng nhập,", "2FA & Hồ sơ"],
            ["UC-02: Đặt lịch", "Nhiệm vụ bay 1P"],
            ["UC-03: Tìm dịch vụ", "Sàn 3P & Báo giá RFQ"],
            ["UC-04: Theo dõi &", "Nhận bàn giao Media"],
            ["UC-05: Thanh toán QR,", "Ví Ký quỹ & Hóa đơn"],
            ["UC-06: Học viện An toàn", "& Hỗ trợ Chat 5TT"],
            ["UC-07: Xác minh KYC", "& Quản lý Tin đăng 3P"],
            ["UC-08: Kiểm tra Thời tiết", "& Vùng cấm bay"],
            ["UC-09: Điều phối Đội bay,", "Trạm & Kho thiết bị"],
            ["UC-10: Thực thi bay,", "Telemetry & Giả lập 3D"],
            ["UC-11: Cứu hộ SAR AI", "& Bảo trì định kỳ"],
            ["UC-12: Quản trị RBAC", "& Duyệt Phép/NCC"],
            ["UC-13: Quản trị Drive Pool", "& 9 nhóm Thông báo"],
            ["UC-14: Giám sát SLA,", "AI Router & Audit Log"],
        ]
    )
    # H05 Customer
    gen_uc_diagram(
        "H05_usecase_customer.png",
        "H05. Sơ đồ Use Case Cổng Khách hàng & Website Công khai",
        [
            (["Khách truy cập", "(Guest)"], [0, 1, 9]),
            (["Khách hàng", "(Customer)"], [1, 2, 3, 4, 5, 6, 7, 8, 9]),
        ],
        [
            (["Cổng Thanh toán", "(VietQR / IPN)"], [6]),
            (["Dịch vụ Thời tiết", "& Không phận"], [2, 3]),
        ],
        [
            ["Xem giới thiệu, Bảng giá", "& Chính sách (VI/EN/JA)"],
            ["Đăng ký, Đăng nhập,", "OAuth, 2FA & Hồ sơ"],
            ["Kiểm tra Thời tiết đẹp", "& Tọa độ vùng cấm bay"],
            ["Tạo Nháp, Gửi duyệt", "& Quản lý Dự án bay 1P"],
            ["Tìm dịch vụ Sàn 3P", "& Gửi Báo giá (RFQ)"],
            ["Theo dõi tiến độ bay", "& Tải kết quả Geotagged"],
            ["Thanh toán VietQR,", "Hạn mức & Tải Hóa đơn"],
            ["Học trực tuyến An toàn", "bay & Lưu tiến độ"],
            ["Nhắn tin Hỗ trợ 5TT", "& Trợ lý AI hội thoại"],
            ["Nhận Thông báo 9 nhóm", "& Đánh giá dịch vụ"],
        ]
    )
    # H06 Provider
    gen_uc_diagram(
        "H06_usecase_provider.png",
        "H06. Sơ đồ Use Case Phân hệ Nhà cung cấp Dịch vụ bay (3P)",
        [
            (["Nhà cung cấp", "(Cá nhân / DN)"], [0, 1, 2, 3, 4, 5, 6, 7]),
            (["Phi công NCC", "(Provider Pilot)"], [2, 5]),
        ],
        [
            (["Quản trị viên", "(Thẩm định / Kế toán)"], [0, 3, 7]),
            (["Khách hàng", "(Người thuê 3P)"], [4, 5, 6]),
        ],
        [
            ["Nộp 8 loại hồ sơ pháp lý", "(KYC / Giấy phép / Bảo hiểm)"],
            ["Quản lý Đội bay UAV riêng", "& Danh sách Phi công"],
            ["Cập nhật lịch trống", "& Trạng thái sẵn sàng"],
            ["Tạo & Chỉnh sửa Tin đăng", "(Dịch vụ / Thuê ướt / Khô)"],
            ["Xem yêu cầu RFQ &", "Gửi báo giá cạnh tranh"],
            ["Tiếp nhận đơn hàng,", "Bay thực tế & Nộp kết quả"],
            ["Nhận đánh giá chất lượng", "& Xử lý khiếu nại đơn"],
            ["Xem Ví Ký quỹ (Escrow),", "Sao kê & Tạo lệnh Rút tiền"],
        ]
    )
    # H07 Operations
    gen_uc_diagram(
        "H07_usecase_operations.png",
        "H07. Sơ đồ Use Case Cổng Vận hành, Điều phối, Phi công & Kỹ thuật",
        [
            (["Điều phối viên", "(Dispatcher)"], [0, 1, 2, 3, 4, 8, 9]),
            (["Phi công", "(Operator / Pilot)"], [2, 5, 6, 7, 9]),
            (["Kỹ thuật viên", "(Maintenance)"], [1, 8]),
        ],
        [
            (["Edge Agent", "(KV260 / MAVLink)"], [5, 6]),
            (["Thời tiết &", "Không phận"], [2, 3]),
        ],
        [
            ["Xác nhận / Từ chối", "Yêu cầu Nhiệm vụ 1P"],
            ["Quản lý Trạm căn cứ,", "Đội UAV & Kho thiết bị"],
            ["Đánh giá An toàn Tiền phi", "(Thời tiết + Vùng cấm bay)"],
            ["Gán Trạm, UAV, Phi công", "& Giữ chỗ Pin/Cảm biến"],
            ["Chuyển sẵn sàng (READY)", "& Chặn cất cánh khi NO_GO"],
            ["Thực thi bay, Giám sát", "Telemetry & Replay 3D"],
            ["Điều phối Cứu hộ SAR", "& Nhận diện AI (YOLOv8s)"],
            ["Tải lên Media kết quả", "& Hoàn tất / Chứng nhận"],
            ["Lập lịch Bảo trì định kỳ,", "Phiếu sửa & Theo dõi SOH"],
            ["Nhận cảnh báo khẩn SAR", "& Tra cứu nhật ký ca bay"],
        ]
    )
    # H08 Admin
    gen_uc_diagram(
        "H08_usecase_admin.png",
        "H08. Sơ đồ Use Case Cổng Quản trị Hệ thống (Admin Portal)",
        [
            (["Quản trị Hệ thống", "(Super Admin)"], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
            (["Quản trị Tài chính", "& Duyệt đối tác"], [2, 4, 9]),
        ],
        [
            (["Google Drive Pool", "& Cloudflare R2"], [5]),
            (["Cơ quan / Đối tác", "Webhook & AI"], [3, 7, 8]),
        ],
        [
            ["Quản lý Người dùng,", "Khóa/Mở khóa & Phục hồi"],
            ["Cấu hình 58 Quyền RBAC", "& Mẫu Vai trò (Template)"],
            ["Thẩm định Hồ sơ NCC,", "Duyệt Tin đăng & Phép bay"],
            ["Vẽ Vùng cấm bay (Airspace)", "& Cấu hình Nguồn Thời tiết"],
            ["Quản lý Gói cước, Hạn mức,", "Đối soát QR & Duyệt Rút tiền"],
            ["Kết nối Cụm Drive Pool,", "Chuyển tệp & Dọn kho"],
            ["Cấu hình 9 nhóm Thông báo", "& Khóa cảnh báo an toàn"],
            ["Quản trị Chat Hỗ trợ 5TT,", "AI Router & Học viện"],
            ["Quản lý Webhook, Đa ngôn", "ngữ i18n & Cấu hình hệ thống"],
            ["Giám sát SLA Intelligence,", "Cảnh báo, Báo cáo & Audit"],
        ]
    )


# ==============================================================================
# Swimlane / Activity helper (H09 - H16)
# ==============================================================================
def gen_swimlane(filename, title, lanes, steps, links):
    """lanes: list of (lane_name, x, width); steps: dict id -> (lane_idx, y, h, lines, kind)"""
    w, h = 980, 560
    b = []
    top_y = 48
    # Draw lanes
    for name, lx, lw in lanes:
        b.append(f'<rect x="{lx}" y="{top_y}" width="{lw}" height="{h - top_y - 10}" fill="#FFFFFF" stroke="#000000" stroke-width="1.2"/>')
        b.append(f'<rect x="{lx}" y="{top_y}" width="{lw}" height="32" fill="#E6E6E6" stroke="#000000" stroke-width="1.2"/>')
        b.append(f'<text x="{lx + lw/2}" y="{top_y + 21}" text-anchor="middle" font-family="{FONT}" font-size="12.5" font-weight="bold">{esc(name)}</text>')

    coords = {}
    for sid, (li, sy, sh, lines, kind) in steps.items():
        _, lx, lw = lanes[li]
        sw = lw - 24
        sx = lx + 12
        if kind == "decision":
            cx, cy = sx + sw / 2, sy + sh / 2
            b.append(diamond(cx, cy, sw * 0.44, sh * 0.5, lines, fs=10.5))
            coords[sid] = (sx, sy, sw, sh, cx, cy)
        else:
            fill = "#F2F2F2" if kind == "highlight" else "#FFFFFF"
            b.append(box(sx, sy, sw, sh, lines, fill=fill, fs=11, rx=6 if kind == "term" else 3))
            coords[sid] = (sx, sy, sw, sh, sx + sw / 2, sy + sh / 2)

    for src, dst, lbl, mode in links:
        sx, sy, sw, sh, scx, scy = coords[src]
        dx, dy, dw, dh, dcx, dcy = coords[dst]
        if mode == "down":
            b.append(arrow(scx, sy + sh, dcx, dy, lbl, lx=scx + 34, ly=(sy + sh + dy) / 2))
        elif mode == "right":
            b.append(arrow(sx + sw, scy, dx, dcy, lbl, ly=scy - 6))
        elif mode == "left":
            b.append(arrow(sx, scy, dx + dw, dcy, lbl, ly=scy - 6))
        elif mode == "right_down":
            midx = dcx
            b.append(poly_arrow([(sx + sw, scy), (midx, scy), (midx, dy)], lbl, lx=(sx + sw + midx) / 2, ly=scy - 6))
        elif mode == "left_down":
            midx = dcx
            b.append(poly_arrow([(sx, scy), (midx, scy), (midx, dy)], lbl, lx=(sx + midx) / 2, ly=scy - 6))
        elif mode == "down_right":
            midy = (sy + sh + dy) / 2
            b.append(poly_arrow([(scx, sy + sh), (scx, midy), (dcx, midy), (dcx, dy)], lbl, lx=(scx + dcx) / 2, ly=midy - 5))
        elif mode == "down_left":
            midy = (sy + sh + dy) / 2
            b.append(poly_arrow([(scx, sy + sh), (scx, midy), (dcx, midy), (dcx, dy)], lbl, lx=(scx + dcx) / 2, ly=midy - 5))

    render(filename, svg_wrap(w, h, title, "\n".join(b)))


def gen_h09_to_h16():
    # H09: 1P Mission E2E
    gen_swimlane(
        "H09_flow_1p_mission.png",
        "H09. Luồng Nghiệp vụ End-to-End: Đặt lịch, Điều phối & Bàn giao Nhiệm vụ bay 1P",
        [("Khách hàng", 16, 232), ("Điều phối viên", 248, 240), ("Hệ thống (An toàn/Kho)", 488, 240), ("Phi công / Vận hành", 728, 236)],
        {
            "s1": (0, 96, 56, ["1. Chọn dịch vụ, vị trí,", "thời gian & tạo Nháp (DRAFT)"], "term"),
            "s2": (0, 182, 54, ["2. Gửi duyệt yêu cầu", "(PENDING_CONFIRMATION)"], "box"),
            "s3": (1, 182, 56, ["3. Rà soát phạm vi,", "năng lực & Xác nhận"], "box"),
            "s4": (2, 182, 60, ["4. Kiểm tra Vùng cấm bay", "& Thời tiết (GO/NO_GO)"], "decision"),
            "s5": (1, 286, 58, ["5. Gán Trạm, UAV, Phi công", "& Giữ chỗ thiết bị Kho"], "box"),
            "s6": (2, 286, 58, ["6. Chống trùng lịch ca bay,", "Khóa tồn kho → READY"], "highlight"),
            "s7": (3, 286, 58, ["7. Nhận lệnh bay, kiểm tra", "tiền phi & Bắt đầu bay"], "box"),
            "s8": (3, 386, 58, ["8. Ghi Telemetry, tải lên", "Media Geotagged → Hoàn tất"], "box"),
            "s9": (2, 466, 56, ["9. Sinh Chứng nhận nghiệm thu,", "hoàn trả kho & Ghi Audit Log"], "highlight"),
            "s10": (0, 466, 56, ["10. Tải kết quả (URL có hạn)", "& Đánh giá chất lượng"], "term"),
        },
        [
            ("s1", "s2", "", "down"),
            ("s2", "s3", "Gửi", "right"),
            ("s3", "s4", "Kiểm tra", "right"),
            ("s4", "s5", "Đạt / Lưu ý", "down_left"),
            ("s5", "s6", "Lưu", "right"),
            ("s6", "s7", "Thông báo", "right"),
            ("s7", "s8", "IN_PROGRESS", "down"),
            ("s8", "s9", "COMPLETED", "down_left"),
            ("s9", "s10", "Bàn giao", "left"),
        ]
    )

    # H10: 3P Marketplace + RFQ + Escrow
    gen_swimlane(
        "H10_flow_3p_marketplace.png",
        "H10. Luồng Nghiệp vụ Sàn Giao dịch Dịch vụ bay 3P, Báo giá RFQ & Ví Ký quỹ (Escrow)",
        [("Khách hàng", 16, 232), ("Sàn 3P & Ký quỹ", 248, 240), ("Nhà cung cấp (3P)", 488, 240), ("Admin / Kế toán", 728, 236)],
        {
            "s1": (0, 96, 54, ["1. Tìm tin đăng dịch vụ", "hoặc tạo yêu cầu RFQ"], "term"),
            "s2": (1, 96, 54, ["2. Mở phiên chào giá", "(OPEN_RFQ) & gửi NCC"], "box"),
            "s3": (2, 96, 54, ["3. Nộp báo giá cạnh tranh", "(MissionBid: PENDING)"], "box"),
            "s4": (0, 188, 54, ["4. Chọn báo giá / Đặt dịch vụ", "& Tạo Đơn hàng 3P"], "box"),
            "s5": (1, 188, 56, ["5. Tạo VietQR thanh toán", "& Giữ tiền Ký quỹ (HELD)"], "highlight"),
            "s6": (2, 286, 56, ["6. Xác nhận đơn (ACCEPTED),", "gán Phi công/UAV & Bay"], "box"),
            "s7": (2, 378, 54, ["7. Nộp sản phẩm bàn giao", "& Chứng từ hoàn thành"], "box"),
            "s8": (0, 378, 54, ["8. Nghiệm thu kết quả", "(hoặc mở Khiếu nại)"], "decision"),
            "s9": (1, 468, 56, ["9. Giải ngân ví NCC", "(RELEASED) trừ phí sàn"], "highlight"),
            "s10": (3, 468, 56, ["10. Duyệt lệnh Rút tiền", "(PAID) & Đối soát sổ cái"], "term"),
        },
        [
            ("s1", "s2", "", "right"),
            ("s2", "s3", "", "right"),
            ("s3", "s4", "Báo giá", "down_left"),
            ("s4", "s5", "Chấp nhận", "right"),
            ("s5", "s6", "Đã ký quỹ", "down_right"),
            ("s6", "s7", "", "down"),
            ("s7", "s8", "Bàn giao", "left"),
            ("s8", "s9", "Đạt", "down_right"),
            ("s9", "s10", "Yêu cầu rút", "right"),
        ]
    )

    # H11: Pre-flight Safety (Airspace + Weather)
    gen_swimlane(
        "H11_flow_preflight_safety.png",
        "H11. Quy trình Đánh giá An toàn Tiền phi: Kiểm tra Vùng cấm bay & Thời tiết (GO / CAUTION / NO_GO)",
        [("Người dùng / Điều phối", 16, 224), ("Module Không phận", 240, 240), ("Module Thời tiết", 480, 248), ("Cảnh báo & Điều hành", 728, 236)],
        {
            "s1": (0, 96, 54, ["1. Nhập tọa độ, bán kính,", "độ cao & khung giờ bay"], "term"),
            "s2": (1, 96, 62, ["2. Đối chiếu Polygon/Circle", "PROHIBITED / RESTRICTED"], "decision"),
            "s3": (1, 200, 56, ["3. Yêu cầu Giấy phép bay", "(FLIGHT_PERMIT: VERIFIED)"], "box"),
            "s4": (2, 200, 58, ["4. Lấy dự báo Open-Meteo", "/ OWM + Chỉ số bão từ Kp"], "box"),
            "s5": (2, 298, 60, ["5. Chấm điểm an toàn:", "Gió, Mưa, Tầm nhìn, Kp"], "decision"),
            "s6": (0, 396, 56, ["6A. GO / CAUTION: Gợi ý", "khung giờ đẹp & Cho phép"], "highlight"),
            "s7": (3, 298, 58, ["6B. NO_GO: Tự động chặn", "cất cánh & Tạo AdminAlert"], "highlight"),
            "s8": (3, 412, 56, ["7. Đẩy thông báo khẩn cấp", "(nhóm AIRSPACE khóa tắt)"], "term"),
        },
        [
            ("s1", "s2", "Tọa độ", "right"),
            ("s2", "s3", "Hạn chế", "down"),
            ("s3", "s4", "Hợp lệ", "right"),
            ("s4", "s5", "Dữ liệu", "down"),
            ("s5", "s6", "GO / CAUTION", "down_left"),
            ("s5", "s7", "NO_GO", "right"),
            ("s7", "s8", "Cảnh báo", "down"),
        ]
    )

    # H12: Provider Verification (KYC)
    gen_swimlane(
        "H12_flow_provider_kyc.png",
        "H12. Quy trình Đăng ký & Thẩm định Hồ sơ Pháp lý Nhà cung cấp (8 Loại Giấy tờ)",
        [("Nhà cung cấp (3P)", 16, 296), ("Hệ thống Lưu trữ & Kiểm tra", 312, 320), ("Quản trị viên Thẩm định", 632, 332)],
        {
            "s1": (0, 96, 56, ["1. Tạo Hồ sơ NCC (Cá nhân / DN)", "Trạng thái: DRAFT"], "term"),
            "s2": (0, 186, 68, ["2. Tải lên 8 nhóm giấy tờ bắt buộc:", "CCCD/ĐKKD, Chứng chỉ bay, Đăng ký UAV,", "Bảo hiểm, Phép bay, Thỏa thuận phí, Thuế"], "box"),
            "s3": (1, 186, 68, ["3. Kiểm tra định dạng, mã hóa,", "lưu MediaAsset & Chuyển", "PENDING_REVIEW"], "highlight"),
            "s4": (2, 186, 68, ["4. Rà soát từng chứng từ:", "APPROVED / REJECTED", "kèm lý do chi tiết"], "decision"),
            "s5": (0, 314, 58, ["5A. Nhận yêu cầu bổ sung", "khi bị từ chối & Nộp lại"], "box"),
            "s6": (2, 314, 58, ["5B. Phê duyệt Hồ sơ NCC", "→ VERIFIED & Cấp quyền Sàn 3P"], "highlight"),
            "s7": (1, 430, 58, ["6. Kích hoạt Ví NCC (ProviderWallet),", "mở quyền đăng tin & Ghi Audit Log"], "term"),
        },
        [
            ("s1", "s2", "", "down"),
            ("s2", "s3", "Nộp hồ sơ", "right"),
            ("s3", "s4", "Chờ duyệt", "right"),
            ("s4", "s5", "Thiếu / Sai", "down_left"),
            ("s4", "s6", "Đủ điều kiện", "down"),
            ("s6", "s7", "Kích hoạt", "down_left"),
        ]
    )

    # H13: Maintenance & SOH
    gen_swimlane(
        "H13_flow_maintenance_soh.png",
        "H13. Quy trình Dự báo Sức khỏe Đội bay (SOH), Bảo trì Định kỳ & Sửa chữa Vật tư",
        [("Hệ thống Giám sát SOH", 16, 296), ("Điều phối & Kỹ thuật viên", 312, 332), ("Kho Thiết bị & Tài chính", 644, 320)],
        {
            "s1": (0, 96, 60, ["1. Tổng hợp giờ bay, chu kỳ pin,", "cảnh báo Telemetry sau mỗi chuyến"], "term"),
            "s2": (0, 196, 60, ["2. Tính ngưỡng SOH & Lịch định kỳ", "(UPCOMING → DUE → OVERDUE)"], "decision"),
            "s3": (1, 196, 60, ["3. Tạo Phiếu sửa chữa (OPEN)", "& Chuyển UAV → MAINTENANCE"], "box"),
            "s4": (2, 196, 60, ["4. Xuất kho linh kiện / vật tư", "(RepairMaterial + Stock Out)"], "box"),
            "s5": (1, 312, 60, ["5. Thực hiện sửa chữa (IN_PROGRESS)", "& Kiểm thử an toàn bay thử"], "highlight"),
            "s6": (1, 412, 60, ["6. Đóng phiếu (COMPLETED)", "& Mở lại UAV → AVAILABLE"], "box"),
            "s7": (2, 412, 60, ["7. Chốt chi phí bảo trì,", "cập nhật báo cáo & Audit Log"], "term"),
        },
        [
            ("s1", "s2", "", "down"),
            ("s2", "s3", "Đến hạn / Quá hạn", "right"),
            ("s3", "s4", "Yêu cầu vật tư", "right"),
            ("s4", "s5", "Đã cấp", "down_left"),
            ("s5", "s6", "Đạt kiểm định", "down"),
            ("s6", "s7", "Hạch toán", "right"),
        ]
    )

    # H14: SAR AI + Edge + 3D Replay
    gen_swimlane(
        "H14_flow_sar_edge_3d.png",
        "H14. Quy trình Cứu hộ Tìm kiếm (SAR), Xử lý AI Biên (KV260 Edge) & Giả lập Quỹ đạo 3D",
        [("Chỉ huy / Điều phối SAR", 16, 232), ("Thiết bị Edge (KV260)", 248, 240), ("AI & Mô phỏng 3D", 488, 240), ("Đội Cứu hộ / Cảnh báo", 728, 236)],
        {
            "s1": (0, 96, 58, ["1. Khởi tạo Nhiệm vụ SAR", "ưu tiên URGENT & Vùng tìm"], "term"),
            "s2": (2, 96, 58, ["2. Tập dượt giả lập 3D", "3 khung thân (RTK/SAR/VTOL)"], "box"),
            "s3": (1, 200, 58, ["3. Kết nối MAVLink Bridge,", "chạy YOLOv8s trên DPU"], "box"),
            "s4": (1, 300, 58, ["4. Mất mạng? Ghi Offline Spool", "& Đồng bộ bù khi có sóng"], "decision"),
            "s5": (2, 300, 58, ["5. Xác nhận mục tiêu AI", "& Lưu tọa độ GPS + Ảnh nhiệt"], "highlight"),
            "s6": (3, 300, 58, ["6. Phát báo động CRITICAL", "(nhóm SAR không cho tắt)"], "highlight"),
            "s7": (3, 418, 56, ["7. Tiếp cận cứu hộ", "(TARGET_LOCATED → RESCUED)"], "box"),
            "s8": (0, 418, 56, ["8. Phát lại Replay 3D quỹ đạo", "& Xuất hồ sơ tổng kết"], "term"),
        },
        [
            ("s1", "s2", "Kịch bản", "right"),
            ("s2", "s3", "Cất cánh", "down_left"),
            ("s3", "s4", "Luồng ảnh", "down"),
            ("s4", "s5", "Tọa độ/AI", "right"),
            ("s5", "s6", "Phát hiện", "right"),
            ("s6", "s7", "Điều ứng", "down"),
            ("s7", "s8", "Hoàn tất", "left"),
        ]
    )

    # H15: Payment VietQR / IPN / Quota / Invoice
    gen_swimlane(
        "H15_flow_payment_billing.png",
        "H15. Quy trình Thanh toán VietQR, Xác nhận IPN Tự động, Hạn mức & Hóa đơn PDF",
        [("Khách hàng", 16, 296), ("Cổng Thanh toán & Hóa đơn", 312, 320), ("Ngân hàng / IPN & Kế toán", 632, 332)],
        {
            "s1": (0, 96, 56, ["1. Chọn gói cước / Đơn hàng", "hoặc thanh toán hóa đơn PENDING"], "term"),
            "s2": (1, 96, 56, ["2. Sinh mã VietQR động kèm", "mã tham chiếu duy nhất"], "box"),
            "s3": (0, 196, 56, ["3. Quét QR chuyển khoản", "từ ứng dụng ngân hàng"], "box"),
            "s4": (2, 196, 58, ["4. Gửi Webhook IPN xác thực", "chữ ký + chống trùng lặp"], "decision"),
            "s5": (1, 306, 58, ["5. Chuyển Hóa đơn → PAID,", "cộng Hạn mức / giữ Escrow"], "highlight"),
            "s6": (1, 416, 58, ["6. Xuất Hóa đơn PDF,", "gửi Thông báo nhóm BILLING"], "box"),
            "s7": (0, 416, 58, ["7. Xem biên lai & Tải PDF", "(Quản trị đối soát khi lỗi IPN)"], "term"),
        },
        [
            ("s1", "s2", "Tạo lệnh", "right"),
            ("s2", "s3", "Hiển thị QR", "down_left"),
            ("s3", "s4", "Giao dịch", "right"),
            ("s4", "s5", "Hợp lệ", "down_left"),
            ("s5", "s6", "", "down"),
            ("s6", "s7", "Hoàn tất", "left"),
        ]
    )

    # H16: Storage Pool + 9 Notification Groups + 5-State Chat
    gen_swimlane(
        "H16_flow_storage_notif_chat.png",
        "H16. Luồng Lưu trữ Google Drive Pool, Trung tâm Thông báo 9 Nhóm & Chat Hỗ trợ 5 Trạng thái",
        [("Người dùng (Web / Mobile)", 16, 296), ("Cổng Lưu trữ & Điều phối", 312, 320), ("Drive Pool / WebSocket / Admin", 632, 332)],
        {
            "s1": (0, 96, 56, ["1. Tải lên ảnh/video/PDF", "hoặc gửi tin nhắn Hỗ trợ/AI"], "term"),
            "s2": (1, 96, 62, ["2. StorageGateway chọn node Drive", "(MOST_FREE_SPACE / PRIORITY)"], "box"),
            "s3": (2, 96, 62, ["3. Lưu đối tượng & Phục vụ", "xem trực tiếp (không gãy link)"], "highlight"),
            "s4": (1, 212, 62, ["4. Phân loại 9 nhóm Thông báo", "(Khóa tắt SAR / AIRSPACE)"], "decision"),
            "s5": (2, 212, 62, ["5. Đẩy nổi màn hình + Web/iOS", "/Android Push + Lưu Preferences"], "box"),
            "s6": (0, 336, 60, ["6. Chat hiển thị tức thì:", "Đang gửi → Thử lại (nếu mất mạng)"], "box"),
            "s7": (2, 336, 60, ["7. Đồng bộ WebSocket hai chiều:", "Đã gửi → Đã nhận → Đã xem"], "highlight"),
            "s8": (1, 444, 56, ["8. Lưu lịch sử hội thoại, SLA", "phản hồi & Nhật ký hệ thống"], "term"),
        },
        [
            ("s1", "s2", "Tệp", "right"),
            ("s2", "s3", "Định tuyến", "right"),
            ("s3", "s4", "Sự kiện", "down_left"),
            ("s4", "s5", "Phát tin", "right"),
            ("s1", "s6", "Nhắn tin", "down"),
            ("s6", "s7", "Gửi đi", "right"),
            ("s7", "s8", "Ghi nhận", "down_left"),
        ]
    )


# ==============================================================================
# State Machines (H17 - H21)
# ==============================================================================
def start_dot(cx, cy):
    return f'<circle cx="{cx}" cy="{cy}" r="8" fill="#000000"/>'

def end_dot(cx, cy):
    return f'<circle cx="{cx}" cy="{cy}" r="10" fill="#FFFFFF" stroke="#000000" stroke-width="1.5"/><circle cx="{cx}" cy="{cy}" r="5.5" fill="#000000"/>'


def gen_h17_to_h21():
    # H17: MissionStatus
    w, h = 980, 440
    b = [
        start_dot(36, 128),
        box(66, 102, 108, 52, ["DRAFT", "(Bản nháp)"], rx=12, fill="#F8F8F8", fs=11.5),
        box(226, 102, 182, 52, ["PENDING_CONFIRMATION", "(Chờ xác nhận)"], rx=12, fill="#F8F8F8", fs=11),
        box(456, 102, 126, 52, ["CONFIRMED", "(Đã xác nhận)"], rx=12, fill="#F8F8F8", fs=11.5),
        box(630, 102, 166, 52, ["RESOURCE_RESERVED", "(Đã giữ tài nguyên)"], rx=12, fill="#F8F8F8", fs=11),
        box(840, 102, 118, 52, ["READY", "(Sẵn sàng bay)"], rx=12, fill="#E6E6E6", fs=11.5),
        box(630, 244, 152, 54, ["IN_PROGRESS", "(Đang thực hiện)"], rx=12, fill="#E6E6E6", fs=11.5),
        box(350, 244, 146, 54, ["COMPLETED", "(Hoàn thành)"], rx=12, fill="#F2F2F2", fs=11.5),
        box(106, 344, 140, 52, ["CANCELLED", "(Đã hủy)"], rx=12, dashed=True, fs=11.5),
        box(350, 344, 146, 52, ["REJECTED", "(Bị từ chối)"], rx=12, dashed=True, fs=11.5),
        box(630, 344, 152, 52, ["FAILED", "(Thất bại sự cố)"], rx=12, dashed=True, fs=11.5),
        end_dot(920, 370),
        arrow(44, 128, 66, 128),
        arrow(174, 128, 226, 128, "Gửi duyệt", ly=116, fs=10),
        arrow(408, 128, 456, 128, "Duyệt", ly=116, fs=10),
        arrow(582, 128, 630, 128, "Gán kho", ly=116, fs=10),
        arrow(796, 128, 840, 128, "Đủ đ/k", ly=116, fs=10),
        poly_arrow([(899, 154), (899, 271), (782, 271)], "Cất cánh (GO)", lx=844, ly=260),
        arrow(630, 271, 496, 271, "Bàn giao đạt", ly=260),
        arrow(706, 298, 706, 344, "Sự cố bay", lx=746, ly=324),
        poly_arrow([(317, 154), (317, 370), (350, 370)], "Từ chối", lx=284, ly=260),
        poly_arrow([(120, 154), (120, 344)], "Khách hủy", lx=84, ly=250),
        poly_arrow([(519, 154), (519, 208), (186, 208), (186, 344)], "Hủy trước bay", lx=360, ly=198, dashed=True),
        poly_arrow([(496, 286), (562, 286), (562, 416), (920, 416), (920, 380)], "Kết thúc", lx=740, ly=406),
        arrow(782, 370, 910, 370),
    ]
    render("H17_state_mission.png", svg_wrap(w, h, "H17. Sơ đồ Trạng thái Vòng đời Nhiệm vụ bay (MissionStatus)", "\n".join(b)))

    # H18: Marketplace Order & Escrow
    w, h = 980, 420
    b = [
        f'<text x="490" y="64" text-anchor="middle" font-family="{FONT}" font-size="12.5" font-weight="bold">Phần trên: Vòng đời Đơn hàng NCC (ProviderOrderStatus)  |  Phần dưới: Vòng đời Ví Ký quỹ (EscrowStatus)</text>',
        start_dot(42, 120),
        box(76, 94, 154, 52, ["PENDING_DISPATCH", "/ OPEN_RFQ"], rx=12, fill="#F8F8F8"),
        box(282, 94, 166, 52, ["PENDING_PROVIDER", "(Chờ NCC phản hồi)"], rx=12, fill="#F8F8F8"),
        box(510, 94, 146, 52, ["ACCEPTED", "(NCC nhận đơn)"], rx=12, fill="#E6E6E6"),
        box(730, 94, 152, 52, ["DECLINED", "(NCC từ chối)"], rx=12, dashed=True),
        end_dot(936, 120),
        arrow(50, 120, 76, 120),
        arrow(230, 120, 282, 120, "Chọn NCC"),
        arrow(448, 120, 510, 120, "Chấp nhận"),
        poly_arrow([(365, 146), (365, 174), (806, 174), (806, 146)], "Từ chối / Quá hạn", lx=585, ly=166),
        arrow(882, 120, 926, 120),

        f'<line x1="24" y1="210" x2="956" y2="210" stroke="#000000" stroke-width="1" stroke-dasharray="6,4"/>',
        start_dot(42, 276),
        box(76, 250, 130, 52, ["UNFUNDED", "(Chưa nạp tiền)"], rx=12, fill="#F8F8F8"),
        box(264, 250, 142, 52, ["HELD", "(Đang ký quỹ)"], rx=12, fill="#E6E6E6"),
        box(474, 250, 152, 52, ["RELEASED", "(Đã giải ngân NCC)"], rx=12, fill="#F2F2F2"),
        box(474, 340, 152, 52, ["DISPUTED", "(Đang tranh chấp)"], rx=12, dashed=True),
        box(714, 340, 152, 52, ["REFUNDED", "(Hoàn tiền khách)"], rx=12, dashed=True),
        end_dot(936, 276),
        arrow(50, 276, 76, 276),
        arrow(206, 276, 264, 276, "VietQR PAID"),
        arrow(406, 276, 474, 276, "Nghiệm thu đạt"),
        arrow(626, 276, 926, 276, "Ghi có Ví NCC"),
        poly_arrow([(335, 302), (335, 366), (474, 366)], "Khiếu nại", lx=400, ly=358),
        arrow(626, 366, 714, 366, "Admin xử hoàn"),
        poly_arrow([(550, 340), (550, 302)], "Xử giải ngân", lx=596, ly=322, dashed=True),
        poly_arrow([(866, 366), (936, 366), (936, 286)]),
    ]
    render("H18_state_order_escrow.png", svg_wrap(w, h, "H18. Sơ đồ Trạng thái Đơn hàng Sàn 3P & Ví Ký quỹ (EscrowStatus)", "\n".join(b)))

    # H19: UAV & Maintenance & Repair
    w, h = 980, 420
    b = [
        start_dot(46, 126),
        box(82, 100, 148, 52, ["AVAILABLE", "(Sẵn sàng điều phối)"], rx=12, fill="#E6E6E6"),
        box(296, 100, 148, 52, ["IN_MISSION", "(Đang thực thi bay)"], rx=12, fill="#F8F8F8"),
        box(516, 100, 154, 52, ["MAINTENANCE", "(Đang bảo trì/sửa)"], rx=12, fill="#F2F2F2"),
        box(748, 100, 148, 52, ["RETIRED / INACTIVE", "(Ngưng khai thác)"], rx=12, dashed=True),
        end_dot(938, 126),
        arrow(54, 126, 82, 126),
        arrow(230, 114, 296, 114, "Bắt đầu"),
        arrow(296, 140, 230, 140, "Hoàn tất"),
        poly_arrow([(156, 152), (156, 194), (593, 194), (593, 152)], "Đến hạn SOH / Sự cố", lx=374, ly=186),
        arrow(444, 126, 516, 126, "Lỗi khi bay"),
        poly_arrow([(593, 100), (593, 66), (156, 66), (156, 100)], "Đóng phiếu sửa đạt", lx=374, ly=58),
        arrow(670, 126, 748, 126, "Thanh lý"),
        arrow(896, 126, 928, 126),

        f'<line x1="24" y1="226" x2="956" y2="226" stroke="#000000" stroke-width="1" stroke-dasharray="6,4"/>',
        f'<text x="490" y="250" text-anchor="middle" font-family="{FONT}" font-size="12.5" font-weight="bold">Vòng đời Phiếu Sửa chữa (RepairStatus) &amp; Lịch Bảo trì (DueStatus)</text>',
        start_dot(46, 316),
        box(82, 290, 146, 52, ["OPEN", "(Mở phiếu sửa)"], rx=12, fill="#F8F8F8"),
        box(296, 290, 162, 52, ["IN_PROGRESS", "(Đang thay vật tư)"], rx=12, fill="#E6E6E6"),
        box(526, 290, 156, 52, ["COMPLETED", "(Nghiệm thu xong)"], rx=12, fill="#F2F2F2"),
        box(296, 362, 162, 42, ["CANCELLED (Đã hủy)"], rx=10, dashed=True),
        end_dot(744, 316),
        arrow(54, 316, 82, 316),
        arrow(228, 316, 296, 316, "Tiếp nhận"),
        arrow(458, 316, 526, 316, "Kiểm thử đạt"),
        arrow(682, 316, 734, 316),
        poly_arrow([(155, 342), (155, 383), (296, 383)], "Hủy phiếu", lx=220, ly=375, dashed=True),
        box(780, 268, 174, 134, ["Lịch bảo trì (DueStatus):", "• UPCOMING (Sắp đến)", "• DUE (Đến hạn)", "• OVERDUE (Quá hạn)", "• PAUSED (Tạm dừng)"], fill="#F8F8F8", fs=11),
    ]
    render("H19_state_uav_maintenance.png", svg_wrap(w, h, "H19. Sơ đồ Trạng thái Đội bay UAV, Phiếu Sửa chữa & Lịch Bảo trì", "\n".join(b)))

    # H20: Invoice & Payout
    w, h = 980, 380
    b = [
        f'<text x="490" y="64" text-anchor="middle" font-family="{FONT}" font-size="12.5" font-weight="bold">Vòng đời Hóa đơn (InvoiceStatus)  &amp;  Lệnh Rút tiền Nhà cung cấp (PayoutStatus)</text>',
        start_dot(46, 126),
        box(86, 100, 150, 52, ["PENDING", "(Chờ thanh toán)"], rx=12, fill="#F8F8F8"),
        box(320, 100, 150, 52, ["PAID", "(Đã thanh toán)"], rx=12, fill="#E6E6E6"),
        box(556, 70, 150, 48, ["FAILED", "(Giao dịch lỗi)"], rx=12, dashed=True),
        box(556, 136, 150, 48, ["CANCELLED", "(Hết hạn / Hủy)"], rx=12, dashed=True),
        end_dot(800, 126),
        arrow(54, 126, 86, 126),
        arrow(236, 126, 320, 126, "IPN / Chuyển khoản"),
        arrow(470, 126, 790, 126, "Xuất PDF / Cộng hạn mức"),
        poly_arrow([(161, 100), (161, 80), (556, 80)], "Thất bại", lx=350, ly=74, dashed=True),
        poly_arrow([(161, 152), (161, 174), (556, 174)], "Quá hạn", lx=350, ly=168, dashed=True),

        f'<line x1="24" y1="210" x2="956" y2="210" stroke="#000000" stroke-width="1" stroke-dasharray="6,4"/>',
        start_dot(46, 286),
        box(86, 260, 174, 52, ["PAYOUT: PENDING", "(Chờ Kế toán duyệt)"], rx=12, fill="#F8F8F8"),
        box(348, 232, 168, 52, ["PAYOUT: PAID", "(Đã chuyển ngân hàng)"], rx=12, fill="#E6E6E6"),
        box(348, 306, 168, 52, ["PAYOUT: REJECTED", "(Từ chối · Hoàn ví)"], rx=12, dashed=True),
        box(608, 260, 224, 58, ["Ghi sổ cái WalletTransaction", "Cập nhật số dư khả dụng NCC"], rx=6, fill="#F2F2F2"),
        end_dot(912, 288),
        arrow(54, 286, 86, 286),
        poly_arrow([(260, 274), (304, 274), (304, 258), (348, 258)], "Duyệt chi", lx=300, ly=244),
        poly_arrow([(260, 298), (304, 298), (304, 332), (348, 332)], "Từ chối", lx=300, ly=348),
        poly_arrow([(516, 258), (562, 258), (562, 280), (608, 280)]),
        poly_arrow([(516, 332), (562, 332), (562, 298), (608, 298)]),
        arrow(832, 288, 902, 288),
    ]
    render("H20_state_invoice_payout.png", svg_wrap(w, h, "H20. Sơ đồ Trạng thái Hóa đơn Thanh toán & Lệnh Rút tiền Nhà cung cấp", "\n".join(b)))

    # H21: Chat 5-State & Flight Permit
    w, h = 980, 400
    b = [
        f'<text x="490" y="64" text-anchor="middle" font-family="{FONT}" font-size="12.5" font-weight="bold">Phần trên: Tin nhắn Hỗ trợ &amp; AI 5 Trạng thái  |  Phần dưới: Giấy phép bay (FlightPermitStatus)</text>',
        start_dot(38, 120),
        box(66, 94, 134, 52, ["1. ĐANG GỬI", "(SENDING · Tức thì)"], rx=12, fill="#F8F8F8"),
        box(248, 94, 134, 52, ["2. ĐÃ GỬI", "(SENT · Lưu DB)"], rx=12, fill="#F8F8F8"),
        box(430, 94, 148, 52, ["3. ĐÃ NHẬN", "(DELIVERED · Online)"], rx=12, fill="#E6E6E6"),
        box(626, 94, 152, 52, ["4. ĐÃ XEM", "(READ · Tên + Giờ)"], rx=12, fill="#F2F2F2"),
        box(66, 174, 180, 44, ["5. KHÔNG GỬI ĐƯỢC (FAILED)", "Nút Thử lại tại chỗ"], rx=10, dashed=True),
        end_dot(846, 120),
        arrow(46, 120, 66, 120),
        arrow(200, 120, 248, 120, "ACK"),
        arrow(382, 120, 430, 120, "WS"),
        arrow(578, 120, 626, 120, "Mở đọc"),
        arrow(778, 120, 836, 120),
        arrow(120, 146, 120, 174, "Mất mạng", lx=80, ly=162),
        arrow(160, 174, 160, 146, "Thử lại", lx=200, ly=162, dashed=True),

        f'<line x1="24" y1="234" x2="956" y2="234" stroke="#000000" stroke-width="1" stroke-dasharray="6,4"/>',
        start_dot(38, 306),
        box(66, 280, 142, 52, ["NOT_REQUIRED", "(Ngoài vùng hạn chế)"], rx=12, fill="#F8F8F8"),
        box(254, 280, 132, 52, ["PENDING", "(Cần nộp phép)"], rx=12, fill="#F8F8F8"),
        box(432, 280, 140, 52, ["SUBMITTED", "(Đã nộp hồ sơ)"], rx=12, fill="#F8F8F8"),
        box(622, 250, 144, 48, ["VERIFIED", "(Đã xác minh)"], rx=12, fill="#E6E6E6"),
        box(622, 322, 144, 48, ["REJECTED", "(Từ chối phép)"], rx=12, dashed=True),
        end_dot(846, 306),
        arrow(46, 306, 66, 306),
        arrow(208, 306, 254, 306, "Vào vùng"),
        arrow(386, 306, 432, 306, "Tải giấy"),
        poly_arrow([(572, 294), (598, 294), (598, 274), (622, 274)], "Duyệt", lx=594, ly=260),
        poly_arrow([(572, 318), (598, 318), (598, 346), (622, 346)], "Sai", lx=594, ly=362),
        poly_arrow([(766, 274), (846, 274), (846, 296)]),
        poly_arrow([(766, 346), (846, 346), (846, 316)]),
    ]
    render("H21_state_chat_permit.png", svg_wrap(w, h, "H21. Sơ đồ Trạng thái Chat Hỗ trợ 5 Trạng thái & Phê duyệt Giấy phép bay", "\n".join(b)))


# ==============================================================================
# Business ERD (H22 - H25) — 4 Clean Clusters Covering All 81 Tables
# ==============================================================================
def gen_erd(filename, title, tables_spec, links):
    w, h = 980, 560
    boxes_svg = []
    lines_svg = []
    coords = {}
    for tid, x, y, tw, tname, fields in tables_spec:
        svg_t, th = erd_table(x, y, tw, tname, fields)
        boxes_svg.append(svg_t)
        coords[tid] = (x, y, tw, th)
    for src, dst, lbl in links:
        sx, sy, sw, sh = coords[src]
        dx, dy, dw, dh = coords[dst]
        scx, scy = sx + sw / 2, sy + sh / 2
        dcx, dcy = dx + dw / 2, dy + dh / 2
        if abs(scy - dcy) < 60:
            # Same row -> horizontal line
            if dcx > scx:
                yline = (scy + dcy) / 2
                lines_svg.append(arrow(sx + sw, yline, dx, yline, lbl, ly=yline - 6))
            else:
                yline = (scy + dcy) / 2
                lines_svg.append(arrow(sx, yline, dx + dw, yline, lbl, ly=yline - 6))
        elif abs(scx - dcx) < 80:
            # Same col -> vertical line
            if dcy > scy:
                xline = (scx + dcx) / 2
                lines_svg.append(arrow(xline, sy + sh, xline, dy, lbl, lx=xline + 24))
            else:
                xline = (scx + dcx) / 2
                lines_svg.append(arrow(xline, sy, xline, dy + dh, lbl, lx=xline + 24))
        else:
            # Orthogonal Z-bend through vertical gutter
            if dcy > scy:
                midy = (sy + sh + dy) / 2
                lines_svg.append(poly_arrow([(scx, sy + sh), (scx, midy), (dcx, midy), (dcx, dy)], lbl, lx=(scx + dcx) / 2, ly=midy - 5))
            else:
                midy = (dy + dh + sy) / 2
                lines_svg.append(poly_arrow([(scx, sy), (scx, midy), (dcx, midy), (dcx, dy + dh)], lbl, lx=(scx + dcx) / 2, ly=midy - 5))
    # Draw lines underneath boxes so boxes are never crossed visually
    render(filename, svg_wrap(w, h, title, "\n".join(lines_svg + boxes_svg)))


def gen_h22_to_h25():
    # H22: Identity, RBAC, Security & Audit
    gen_erd(
        "H22_erd_identity_rbac.png",
        "H22. Business ERD Cụm 1 — Danh tính, Phân quyền RBAC, Bảo mật 2FA & Kiểm toán",
        [
            ("users", 24, 66, 224, "users", ["PK id (UUID/BIGINT)", "email (UNIQUE), phone", "password_hash, role", "enabled, locked, 2fa_enabled", "avatar_url, locale"]),
            ("rt", 296, 66, 210, "role_templates", ["PK id", "code (UNIQUE)", "name, description", "is_system, active"]),
            ("rtp", 554, 66, 196, "role_template_permissions", ["PK (template_id, perm_id)", "FK role_template_id", "FK permission_id"]),
            ("perm", 784, 66, 174, "permissions", ["PK id", "code (58 mã quyền)", "module, description"]),
            ("up", 296, 232, 210, "user_permissions", ["PK id", "FK user_id", "FK permission_id", "effect (GRANT/REVOKE)"]),
            ("tok", 24, 250, 224, "refresh_tokens / invalidated", ["PK id", "FK user_id", "token_hash, expires_at", "revoked, device_info"]),
            ("dev", 24, 396, 224, "device_keys / mail_otp", ["PK id", "FK user_id / uav_id", "key_hash, scope, status", "otp_code, expires_at"]),
            ("audit", 296, 386, 240, "audit_logs", ["PK id", "FK actor_user_id", "action (16 loại), entity", "old_val, new_val, ip", "created_at"]),
            ("cfg", 580, 232, 378, "system_configurations & history", ["PK key (system_configurations)", "value, value_type, encrypted_flag", "updated_by, updated_at", "—", "PK id (system_configuration_history)", "config_key, old_value, new_value, actor"]),
            ("wh", 580, 404, 378, "webhook_subscriptions & delivery_logs", ["PK id, target_url, secret_enc, events", "active, retry_policy", "—", "PK id, FK subscription_id, status_code, payload"]),
        ],
        [
            ("users", "up", "1..N"),
            ("perm", "rtp", "1..N"),
            ("rt", "rtp", "1..N"),
            ("users", "tok", "1..N"),
            ("users", "audit", "1..N"),
            ("up", "perm", "N..1"),
        ]
    )

    # H23: Fleet, Station, Inventory, Maintenance, 1P Mission, Telemetry
    gen_erd(
        "H23_erd_fleet_missions.png",
        "H23. Business ERD Cụm 2 — Đội bay UAV, Trạm, Kho thiết bị, Bảo trì & Nhiệm vụ 1P",
        [
            ("st", 24, 64, 200, "uav_stations", ["PK id", "code, name, address", "lat, lng, capacity", "status (ACTIVE/INACTIVE)"]),
            ("uav", 268, 64, 218, "uavs & uav_status_history", ["PK id, serial_number", "FK station_id, provider_id", "airframe (RTK/SAR/VTOL)", "status, flight_hours, soh"]),
            ("eq", 530, 64, 210, "equipments & movements", ["PK id, sku, type", "FK station_id", "qty_total, qty_reserved", "status (ACTIVE/MAINT)"]),
            ("mnt", 772, 64, 186, "maintenance & repair_orders", ["PK id, FK uav_id", "due_status, repair_status", "materials_cost, closed_at"]),
            ("mis", 268, 250, 256, "missions (Lõi Nhiệm vụ)", ["PK id, code (UNIQUE)", "FK customer_id, service_id, project_id", "FK station_id, uav_id, operator_id", "status (10 trạng thái), priority", "flight_clearance, permit_status", "scheduled_start, scheduled_end"]),
            ("mev", 24, 250, 206, "mission_events & sites", ["PK id, FK mission_id", "event_type (29 loại)", "actor_id, metadata", "saved_flight_sites (lat/lng)"]),
            ("mer", 566, 250, 184, "mission_equip_reservations", ["PK id", "FK mission_id", "FK equipment_id", "qty, status (HELD/REL)"]),
            ("tel", 268, 428, 256, "uav_telemetry & simulation_logs", ["PK id, FK mission_id, FK uav_id", "lat, lng, alt_m, battery_pct", "speed_mps, heading, recorded_at", "simulation_run_logs (3D replay)"]),
            ("med", 566, 404, 392, "media_assets & mission_media", ["PK id, storage_key, mime_type, size_bytes", "visibility (PRIVATE/PROTECTED/PUBLIC), role", "FK mission_id, geotag_lat, geotag_lng, sha256"]),
        ],
        [
            ("st", "uav", "1..N"),
            ("st", "eq", "1..N"),
            ("uav", "mnt", "1..N"),
            ("uav", "mis", "1..N"),
            ("mis", "mev", "1..N"),
            ("mis", "mer", "1..N"),
            ("eq", "mer", "1..N"),
            ("mis", "tel", "1..N"),
            ("mis", "med", "1..N"),
        ]
    )

    # H24: 3P Marketplace, RFQ, Orders, Escrow, Billing, Invoices, Payouts
    gen_erd(
        "H24_erd_marketplace_billing.png",
        "H24. Business ERD Cụm 3 — Sàn Giao dịch 3P, Báo giá RFQ, Ví Ký quỹ, Thanh toán & Hóa đơn",
        [
            ("prov", 24, 64, 228, "provider_profiles", ["PK id, FK user_id", "provider_type (IND/COMP)", "verification_status (5 TT)", "tax_code, bank_account"]),
            ("pdoc", 24, 232, 228, "provider_documents & pilots", ["PK id, FK provider_id", "doc_type (8 loại), status", "FK media_asset_id", "provider_pilots (status, uav)"]),
            ("list", 296, 64, 228, "marketplace_listings", ["PK id, FK provider_id", "listing_type (SVC/WET/DRY)", "pricing_model, base_price", "moderation_status (5 TT)"]),
            ("rfq", 568, 64, 194, "mission_bids (RFQ)", ["PK id, FK mission_id", "FK provider_id", "bid_amount, eta_days", "status (4 TT)"]),
            ("ord", 296, 236, 240, "orders & project_subscriptions", ["PK id, order_code", "FK customer_id, listing_id", "provider_order_status (6 TT)", "escrow_status (6 TT)", "total_amount, platform_fee"]),
            ("inv", 580, 236, 188, "invoices & bank_transfers", ["PK id, invoice_no", "FK user_id, order_id", "payment_method (VietQR)", "status (4 TT), paid_at"]),
            ("plan", 796, 64, 162, "service_plans & quotas", ["PK id, code, limits", "user_quotas (used/max)", "billing_profiles"]),
            ("wal", 24, 404, 246, "provider_wallets", ["PK id, FK provider_id", "balance_available", "balance_pending_escrow", "currency (VND)"]),
            ("wtx", 316, 404, 284, "wallet_transactions (Sổ cái)", ["PK id, FK wallet_id", "FK invoice_id, FK payout_id", "type (CREDIT/FEE/PAYOUT/REFUND)", "amount, balance_after, created_at"]),
            ("pay", 646, 404, 312, "provider_payouts", ["PK id, FK provider_id", "amount, bank_ref, status (3 TT)", "reviewed_by, paid_at, reject_reason"]),
        ],
        [
            ("prov", "pdoc", "1..N"),
            ("prov", "list", "1..N"),
            ("prov", "wal", "1..1"),
            ("list", "ord", "1..N"),
            ("rfq", "ord", "0..1"),
            ("ord", "inv", "1..N"),
            ("wal", "wtx", "1..N"),
            ("pay", "wtx", "1..N"),
            ("inv", "wtx", "0..N"),
        ]
    )

    # H25: Airspace, Weather, SAR, Training, Storage Pool, Notifications, Chat, AI
    gen_erd(
        "H25_erd_airspace_ops_support.png",
        "H25. Business ERD Cụm 4 — Không phận, Thời tiết, SAR, Học viện, Drive Pool, Thông báo & Chat/AI",
        [
            ("air", 24, 64, 224, "airspace_zones & permits", ["PK id, zone_type (3 loại)", "geometry_type (CIRCLE/POLY)", "max_alt_m, geojson", "flight_permit_status (5 TT)"]),
            ("wea", 280, 64, 214, "weather_settings & cache", ["PK id, provider (OM/OWM)", "api_key_aes256_gcm", "obs_cache (wind/rain/kp)", "clearance (GO/CAUTION/NO_GO)"]),
            ("sar", 526, 64, 210, "sar_missions & ai_tasks", ["PK id, FK mission_id", "sar_status (4 TT), area", "ai_task_type (YOLOv8s/THM)", "processing_node (EDGE/GPU)"]),
            ("trn", 764, 64, 194, "training_courses & progress", ["PK id, title, published", "training_lessons / slides", "training_assets / resources", "user_lesson_progress"]),
            ("drv", 24, 246, 250, "storage_drive_nodes & objects", ["PK id, account_email, auth_type", "strategy (FREE/PRIO/RR), health", "quota_total, quota_used", "storage_drive_objects (file_id)"]),
            ("ntf", 306, 246, 304, "notifications, policies & push_tokens", ["PK id, FK user_id, module (9 nhóm)", "severity (INFO/ACTION/CRITICAL), read_at", "notification_policies (lock_safety)", "user_notification_preferences, push_tokens"]),
            ("cht", 642, 246, 316, "support_threads, messages & quick_replies", ["PK id, FK customer_id, assignee_id", "status, sla_due_at", "support_messages (5 trạng thái)", "read_by, read_at, quick_replies"]),
            ("aia", 24, 424, 444, "assistant_conversations & ai_router_logs", ["PK id, FK user_id, portal_context, messages_json", "model_route, latency_ms, token_usage, fallback_flag"]),
            ("i18", 500, 424, 458, "ui_translations & admin_alerts / sla_metrics", ["PK id, locale (vi/en/ja), namespace, key, value", "admin_alerts (severity, source, ack_by), sla_snapshots"]),
        ],
        [
            ("air", "ntf", "Cảnh báo"),
            ("wea", "ntf", "NO_GO"),
            ("sar", "ntf", "CRITICAL"),
            ("drv", "trn", "Tài nguyên"),
        ]
    )


if __name__ == "__main__":
    gen_h01()
    gen_h02()
    gen_h03()
    gen_h04_to_h08()
    gen_h09_to_h16()
    gen_h17_to_h21()
    gen_h22_to_h25()
    print("Total diagrams generated:", len([f for f in os.listdir(OUT_DIR) if f.endswith(".png")]))