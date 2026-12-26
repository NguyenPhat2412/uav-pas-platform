"""Frames the raw screenshots (../screens) into the two-panel figures used in Section 5.4."""
from PIL import Image, ImageDraw, ImageFont
import pathlib
R = pathlib.Path(__file__).parent.parent; NAVY, RED, GREY = '#1f3a5f', '#a01c22', '#c5d0da'
TNR = '/System/Library/Fonts/Supplemental/Times New Roman'
font = lambda s, b=False: ImageFont.truetype(TNR+(' Bold' if b else '')+'.ttf', s)
def frame(key, title, sub, shots, cols=1, W=1900):
    """shots: (file, caption, kept part of the height from the top)."""
    pad = 24; pw = (W-pad*(cols+1))//cols; ims = []
    for f, cap, keep in shots:
        im = Image.open(R/'screens'/f'{f}.png').convert('RGB'); im = im.crop((0, 0, im.width, int(im.height*keep)))
        ims.append((im.resize((pw, round(im.height*pw/im.width)), Image.LANCZOS), cap))
    rows = [ims[i:i+cols] for i in range(0, len(ims), cols)]; H = 118+sum(max(i.height for i, _ in r)+62 for r in rows)+10
    s = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(s)
    d.rectangle((0, 0, W-1, H-1), outline=NAVY, width=4); d.rectangle((4, 4, W-5, 18), fill=RED)
    d.text((W/2, 50), title, fill=NAVY, font=font(38, True), anchor='mm'); d.text((W/2, 90), sub, fill='#4a5a6a', font=font(27), anchor='mm'); y = 118
    for r in rows:
        h = max(i.height for i, _ in r)
        for j, (im, cap) in enumerate(r):
            x = pad+j*(pw+pad); s.paste(im, (x, y)); d.rectangle((x-1, y-1, x+pw, y+im.height), outline=GREY, width=2)
            d.text((x+pw/2, y+h+28), f'({chr(97+rows.index(r)*cols+j)}) {cap}', fill='#111', font=font(28, True), anchor='mm')
        y += h+62
    s.quantize(256, dither=Image.Dither.NONE).save(R/'figures'/f'{key}.png', optimize=True) if cols > 3 else s.save(R/'figures'/f'{key}.jpg', quality=88)
L = 'Local copy of commit 6dba9f76 with demo data, 26 December 2026'
frame('ui_public', 'STAGE 1 — PUBLIC WEBSITE (/ and /services)', 'No account needed · '+L, [('home', 'Home page: search, six service groups, featured services', 1), ('services', 'Catalogue: filters by service type, unit and province', 1)])
frame('ui_lang', 'STAGE 1 — THE SAME HOME PAGE IN ENGLISH AND JAPANESE', 'Language switch in the page header · '+L, [('home_en', 'English', .62), ('home_ja', 'Japanese', .62)])
frame('ui_book', 'STAGE 2 — CHOOSING A SERVICE AND DRAWING THE FLIGHT AREA', '/services/[slug] and /customer/missions/[id]/edit · '+L, [('service', 'Listing page: price per hectare, minimum order, total', 1), ('c_edit', 'Booking form: area drawn on the map, height and image detail', 1)])
frame('ui_customer', 'STAGE 3 — CUSTOMER: MISSION LIST AND ONE RUNNING MISSION', '/customer/missions and /customer/missions/[id] · '+L, [('c_missions', 'My missions, grouped by stage', 1), ('c_mission', 'Mission in progress: plan, progress bar, escrow badge', 1)])
frame('ui_pay', 'STAGE 4 — PAYMENT BY VIETQR AND REFUND', '/customer/billing and a cancelled mission · '+L, [('c_qr', 'Invoice with its VietQR code and transfer note', 1), ('c_refund', 'Cancelled after payment: full refund to a saved account', 1)])
frame('ui_partner', 'STAGE 5 — PARTNER STUDIO: PAPERS AND ORDERS', '/customer/provider/onboarding and /orders · '+L, [('p_onb', 'Verification status: 7 of 7 mandatory papers', .86), ('p_orders', 'Orders: hand over one job, accept another with drone and pilot', 1)])
frame('ui_partner2', 'STAGE 5 — PARTNER STUDIO: FLEET AND WALLET', '/customer/provider/fleet and /wallet · '+L, [('p_fleet', 'Pilots with licence class and expiry; drones with registration and weight', 1), ('p_wallet', 'Wallet: held money, ledger with fee lines, bank account', .86)])
frame('ui_dispatch', 'STAGE 6 — OPERATIONS: DISPATCHING ONE MISSION', '/operations/missions/[id] · '+L, [('o_mission', 'Take-off weather score and suggested time slots', 1), ('o_mission2', 'Suggested station, drone and equipment with a match score', 1)])
frame('ui_fleet', 'STAGE 6 — OPERATIONS: FLEET HEALTH AND STOCK', '/operations/uavs and /operations/inventory · '+L, [('o_uavs', 'Health and battery, hours until service, one drone in repair', .82), ('o_inv', 'Stock per station: in store, free, reserved, and movements', .95)])
frame('ui_pilot', 'STAGE 7 — PILOT: TODAY\'S WORK AND THE FLIGHT', '/operations/assigned-missions and /operations/missions/[id] · '+L, [('w_assigned', 'Assigned jobs and personal flight log', .95), ('w_mission', 'Running flight: weather at take-off, complete or report failure', 1)])
frame('ui_safety', 'STAGE 8 — FLIGHT WEATHER AND FLIGHT SIMULATION', '/customer/weather and /operations/simulation · '+L, [('c_weather', 'GO score, wind at flight height, best hours', .75), ('o_sim2', 'Rehearsal on the map with a 3D drone model', 1)])
frame('ui_admin1', 'STAGE 9 — ADMIN: PARTNER PAPERS AND PERMISSIONS', '/admin/marketplace/providers and /admin/access-control · '+L, [('a_kyc2', 'Each paper is opened, given an expiry date and decided', 1), ('a_role', '58 permissions against four role templates', 1)])
frame('ui_admin2', 'STAGE 9 — ADMIN: REFUNDS AND INVOICES', '/admin/billing/refunds and /admin/billing/invoices · '+L, [('a_ref', 'Refund waiting for a bank transfer reference', .5), ('a_inv', 'Invoice ledger with receiving account and manual confirmation', .8)])
frame('ui_admin3', 'STAGE 10 — ADMIN: AIRSPACE AND AUDIT LOG', '/admin/airspace and /admin/audit-logs · '+L, [('a_air', '27 zones: 24 prohibited, 2 restricted, 1 warning', 1), ('a_audit', 'Audit log of the flows run for this report', 1)])
frame('ui_admin4', 'STAGE 10 — ADMIN: NOTIFICATION RULES AND SYSTEM HEALTH', '/admin/notifications/modules and /admin/system-health · '+L, [('a_not', 'Nine modules; the two safety modules cannot be switched off', .98), ('a_health', 'Live checks of database, storage, queues and payment', 1)])
frame('ui_mweb', 'STAGE 11 — THE WEBSITE ON A PHONE (390 px wide)', L, [('m_home', 'Home', 1), ('m_service', 'Listing', 1), ('m_mission', 'Mission', 1), ('m_weather', 'Weather', 1)], cols=4)
frame('ui_ios', 'STAGE 11 — NATIVE iOS APP FOR FIELD STAFF', 'Debug build on the iPhone 17 Pro simulator, reading production data, 26 December 2026', [('ios1', 'Field missions', 1), ('ios_fleet', 'Fleet', 1), ('ios_weather', 'Weather', 1)], cols=3)
