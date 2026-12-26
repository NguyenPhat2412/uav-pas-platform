"""Builds every diagram and chart of the report as SVG inside HTML; render.cjs turns them into PNG."""
import pathlib
from figlib import *
D = pathlib.Path(__file__).parent; OUT = D/'build'; OUT.mkdir(exist_ok=True); F = {}
schema, fks, uks = {}, {}, {}
for l in (D/'data/schema.txt').read_text().splitlines(): t, c, y = l.split('|'); schema.setdefault(t, {})[c] = y
for l in (D/'data/fk.txt').read_text().splitlines(): t, c, p, _ = l.split('|'); fks[t, c] = p
for l in (D/'data/uk.txt').read_text().splitlines(): t, c = l.split('|'); uks.setdefault(t, set()).update([c] if ',' not in c else [])

# ---------------------------------------------------------------- use cases
def usecase(title, sub, left, right, mid, inc, h, w=1180):
    s = Svg(w, h, title, sub); s.rect(170, 80, w-340, h-100, sw=1.8); s.text(w/2, 104, 'UAV PAS Platform', 16, bold=True)
    pos = {}; rx, ry = 122, 25
    def oval(x, y, t):
        s.add(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="#fff" stroke="#000" stroke-width="1.6"/>'); s.lines(x, y, t.split('|'), 13.5); pos[t] = (x, y)
    def actor(x, y, name):
        s.add(f'<circle cx="{x}" cy="{y-34}" r="11" fill="#fff" stroke="#000" stroke-width="2"/>')
        for p in ([(x, y-23), (x, y+4)], [(x-17, y-13), (x+17, y-13)], [(x, y+4), (x-13, y+24)], [(x, y+4), (x+13, y+24)]): s.path(p, arrow=False, sw=2)
        s.lines(x, y+44, name.split('|'), 15, bold=True)
    for side, x, ax in ((left, 318, 80), (right, w-318, w-80)):
        tot = sum(len(u) for _, u in side); step = (h-150)/tot; y = 135+step/2-10
        for name, us in side:
            ys = [y+i*step for i in range(len(us))]; ay = sum(ys)/len(ys)
            for yy, u in zip(ys, us): s.path([(ax+(24 if ax < 200 else -24), ay-8), (x+(-rx if ax < 200 else rx), yy)], arrow=False, sw=1.2)
            for yy, u in zip(ys, us): oval(x, yy, u)
            actor(ax, ay, name); y += len(us)*step
    for y, t in mid: oval(w/2, y, t)
    for a, b, l in inc:
        (x1, y1), (x2, y2) = pos[a], pos[b]; sx = 1 if x2 > x1 else -1
        s.path([(x1+sx*rx*.93, y1+(9 if y2 > y1 else -9 if y2 < y1 else 0)), (x2-sx*rx*.93, y2-(9 if y2 > y1 else -9 if y2 < y1 else 0))], dash='6 4', sw=1.2)
    s.text(w/2, h-32, 'Dashed arrow = «include»', 13, italic=True, color='#444')
    return s.out()
F['usecase1'] = usecase('SYSTEM USE-CASE DIAGRAM ACROSS SIX ACTORS', 'Left: people outside the platform company. Right: internal staff.',
  [('Visitor', ['Browse services|and prices', 'Ask support|without an account']), ('Customer', ['Draw flight area and|book a mission', 'Pay by VietQR', 'Track the flight|and download files', 'Accept, review or|dispute the result', 'Choose the refund|bank account']),
   ('Partner|(fleet owner)', ['Submit legal papers', 'Publish listings', 'Accept order and|assign crew', 'Withdraw earnings'])],
  [('Dispatcher', ['Confirm or reject|a mission', 'Assign UAV, pilot,|station, equipment', 'Verify the|flight permit']), ('Pilot /|Technician', ['Sign the pre-flight|checklist', 'Start and complete|the flight', 'Open and close|repair orders']),
   ('System|Administrator', ['Approve partners|and listings', 'Manage 58 permissions|and roles', 'Edit airspace zones', 'Confirm refunds|and payouts', 'Read the audit log'])],
  [(230, 'Check airspace|zones'), (360, 'Score the weather|GO / CAUTION / NO-GO'), (490, 'Hold money|in escrow'), (620, 'Record an|audit event')],
  [('Draw flight area and|book a mission', 'Check airspace|zones', ''), ('Pay by VietQR', 'Hold money|in escrow', ''), ('Accept, review or|dispute the result', 'Hold money|in escrow', ''), ('Start and complete|the flight', 'Score the weather|GO / CAUTION / NO-GO', ''),
   ('Confirm or reject|a mission', 'Check airspace|zones', ''), ('Manage 58 permissions|and roles', 'Record an|audit event', ''), ('Confirm refunds|and payouts', 'Record an|audit event', '')], 860)
F['usecase2'] = usecase('USE-CASE DIAGRAM — PARTNER ONBOARDING AND ORDER FULFILMENT', 'Detail of the partner side and the administrator decisions it depends on',
  [('Partner|(fleet owner)', ['Fill in company and|bank details', 'Upload 8 document|types (PDF or photo)', 'Register drones with|certificate and weight', 'Register pilots with|class A or B', 'Create a listing', 'Accept or decline|an order', 'Complete and|hand over', 'Request a payout'])],
  [('System|Administrator', ['Review each document', 'Verify or suspend|the partner', 'Moderate the listing', 'Dispatch an order by|hand or automatically', 'Settle a dispute', 'Pay and record|the bank reference'])],
  [(210, 'Encrypt document|numbers (AES-256-GCM)'), (330, 'Check pilot class|against drone weight'), (450, 'Block overlapping|bookings'), (590, 'Write a wallet|ledger entry')],
  [('Upload 8 document|types (PDF or photo)', 'Encrypt document|numbers (AES-256-GCM)', ''), ('Register pilots with|class A or B', 'Check pilot class|against drone weight', ''), ('Accept or decline|an order', 'Block overlapping|bookings', ''),
   ('Dispatch an order by|hand or automatically', 'Block overlapping|bookings', ''), ('Request a payout', 'Write a wallet|ledger entry', ''), ('Settle a dispute', 'Write a wallet|ledger entry', ''), ('Pay and record|the bank reference', 'Write a wallet|ledger entry', '')], 780)

# ---------------------------------------------------------------- ERDs
def E(k, t, sub, cols): F[k] = erd(t, sub, cols, schema, fks, uks)
c = lambda s: s.split()
E('erd1', 'ERD PART 1 — IDENTITY, SESSIONS, PERMISSIONS AND AUDIT', 'Role templates give default permissions; user_permissions overrides them per account', [
 [('refresh_tokens', c('id user_id token client expiry_date revoked')), ('auth_otp_tokens', c('id user_id email purpose code_hash challenge_token attempts expires_at')), ('auth_session_revocations', c('user_id revoked_before revoked_by')), ('user_bank_accounts', c('id user_id bank_name account_number account_holder is_default'))],
 [('users', c('id username email phone_number password_hash role status email_verified two_factor_enabled totp_secret failed_attempts manual_locked apple_sub deleted_at')), ('user_permissions', c('id user_id permission_id granted')), ('customer_billing_profiles', c('user_id organization_name tax_code billing_email version'))],
 [('role_templates', c('id role name defaults_initialized')), ('role_template_permissions', c('id role_template_id permission_id')), ('permissions', c('id code description')), ('audit_logs', c('id actor_user_id actor_username action entity_type entity_id details created_at')), ('user_notification_preferences', c('id user_id module_code muted'))]])
E('erd2', 'ERD PART 2 — MISSIONS, FLEET, INVENTORY AND MAINTENANCE', 'missions is the centre of the schema; every state change adds a mission_events row', [
 [('mission_events', c('id mission_id actor_id event_type old_status new_status')), ('mission_preflight_logs', c('id mission_id signed_by_user_id battery_healthy weather_within_limits cleared_for_takeoff signed_at')), ('mission_equipment_reservations', c('id mission_id equipment_id quantity released')), ('mission_reviews', c('id mission_id customer_id overall_rating deliverables_accepted')), ('sar_missions', c('id mission_id sar_status lkp_latitude lkp_longitude'))],
 [('missions', c('id code customer_id operator_id uav_id station_id provider_id listing_id project_id status mission_type start_time expected_end_time flight_plan permit_status permit_number permit_valid_until billing_status provider_response_status version')), ('equipment', c('id station_id provider_id name type quantity reserved_quantity available_quantity version')), ('inventory_movements', c('id equipment_id from_station_id to_station_id type quantity request_id'))],
 [('uavs', c('id serial_number model station_id provider_id status registration_number max_takeoff_weight_kg')), ('uav_stations', c('id code name latitude longitude status provider_id')), ('uav_telemetry', c('id uav_id mission_id recorded_at latitude longitude battery_pct')), ('maintenance_schedules', c('id uav_id title interval_days next_due_date')), ('repair_orders', c('id uav_id schedule_id status planned_date version')), ('repair_materials', c('id order_id name quantity unit_price'))]])
E('erd3', 'ERD PART 3 — PARTNERS, LISTINGS, PROJECTS AND OFFERS', 'A partner profile owns documents, pilots, drones and listings', [
 [('provider_documents', c('id provider_id document_type document_number media_asset_id status reviewer_note expires_on')), ('provider_pilots', c('id provider_id pilot_user_id assigned_uav_id full_name license_number license_class license_expires_on pilot_status')), ('mission_bids', c('id mission_id provider_id proposed_price_vnd status'))],
 [('provider_profiles', c('id user_id slug display_name provider_type province service_radius_km bank_account_number verification_status commission_rate_override rating_avg verified_by')), ('marketplace_listings', c('id provider_id category_service_id slug title listing_type pricing_model base_price_vnd min_booking_units moderation_status featured'))],
 [('uav_services', c('id code name best_gsd_cm max_wind_ms active')), ('project_subscriptions', c('id project_id customer_id listing_id schedule_type next_run_date units status')), ('projects', c('id customer_id code name province area_geojson status')), ('saved_flight_sites', c('id user_id name latitude longitude flight_plan'))]])
E('erd4', 'ERD PART 4 — INVOICES, ESCROW, REFUNDS AND WALLETS', 'Money moves only through invoices, wallet_transactions, provider_payouts and customer_refunds', [
 [('payment_transactions', c('id invoice_id user_id transaction_code gateway_name amount status raw_ipn_callback resolution')), ('customer_refunds', c('id invoice_id amount_vnd status bank_name bank_account_number bank_reference processed_by')), ('financial_outbox_events', c('id invoice_id event_type status attempts next_attempt_at')), ('mission_billing_jobs', c('id mission_id invoice_id status attempts'))],
 [('invoices', c('id code user_id mission_id plan_id provider_id amount status escrow_status platform_fee_rate platform_fee_vnd provider_net_vnd escrow_released_at due_date paid_at')), ('service_plans', c('id code name price max_monthly_flight_hours max_concurrent_uavs active')), ('user_quotas', c('id user_id plan_id flight_hours_used flight_hours_limit concurrent_uavs_limit'))],
 [('wallet_transactions', c('id wallet_id invoice_id payout_id transaction_type gross_amount_vnd fee_amount_vnd net_amount_vnd balance_after_vnd')), ('provider_wallets', c('id provider_id escrow_held_vnd available_balance_vnd pending_payout_vnd total_withdrawn_vnd')), ('provider_payouts', c('id code provider_id amount_vnd status bank_transfer_ref processed_by'))]])
E('erd5', 'ERD PART 5 — FILES, TRAINING, SUPPORT, NOTIFICATIONS AND AIRSPACE', 'Supporting domains; airspace_zones and the weather cache are read at booking and at take-off', [
 [('mission_media', c('id mission_id media_id media_role uploaded_by')), ('support_threads', c('id code visitor_token topic status last_sender_role')), ('support_messages', c('id thread_id sender_role content delivered_at read_at')), ('notifications', c('id user_id module_code severity title is_read')), ('notification_module_policies', c('id module_code enabled mandatory mobile_push_enabled'))],
 [('media_assets', c('id object_key original_name content_type size visibility confirmed storage_provider delete_after')), ('storage_drive_objects', c('id object_key node_id drive_file_id module_folder')), ('storage_drive_nodes', c('id code encrypted_credentials priority_weight quota_used_bytes health_status')), ('airspace_zones', c('id code zone_type geometry_type center_lat center_lng radius_meters polygon_vertices max_altitude_agl_m effective_until'))],
 [('training_documents', c('id code slug target_portal cover_asset_id is_mandatory content_markdown')), ('training_lessons', c('id document_id title lesson_type video_asset_id document_asset_id')), ('training_lesson_progress', c('id user_id lesson_id position_seconds completed_at')), ('training_assets', c('id object_key file_name status')), ('weather_observations_cache', c('id grid_lat grid_lng target_hour kp_index fetched_at'))]])

# ---------------------------------------------------------------- class diagram
def cls():
    w, h = 1180, 1150; s = Svg(w, h, 'UML DOMAIN AND SERVICE CLASS DIAGRAM', 'Entities (top) and the service interfaces that change them (bottom); field and method names are taken from the source code'); P = {}
    def box(k, x, y, bw, st, fs, ms):
        bh = 46+19*len(fs)+19*len(ms)+16; P[k] = (x, y, bw, bh); s.rect(x, y, bw, bh, sw=1.9); s.rect(x, y, bw, 40, fill='#e6e7ea', sw=1.9)
        s.text(x+bw/2, y+16, '«'+st+'»', 12, italic=True); s.text(x+bw/2, y+33, k, 15, bold=True); yy = y+58
        for f in fs: s.text(x+9, yy, f, 12.5, anchor='start'); yy += 19
        if fs and ms: s.path([(x, yy-11), (x+bw, yy-11)], arrow=False, sw=1.2); yy += 6
        for m in ms: s.text(x+9, yy, m, 12.5, anchor='start'); yy += 19
    W = 250; X = [30, 320, 610, 900]
    box('AppUser', X[0], 90, W, 'entity', ['- id: Long', '- username, email: String', '- role: UserRole', '- status: UserStatus', '- twoFactorEnabled: boolean'], [])
    box('Mission', X[1], 90, W, 'entity', ['- code: String', '- status: MissionStatus', '- flightPlan: String (JSON)', '- permitStatus: FlightPermitStatus', '- startTime, expectedEndTime', '- version: Long'], [])
    box('Uav', X[2], 90, W, 'entity', ['- serialNumber: String', '- status: UavStatus', '- registrationNumber: String', '- maxTakeoffWeightKg: BigDecimal'], [])
    box('UavStation', X[3], 90, W, 'entity', ['- code, name: String', '- latitude, longitude', '- status: StationStatus'], [])
    box('ProviderProfile', X[0], 370, W, 'entity', ['- slug, displayName: String', '- providerType: ProviderType', '- verificationStatus', '- commissionRateOverride'], [])
    box('Invoice', X[1], 370, W, 'entity', ['- code: String', '- amount: BigDecimal', '- status: InvoiceStatus', '- escrowStatus: EscrowStatus', '- providerNetVnd: BigDecimal'], [])
    box('CustomerRefund', X[2], 370, W, 'entity', ['- amountVnd: BigDecimal', '- status: RefundStatus', '- bankAccountNumber: String', '- bankReference: String'], [])
    box('ProviderWallet', X[3], 370, W, 'entity', ['- escrowHeldVnd: BigDecimal', '- availableBalanceVnd', '- pendingPayoutVnd'], [])
    box('MissionLifecycleService', X[0], 640, W, 'interface', [], ['+ create() : MissionResponse', '+ submit() : MissionResponse', '+ confirm() / reject()', '+ ready() / start()', '+ complete() / cancel()', '+ autoCancelUnacceptedOrder()'])
    box('MissionDispatchService', X[1], 640, W, 'interface', [], ['+ assignStation()', '+ assignUav() / replaceUav()', '+ assignOperator()', '+ reserveEquipment()', '+ dispatchResources()'])
    box('MarketplaceEscrowService', X[2], 640, W, 'interface', [], ['+ issueOrSyncEscrowInvoice…()', '+ onInvoicePaid()', '+ onMissionReviewed()', '+ onMissionCancelledOrFailed()', '+ resolveDispute()', '+ autoReleaseEscrow() : int'])
    box('CustomerRefundService', X[3], 640, W, 'interface', [], ['+ open()', '+ listOwn()', '+ chooseAccount()', '+ list() / complete()'])
    box('AirspaceService', X[0], 900, W, 'interface', [], ['+ listZones()', '+ check() : AirspaceCheckResponse', '+ createZone() / updateZone()', '+ deleteZone()'])
    box('WeatherService', X[1], 900, W, 'interface', [], ['+ forecast()', '+ forMission()', '+ assess()', '+ preflightBlockEnabled() : boolean'])
    box('PermissionService', X[2], 900, W, 'interface', [], ['+ has(auth, code) : boolean', '+ setUserPermission()', '+ removeUserPermission()'])
    box('MediaAccessService', X[3], 900, W, 'interface', [], ['+ readableBy()', '+ requireLink()', '+ requireFile()'])
    def rel(a, sa, b, sb, l1='', l2='', dash='', via=[]):
        def p(k, side, f=.5):
            x, y, bw, bh = P[k]; return {'r': (x+bw, y+70), 'l': (x, y+70), 't': (x+bw*f, y), 'b': (x+bw*f, y+bh)}[side]
        a1, b1 = p(a, sa), p(b, sb); s.path([a1]+via+[b1], dash=dash, arrow=bool(dash), hollow=True)
        if l1: s.text(a1[0]+(6 if sa == 'r' else -6 if sa == 'l' else 7), a1[1]+(-6 if sa in 'lr' else 15), l1, 12, anchor='start' if sa != 'l' else 'end', bold=True)
        if l2: s.text(b1[0]+(6 if sb == 'r' else -6 if sb == 'l' else 7), b1[1]+(16 if sb in 'lr' else -6), l2, 12, anchor='start' if sb != 'l' else 'end', bold=True)
    rel('AppUser', 'r', 'Mission', 'l', '1', '*'); rel('Mission', 'r', 'Uav', 'l', '*', '0..1'); rel('Uav', 'r', 'UavStation', 'l', '*', '0..1')
    rel('AppUser', 'b', 'ProviderProfile', 't', '1', '0..1'); rel('Mission', 'b', 'Invoice', 't', '1', '*'); rel('ProviderProfile', 'r', 'Invoice', 'l', '1', '*'); rel('Invoice', 'r', 'CustomerRefund', 'l', '1', '0..1')
    y = 345; a, b = P['ProviderProfile'], P['ProviderWallet']; yb = a[1]+a[3]
    s.path([(a[0]+60, yb), (a[0]+60, 585), (b[0]+125, 585), (b[0]+125, b[1]+b[3])], arrow=False); s.text(a[0]+68, yb+16, '1', 12, anchor='start', bold=True); s.text(b[0]+133, b[1]+b[3]+16, '1', 12, anchor='start', bold=True)
    rel('MissionLifecycleService', 'b', 'AirspaceService', 't', dash='6 4'); rel('MarketplaceEscrowService', 'r', 'CustomerRefundService', 'l', dash='6 4')
    m, k = P['MissionLifecycleService'], P['WeatherService']; s.path([(m[0]+200, m[1]+m[3]), (m[0]+200, 878), (k[0]+125, 878), (k[0]+125, k[1])], dash='6 4', hollow=True)
    s.path([(m[0]+125, m[1]), (m[0]+125, 612), (P['MarketplaceEscrowService'][0]+125, 612), (P['MarketplaceEscrowService'][0]+125, 640)], dash='6 4', hollow=True)
    s.text(w/2, h-60, 'Solid line = association with multiplicity.   Dashed arrow = one service calls another.', 14, italic=True); s.text(w/2, h-36, 'PermissionService and MediaAccessService are used by many services, so their arrows are left out.', 14, italic=True)
    return s.out()
F['class'] = cls()

# ---------------------------------------------------------------- sitemap
def sitemap():
    w = 1180; s = Svg(w, 850, 'HIERARCHICAL SITEMAP OF THE THREE WEB PORTALS (143 PAGES)', 'One domain, three separate Next.js applications; /operations and /admin need a staff account')
    s.rect(w/2-150, 84, 300, 40, fill='#222', rx=6); s.text(w/2, 110, 'uav.all1.vn', 17, bold=True, color='#fff')
    cols = [('Public site', 'customer app, no login', [('Home and catalogue', ['/', '/services', '/services/[slug]', '/solutions/[slug]']), ('How it works', ['/how-it-works', '/pricing', '/digital-twin', '/faq']), ('Company', ['/about', '/contact', '/privacy', '/terms']), ('Account', ['/login', '/register'])]),
     ('/customer', 'customer app, 41 pages with public', [('My work', ['/dashboard', '/missions', '/missions/create', '/missions/[id]', '/projects']), ('Money', ['/billing', '/orders']), ('Partner studio', ['/provider/onboarding', '/provider/listings', '/provider/orders', '/provider/fleet', '/provider/wallet']), ('Tools', ['/weather', '/training', '/profile'])]),
     ('/operations', 'operations app, 37 pages', [('Dispatch', ['/overview', '/dispatch/missions', '/missions/[id]', '/assigned-missions']), ('Fleet', ['/uavs', '/stations', '/inventory', '/maintenance']), ('Partner work', ['/provider/orders', '/provider/pilots', '/provider/wallet']), ('Tools', ['/simulation', '/weather', '/training', '/mcp'])]),
     ('/admin', 'admin app, 65 pages', [('Marketplace', ['/marketplace/providers', '/marketplace/listings', '/marketplace/dispatch']), ('Finance', ['/billing/invoices', '/billing/refunds', '/billing/payouts', '/billing/plans']), ('Access', ['/users', '/access-control/role-matrix', '/security/sessions', '/audit-logs']), ('System', ['/airspace', '/notifications/modules', '/infrastructure/storage', '/system-health', '/translations'])])]
    cw = 270; s.path([(w/2, 124), (w/2, 146)], arrow=False); s.path([(35+cw/2, 146), (w-35-cw/2, 146)], arrow=False)
    for i, (n, sub, gs) in enumerate(cols):
        x = 35+i*(cw+10); s.path([(x+cw/2, 146), (x+cw/2, 166)]); s.rect(x, 166, cw, 52, fill='#e6e7ea', rx=6); s.text(x+cw/2, 188, n, 16.5, bold=True); s.text(x+cw/2, 208, sub, 12.5, italic=True)
        y = 236
        for g, ps in gs:
            gh = 34+21*len(ps); s.path([(x+10, y+15), (x+24, y+15)], arrow=False); s.rect(x+24, y, cw-24, gh, sw=1.4, rx=5); s.text(x+36, y+20, g, 14.5, anchor='start', bold=True)
            for j, p in enumerate(ps): s.text(x+36, y+41+21*j, p, 13.5, anchor='start', mono=False)
            last = y; y += gh+14
        s.path([(x+10, 218), (x+10, last+15)], arrow=False)
    s.text(w/2, 822, 'Main pages only. /operations/sar-cockpit and /operations/flight-ops still exist as addresses but redirect to the listings page.', 14, italic=True)
    return s.out()
F['sitemap'] = sitemap()

# ---------------------------------------------------------------- flowcharts
F['flow_book'] = flow('FLOWCHART A — BOOKING, DISPATCH AND TAKE-OFF', 'Every diamond is a server-side check; the browser only repeats it to help the user', 1180, 1090, {
 'a': (300, 110, 260, 46, 's', ['Customer opens the booking form']), 'b': (300, 200, 300, 60, 'p', ['Draw area on the map, choose', 'height, image detail and time']), 'c': (300, 320, 250, 104, 'd', ['Crosses a', 'prohibited zone?']), 'cx': (640, 320, 240, 60, 'x', ['400 AIRSPACE_', 'PROHIBITED_ZONE']),
 'd': (300, 460, 250, 104, 'd', ['Enough flight', 'hours in plan?']), 'dx': (640, 460, 240, 60, 'x', ['409 QUOTA_FLIGHT_', 'HOURS_EXCEEDED']), 'e': (300, 590, 300, 56, 'g', ['Mission saved as DRAFT, then', 'PENDING_CONFIRMATION']), 'f': (300, 710, 250, 100, 'd', ['Dispatcher', 'confirms?']), 'fx': (75, 710, 120, 56, 'x', ['REJECTED', 'with reason']),
 'g': (300, 840, 300, 56, 'p', ['Assign station, UAV, pilot', 'and equipment']), 'h': (300, 965, 250, 104, 'd', ['Free in this', 'time slot?']), 'hx': (75, 840, 120, 56, 'x', ['409', 'conflict']),
 'i': (985, 965, 280, 56, 'g', ['RESOURCE_RESERVED,', 'then READY']), 'j': (985, 840, 250, 104, 'd', ['Permit', 'VERIFIED?']), 'jx': (660, 840, 190, 60, 'x', ['409 MISSION_', 'PERMIT_REQUIRED']), 'k': (985, 700, 250, 104, 'd', ['Checklist signed,', 'weather not NO-GO?']), 'kx': (660, 700, 190, 60, 'x', ['Take-off', 'stays locked']),
 'l': (985, 570, 280, 50, 'g', ['IN_PROGRESS']), 'm': (985, 460, 280, 56, 'p', ['Upload results,', 'write completion note']), 'n': (985, 350, 280, 50, 'g', ['COMPLETED']), 'o': (985, 240, 280, 56, 'end', ['Customer accepts and reviews'])},
 [('a','b','b','t',''), ('b','b','c','t',''), ('c','r','cx','l','Yes'), ('c','b','d','t','No'), ('d','r','dx','l','No'), ('d','b','e','t','Yes'), ('e','b','f','t',''), ('f','l','fx','r','No'), ('f','b','g','t','Yes'), ('g','b','h','t',''), ('h','l','hx','b','No'), ('hx','r','g','l',''), ('h','r','i','l','Yes'), ('i','t','j','b',''), ('j','l','jx','r','No'), ('j','t','k','b','Yes'), ('k','l','kx','r','No'), ('k','t','l','b','Yes'), ('l','t','m','b',''), ('m','t','n','b',''), ('n','t','o','b','')])
F['flow_money'] = flow('FLOWCHART B — ESCROW PAYMENT, PAYOUT AND REFUND', 'The platform holds the money until the customer accepts the result', 1180, 960, {
 'a': (300, 110, 290, 46, 's', ['Marketplace order submitted']), 'b': (300, 205, 300, 56, 'p', ['Issue one invoice with a', 'VietQR code (UNFUNDED)']), 'c': (300, 320, 300, 56, 'p', ['Bank sends webhook to', '/billing/webhook/sepay']), 'd': (300, 440, 250, 100, 'd', ['Secret and', 'account match?']), 'dx': (80, 440, 120, 60, 'x', ['401 or', 'ignored']),
 'e': (300, 575, 250, 100, 'd', ['Transaction', 'seen before?']), 'ex': (80, 575, 120, 60, 'x', ['DUPLICATE_', 'IGNORED']), 'f': (300, 705, 300, 56, 'g', ['Invoice PAID,', 'escrow HELD']), 'g': (300, 830, 250, 104, 'd', ['Cancelled or', 'failed before', 'delivery?']),
 'h': (720, 830, 280, 56, 'x', ['Escrow REFUNDED,', 'refund opened (100%)']), 'i': (1070, 830, 190, 60, 'p', ['Customer picks', 'a saved account']), 'j': (1070, 705, 190, 60, 'p', ['Admin transfers', 'and records the', 'reference']), 'k': (1070, 590, 190, 50, 'end', ['Refund closed']),
 'l': (720, 705, 260, 112, 'd', ['Customer accepts,', 'or 7 days pass?']), 'm': (720, 560, 250, 100, 'd', ['Admin ruling', 'on dispute']), 'n': (720, 420, 300, 56, 'g', ['Escrow RELEASED,', '10% platform fee kept']), 'o': (720, 310, 300, 56, 'p', ['Partner wallet: balance', 'available, asks for payout']), 'p': (720, 205, 300, 56, 'p', ['Admin pays and records the', 'transfer reference']), 'q': (720, 110, 240, 46, 'end', ['Payout PAID'])},
 [('a','b','b','t',''), ('b','b','c','t',''), ('c','b','d','t',''), ('d','l','dx','r','No'), ('d','b','e','t','Yes'), ('e','l','ex','r','Yes'), ('e','b','f','t','No'), ('f','b','g','t',''), ('g','r','h','l','Yes'), ('h','r','i','l',''), ('i','t','j','b',''), ('j','t','k','b',''),
  ('g','t','l','l','',[]) if 0 else ('f','r','l','l','No, delivered'), ('l','t','m','b','Disputes'), ('m','t','n','b','For partner'), ('m','r','k','l','',[(880,560),(880,590)]) if 0 else ('m','l','h','t','For customer',[(560,560),(560,770),(720,770)]), ('l','r','n','r','Yes',[(905,705),(905,420)]), ('n','t','o','b',''), ('o','t','p','b',''), ('p','t','q','b','')])
F['flow_kyc'] = flow('FLOWCHART C — PARTNER VERIFICATION AND LISTING APPROVAL', '', 1180, 640, {
 'a': (140, 130, 210, 56, 's', ['Partner fills in', 'company details']), 'b': (420, 130, 230, 60, 'p', ['Upload one file per', 'document type']), 'c': (710, 130, 220, 104, 'd', ['All mandatory', 'files present?']), 'd': (1010, 130, 230, 56, 'g', ['PENDING_REVIEW']),
 'e': (1010, 290, 230, 60, 'p', ['Admin opens each file', 'and decides']), 'f': (710, 290, 220, 104, 'd', ['Every required', 'file approved?']), 'g': (420, 290, 230, 56, 'x', ['REJECTED with note,', 'partner notified']), 'h': (710, 440, 230, 56, 'g', ['VERIFIED,', 'wallet opened']), 'i': (420, 440, 230, 60, 'p', ['Partner sends listing', '(PENDING_REVIEW)']), 'j': (140, 440, 210, 104, 'd', ['Admin approves', 'the listing?']),
 'k': (140, 580, 210, 50, 'end', ['PUBLISHED']), 'l': (710, 580, 330, 60, 'p', ['Daily job at 08:00 warns about papers', 'and licences close to expiry'])},
 [('a','r','b','l',''), ('b','r','c','l',''), ('c','t','b','t','No',[(710,70),(420,70)]), ('c','r','d','l','Yes'), ('d','b','e','t',''), ('e','l','f','r',''), ('f','l','g','r','No'), ('g','t','b','b',''), ('f','b','h','t','Yes'), ('h','l','i','r',''), ('i','l','j','r',''), ('j','b','k','t','Yes'), ('h','b','l','t',''), ('j','t','i','t','No, with reason',[(140,372),(420,372)])])

# ---------------------------------------------------------------- state machines
F['state_mission'] = flow('STATE MACHINE 1 — MISSION LIFECYCLE (MissionStatus)', 'Any other jump is refused with HTTP 409', 1180, 460, {
 's': (60, 140, 30, 30, 'end', ['']), 'a': (190, 140, 150, 52, 'g', ['DRAFT']), 'b': (430, 140, 190, 52, 'g', ['PENDING_', 'CONFIRMATION']), 'c': (690, 140, 170, 52, 'g', ['CONFIRMED']), 'd': (960, 140, 220, 52, 'g', ['RESOURCE_', 'RESERVED']),
 'e': (960, 270, 220, 52, 'g', ['READY']), 'f': (690, 270, 170, 52, 'g', ['IN_PROGRESS']), 'g': (430, 270, 190, 52, 'end', ['COMPLETED']), 'h': (690, 400, 170, 48, 'x', ['FAILED']), 'i': (430, 400, 190, 48, 'x', ['CANCELLED']), 'j': (190, 270, 150, 48, 'x', ['REJECTED'])},
 [('s','r','a','l',''), ('a','r','b','l','submit'), ('b','r','c','l','confirm'), ('c','r','d','l','assign'), ('d','b','e','t','ready'), ('e','l','f','r','start'), ('f','l','g','r','complete'), ('f','b','h','t','fail'), ('b','l','j','t','reject',[(300,170),(190,170)]) if 0 else ('b','b','j','r','reject',[(430,205),(300,205),(300,270)])],
 extra=lambda s: (s.text(190, 385, 'cancel is allowed from', 14, italic=True), s.text(190, 404, 'every state before', 14, italic=True), s.text(190, 423, 'IN_PROGRESS', 14, italic=True)))
F['state_money'] = flow('STATE MACHINES 2 AND 3 — ESCROW AND PARTNER ORDER', 'Left: money of one invoice (EscrowStatus). Right: the answer of the partner (ProviderOrderStatus)', 1180, 430, {
 'a': (120, 130, 160, 50, 'g', ['UNFUNDED']), 'b': (380, 130, 160, 50, 'g', ['HELD']), 'c': (380, 260, 160, 50, 'x', ['DISPUTED']), 'd': (120, 370, 160, 50, 'end', ['REFUNDED']), 'e': (610, 370, 160, 50, 'end', ['RELEASED']),
 'f': (790, 130, 170, 50, 'g', ['PENDING_DISPATCH']), 'g': (1050, 130, 200, 50, 'g', ['PENDING_PROVIDER']), 'h': (1050, 260, 200, 50, 'end', ['ACCEPTED']), 'i': (790, 260, 170, 50, 'x', ['DECLINED'])},
 [('a','r','b','l','paid'), ('b','b','c','t','dispute'), ('c','l','d','t','customer wins'), ('c','b','e','l','partner wins'), ('b','r','e','t','accepted or 7 days'), ('b','l','d','r','',[(262,130),(262,370)]) if 0 else ('b','b','d','t','',[(380,192),(120,192)]), ('f','r','g','l','dispatch'), ('g','b','h','t','accept'), ('g','l','i','r','decline',[(910,130),(910,260)]) if 0 else ('g','b','i','r','',[(1050,195),(920,195),(920,260)]), ('i','t','f','b','send to another partner')], extra=lambda s: s.text(245, 186, 'cancelled or failed', 14, bold=True))

# ---------------------------------------------------------------- sequences
F['seq_login'] = sequence('SEQUENCE DIAGRAM 1 — SIGN-IN, TWO-STEP CHECK AND SESSION RENEWAL', 'Cookies are HttpOnly; changing requests also need a CSRF token', [['User', '(browser)'], ['Next.js', 'portal'], ['Spring Security', 'AuthController'], ['AuthService', '+ rate limit'], ['PostgreSQL', 'users, tokens']], [
 (0,1,'Enter username and password'), (1,2,'POST /api/v1/auth/login'), (2,3,'Check request limit and account lock'), (3,4,'Load user, compare BCrypt hash'), ('alt','two-step login is on'), (3,1,'mfaRequired + challengeToken',1), (0,2,'Send 6-digit code'), (3,4,'Consume the code once (row lock)'), ('end',), (3,4,'Store refresh token for this device'), (2,1,'200 + access and refresh cookies (HttpOnly)',1), (1,0,'Open the page for this role',1),
 ('alt','access token has expired'), (1,2,'POST /auth/refresh, one shared call for all tabs'), (3,4,'Lock and rotate the refresh token'), (2,1,'New cookies; waiting requests run again',1), ('end',)])
F['seq_dispatch'] = sequence('SEQUENCE DIAGRAM 2 — TWO DISPATCHERS ASSIGN THE SAME DRONE', 'The row lock makes the second request wait, then fail cleanly', [['Dispatcher A'], ['Dispatcher B'], ['Mission', 'Controller'], ['MissionDispatch', 'ServiceImpl'], ['PostgreSQL', 'uavs, missions']], [
 (0,2,'POST /missions/17/assign-uav {uav 14}'), (1,2,'POST /missions/20/assign-uav {uav 14}'), (2,3,'assignUav(17), check permission MISSION_ASSIGN_UAV'), (3,4,'SELECT uav 14 FOR UPDATE (request A holds the row)'), (3,4,'SELECT uav 14 FOR UPDATE (request B waits)'), (3,4,'A: AVAILABLE and no overlap, set ASSIGNED, commit'), (2,0,'200 OK, mission has the drone',1), (4,3,'Row released; B now reads status ASSIGNED',1), (3,3,'B: status is not AVAILABLE'), (2,1,'409 UAV_NOT_AVAILABLE',1), (3,4,'Write mission_events and uav_status_history for A')])
F['seq_pay'] = sequence('SEQUENCE DIAGRAM 3 — VIETQR PAYMENT AND WEBHOOK', 'The same bank message can arrive many times; money is counted once', [['Customer'], ['Customer', 'portal'], ['Billing', 'services'], ['PostgreSQL', 'invoices, wallets'], ['Bank and', 'SePay']], [
 (0,1,'Open the unpaid invoice'), (1,2,'GET /billing/invoices/{id}/bank-transfer'), (2,1,'QR payload, amount, memo "UAV INV INVMKT8"',1), (0,4,'Scan the code and transfer in the bank app'), (4,2,'POST /billing/webhook/sepay + API key'), (2,2,'Check secret, direction and account'), (2,3,'Take the payment guard, look up transaction code'), ('alt','already processed'), (2,4,'200 DUPLICATE_IGNORED',1), ('else','new transaction'), (2,3,'Lock invoice: PAID, escrow HELD, ledger entry'), (2,4,'200 PAID',1), (2,1,'Live notification: payment received',1), ('end',)])
F['seq_refund'] = sequence('SEQUENCE DIAGRAM 4 — PAID ORDER CANCELLED AND REFUNDED', 'Added in Flyway V86 after the production audit found that refunds had no record', [['Customer'], ['Mission', 'services'], ['Escrow and', 'Refund services'], ['PostgreSQL'], ['Administrator']], [
 (0,1,'POST /missions/10/cancel {reason}'), (1,3,'Lock mission, set CANCELLED, free drone and stock'), (1,2,'onMissionCancelledOrFailed()'), (2,3,'Escrow REFUNDED, reverse the held amount'), (2,3,'Create customer_refunds (one per invoice, 100%)'), (2,0,'Notification: you will get 7,200,000 VND back',1), (0,2,'PUT /billing/refunds/1/account {saved account}'), (4,2,'GET /billing/admin/refunds'), (4,4,'Transfer by hand'), (4,2,'POST /refunds/1/complete {reference, paid account}'), ('alt','customer changed the account meanwhile'), (2,4,'409 REFUND_ACCOUNT_CHANGED',1), ('else','account still matches'), (2,3,'Refund REFUNDED, reference is unique, audit log'), (2,0,'Notification: money sent',1), ('end',)])

# ---------------------------------------------------------------- architecture
def arch():
    w, h = 1180, 980; s = Svg(w, h, 'SYSTEM ARCHITECTURE, RELEASE PIPELINE AND BACKUP', 'Top: running system on one server. Bottom: how a change reaches it')
    def b(x, y, bw, bh, ls, fill='#fff', rx=6): s.rect(x, y, bw, bh, fill=fill, rx=rx); s.lines(x+bw/2, y+bh/2, ls, 14.5)
    b(40, 90, 220, 62, ['*Web browsers', '3 languages']); b(300, 90, 220, 62, ['*iOS / Android app', 'Expo, React Native']); b(560, 90, 220, 62, ['*AI clients (MCP)', 'key per user']); b(820, 90, 320, 62, ['*Outside services', 'SePay, Open-Meteo, Google, Apple'])
    s.rect(30, 190, 800, 380, dash='8 5', sw=1.6, fill='#fafafa'); s.text(48, 214, 'Production server: Docker Compose, 5 containers', 15, anchor='start', bold=True)
    b(60, 232, 740, 46, ['*Nginx: HTTPS, path routing, security headers, upgrade page'], '#e6e7ea')
    b(60, 316, 225, 72, ['*customer :3100', 'public site + /customer']); b(317, 316, 225, 72, ['*operations :3200', '/operations']); b(575, 316, 225, 72, ['*admin :3300', '/admin'])
    b(60, 430, 482, 112, ['*backend :8080, Java 21 + Spring Boot 4.1', '64 controllers, 58 permissions, WebSocket,', '11 scheduled jobs, Flyway V1–V86'], '#f1f2f4'); b(575, 430, 225, 112, ['*PostgreSQL 16', '84 tables', 'own Docker volume'], '#e6e7ea')
    b(870, 232, 270, 72, ['*Cloudflare R2', 'files, signed links, CDN']); b(870, 336, 270, 72, ['*Google Drive', 'extra storage, daily dump copy']); b(870, 440, 270, 102, ['*Scheduled on the server', '02:00 database dump', 'health check every 5 min'])
    for x in (150, 410, 670): s.path([(x, 152), (x, 232)], start=False)
    for x in (172, 430, 687): s.path([(x, 278), (x, 316)])
    s.path([(172, 388), (172, 430)]); s.path([(430, 388), (430, 430)]); s.path([(687, 388), (687, 409), (500, 409), (500, 430)]); s.path([(542, 486), (575, 486)]); s.path([(980, 152), (980, 172), (740, 172), (740, 232)], start=True)
    s.path([(300, 542), (300, 556), (848, 556), (848, 268), (870, 268)]); s.path([(848, 372), (870, 372)]); s.path([(870, 491), (800, 491)])
    y = 620; s.text(48, y, 'From commit to production', 16, anchor='start', bold=True)
    steps = [['*Push to main', 'GitHub'], ['*Web gates ×3', 'lint, types, structure,', 'tests, coverage, build'], ['*Mobile gates', 'shared files, types,', 'tests, coverage'], ['*Backend gates', 'format, migrations,', 'tests on PostgreSQL'], ['*Browser suite', '3 portals, real', 'database and storage'], ['*Build images', 'one tag per commit', '(GHCR)']]
    for i, t in enumerate(steps):
        x = 40+i*186; b(x, y+18, 166, 88, t, '#f1f2f4' if i in (0, 5) else '#fff')
        if i: s.path([(x-20, y+62), (x, y+62)])
    s.path([(1053, y+106), (1053, y+150)])
    rel = [['*Check after release', '5 healthy containers,', 'HTTPS 200'], ['*Start new version', 'backend first,', 'then portals'], ['*Dump database', 'and test the file'], ['*Copy to server', 'by hand, dry run first']]
    for i, t in enumerate(rel):
        x = 226+i*248-30; b(x, y+150, 210, 88, t, '#e6e7ea' if i == 0 else '#fff')
        if i: s.path([(x, y+194), (x-38, y+194)])
    b(20, y+150, 140, 88, ['*Rollback', 'old images kept'], '#f7e4e4'); s.path([(196, y+194), (160, y+194)], dash='6 4')
    s.text(w/2, h-60, 'The GitHub job that would deploy by itself is skipped: its SSH secrets are not installed yet (Section 8.3).', 14.5, italic=True); s.text(w/2, h-36, 'The web gates, mobile gates, backend gates and browser suite run in parallel on GitHub; they are drawn in a row for readability.', 14, italic=True)
    return s.out()
F['arch'] = arch()

# ---------------------------------------------------------------- charts
NAVY, RED, LIGHT = '#1f3a5f', '#a01c22', '#a9c1de'
def chart(title, sub, panels, w=1180, h=520):
    s = Svg(w, h, title, sub); pw = (w-60)/len(panels)
    for i, p in enumerate(panels): p(s, 30+i*pw, 86, pw-20, h-110)
    return s.out()
def axes(s, x, y, w, h, t, mx, step, unit=''):
    s.text(x+w/2, y+14, t, 16, bold=True, color=NAVY); X, Y, W, H = x+52, y+36, w-60, h-108
    for v in range(0, mx+1, step):
        yy = Y+H-H*v/mx; s.path([(X, yy), (X+W, yy)], arrow=False, sw=.8, color='#cfd4da'); s.text(X-7, yy+5, f'{v:,}{unit}', 13, anchor='end')
    s.path([(X, Y), (X, Y+H), (X+W, Y+H)], arrow=False, sw=1.6); return X, Y, W, H
def bars(t, cats, series, mx, step, unit='', fmt=str, legend=True):
    def f(s, x, y, w, h):
        X, Y, W, H = axes(s, x, y, w, h, t, mx, step, unit); g = W/len(cats); bw = min(g*.8/len(series), 62)
        for i, cat in enumerate(cats):
            cx = X+g*(i+.5)
            for j, (_, col, vs) in enumerate(series):
                bx = cx-bw*len(series)/2+j*bw; bh = H*vs[i]/mx; s.rect(bx, Y+H-bh, bw-2, bh, fill=col, sw=.8); s.text(bx+bw/2-1, Y+H-bh-6, fmt(vs[i]), 12.5, bold=True)
            s.lines(cx, Y+H+24, cat.split('|'), 13)
        if legend:
            lx = X+W/2-len(series)*75
            for j, (n, col, _) in enumerate(series): s.rect(lx+j*155, Y+H+50, 14, 14, fill=col, sw=.8); s.text(lx+j*155+20, Y+H+62, n, 13.5, anchor='start')
    return f
def line(t, cats, series, mx, step):
    def f(s, x, y, w, h):
        X, Y, W, H = axes(s, x, y, w, h, t, mx, step); g = W/(len(cats)-1)*.94; X0 = X+W*.03
        for n, col, vs, dash in series:
            pts = [(X0+g*i, Y+H-H*v/mx) for i, v in enumerate(vs)]; s.path(pts, arrow=False, sw=2.6, color=col, dash=dash)
            if not dash:
                for (a, b), v in zip(pts, vs): s.add(f'<circle cx="{a}" cy="{b}" r="5" fill="{col}"/>'); s.text(a+9, b-9, str(v), 13, anchor='start', bold=True, color=col)
        for i, cat in enumerate(cats): s.lines(X0+g*i, Y+H+24, cat.split('|'), 12.5)
        lx = X+W/2-150
        for j, (n, col, _, dash) in enumerate(series): s.path([(lx+j*170, Y+H+57), (lx+j*170+26, Y+H+57)], arrow=False, sw=2.6, color=col, dash=dash); s.text(lx+j*170+33, Y+H+62, n, 13.5, anchor='start')
    return f
S = [f'Sprint {i}' for i in range(1, 7)]; SP = [126, 98, 81, 83, 79, 78]
F['chart_velocity'] = chart('SIX-SPRINT VELOCITY AND RELEASE BURN-DOWN', 'Unit: story points (SP). Source: Product Backlog workbook, 174 items, 545 SP', [
 bars('(a) Completed story points per sprint', [f'{a}|{n} items' for a, n in zip(S, [45, 32, 24, 25, 24, 24])], [('Completed SP', NAVY, SP)], 140, 20, legend=False),
 line('(b) Story points left after each sprint', ['Start|01/10', 'S1|17/10', 'S2|05/11', 'S3|15/11', 'S4|19/11', 'S5|21/11', 'S6|18/12'], [('Left', RED, [545, 419, 321, 240, 157, 78, 0], ''), ('Even pace', '#555', [545, 454, 363, 272, 182, 91, 0], '7 5')], 600, 100)])
F['chart_s6'] = chart('SPRINT 6 BURN-DOWN (22 NOVEMBER – 18 DECEMBER)', 'Completion dates of the 24 Sprint 6 items in the Sprint Backlog sheet', [
 line('Story points left', ['22/11', '06/12', '07/12', '08/12', '12/12', '13/12', '14/12', '17/12', '18/12'], [('Left', RED, [78, 71, 67, 64, 58, 43, 28, 9, 0], ''), ('Even pace', '#555', [78, 36, 33, 30, 18, 15, 12, 3, 0], '7 5')], 90, 10)], h=470)
M = ['Backend', 'Customer', 'Operations', 'Admin', 'Mobile']
F['chart_tests'] = chart('AUTOMATED TESTS AND COVERAGE PER MODULE', 'Run again for this report on commit 6dba9f76, 26 December 2026', [
 bars('(a) Tests passed', M, [('Passed', NAVY, [1829, 470, 517, 648, 507])], 2000, 400, legend=False, fmt=lambda v: f'{v:,}'),
 bars('(b) Coverage', M, [('Lines %', NAVY, [96.4, 94.0, 92.9, 93.5, 92.6]), ('Branches %', LIGHT, [81.7, 84.5, 84.6, 84.2, 83.5])], 100, 20, '%')])
F['chart_defects'] = chart('DEFECTS FOUND PER SPRINT AND IN THE PRODUCTION AUDIT', 'Sources: Bug Log sheet (52 items) and production audit of 12 December 2026 (83 items)', [
 bars('(a) Bug Log: defects closed per sprint', S, [('Closed', NAVY, [7, 8, 6, 14, 7, 10])], 16, 4, legend=False),
 bars('(b) Production audit: defects by severity', ['P0|critical', 'P1|wrong rule', 'P2|display, data', 'P3|small'], [('Found', RED, [14, 29, 29, 11])], 50, 10, legend=False)])

for k, v in F.items(): (OUT/f'{k}.svg').write_text(v)
print(len(F), 'figures')
