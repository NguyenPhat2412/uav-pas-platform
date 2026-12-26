"""Chapters 5 to 8, bibliography and appendices."""
from content1 import SRC, GH, MENU, HUB, PB, QA, IMP, MIN

def part2(d, FIG):
    d.h1('5. IMPLEMENTATION')
    d.h2('5.1. Tech Stack & Structure')
    d.p('All code is in one Git repository with about 469,000 lines of Java, TypeScript and SQL, tests included. Each folder can be built alone. Table {T:mods} shows what each part does and which rule keeps it in shape.')
    d.table('mods', 'Repository Modules', ['Folder', 'Technology', 'Size', 'Rule That Keeps It Clean'], [
        ['backend/', 'Java 21, Spring Boot 4.1.1, Hibernate, Flyway', '64 controllers, 430 API operations, 82 entities, 86 migrations', 'Architecture tests: controllers use service interfaces only; every path comes from one file `ApiRoutes`'],
        ['customer/', 'Next.js 16.5, React 19.2', '41 pages', 'Source of the 238 shared web files'],
        ['operations/', 'Next.js 16.5, Leaflet, Three.js', '37 pages', 'Shared files must be identical to the source'],
        ['admin/', 'Next.js 16.5', '65 pages', 'Shared files must be identical to the source'],
        ['mobile/', 'Expo SDK 58, React Native 0.88', '58 screens', 'Types, forms and texts are copied from the web by a script and compared in CI'],
        ['api-contract/', 'OpenAPI 3.1, Postman', '175 operations, 206 requests', 'Main flows only; see the gap in Section 8.4'],
        ['deploy/', 'Docker Compose, Nginx, shell scripts', '5 containers', 'Memory limit and health check for each container']],
        [1361, 2494, 2381, 2835], 'Repository at commit 6dba9f76 (December 2026).')
    d.p('Inside the backend a request passes through four layers: `rest` (address, permission, input check), `service` (rules and transaction), `dao` (queries and locks) and `entity`. Each portal has the same folders: `api`, `hooks`, `components`, `forms`, `types` and `utils`. A new member can find a file by its name.')
    d.h2('5.2. Core Features & Reports')
    d.table('feat', 'Implemented Feature Catalogue (64 Controllers)', ['Module', 'Main Controllers', 'What It Does'], [
        ['1. Accounts and access', 'Auth, User, UserProfile, UserAvatar, PasswordChange, Permission, RoleTemplate, UserAdministration, SecurityAdmin', 'Sign-up, sign-in with Google or Apple, two-step login, sessions, role matrix, permission for one person'],
        ['2. Missions', 'Mission (44 operations), Order, Project, FlightSite', 'Order, plan, dispatch, checklist, start, complete, media, review, copy, projects with repeated orders'],
        ['3. Fleet and stock', 'Uav, Station, Inventory, Maintenance, Telemetry, DeviceKey', 'Drone register, health, stock movements, repair orders, live positions'],
        ['4. Safety', 'Airspace, Weather, Simulation, Sar', 'Zone check, GO score, rehearsal flight, search plan'],
        ['5. Partner market', 'MarketplaceProvider (45 operations), MarketplaceAdmin, MarketplacePublic, MarketplaceRfq', 'Verification, listings, orders, crew, wallet, automatic dispatch'],
        ['6. Money', 'Billing, BillingAdmin, BankTransfer, PaymentIpn, PlanAdministration, CustomerRefund, UserBankAccount, BillingProfile', 'QR payment, plans, escrow, payouts, refunds, receipts'],
        ['7. Training', 'Training, TrainingCourse', 'Courses, lessons with files, progress'],
        ['8. Files', 'Media, StorageGateway, StoragePool, AdminFile', 'Signed upload and download, two storage providers, moving files'],
        ['9. Communication', 'Notification, NotificationPolicy, PublicSupport, AdminSupport, AssistantConversation, Ai, AiRouter', 'Alerts, guest and staff chat, assistant'],
        ['10. System', 'Dashboard, Report, AuditLog, AdminAlert, SystemConfig, Infrastructure, Webhook, WebhookAdmin, Mcp, PublicI18n', 'Reports, health page, settings, outgoing webhooks, AI client access, texts']],
        [1757, 3969, 3345], 'Backend source code and live OpenAPI description (December 2026). The word “Controller” is left out of the names.')
    d.p('Table {T:reps} lists the reports. Summary reports show how work is going. Exception reports show only what needs action; for daily use these are more important, because nobody reads a full list every morning.')
    d.table('reps', 'Summary and Exception Reports', ['Type', 'Report or Queue', 'Use'], [
        ['Summary', 'Administrator dashboard and reports page', 'Orders by month and type, on-time share, checklist share, average review'],
        ['Summary', 'Payment overview', 'Money received in 30 days, open amount, money held, available and paid out'],
        ['Summary', 'Pilot flight log', 'Hours, completed flights and customer score of one pilot'],
        ['Summary', 'PDF receipt and completion certificate', 'Proof for the customer’s accounting and project file'],
        ['Exception', 'Alert centre', 'Missions past their time, weather NO-GO, failing storage, mail or backup'],
        ['Exception', 'Dispatch queue', 'Orders without a partner, with a ranked list of possible fleets'],
        ['Exception', 'Refund and dispute list', 'Money that is owed to a customer and not yet transferred'],
        ['Exception', 'Paper and licence reminders', 'Documents and pilot licences close to their expiry date'],
        ['Exception', 'Outbox and webhook log', 'Events that could not be delivered, with the number of tries']],
        [1304, 3402, 4365], f'{SRC}, running system (December 2026).')
    d.h2('5.3. Key Code Snippets')
    d.p('The eight snippets are copied from the repository. Long parts are cut and marked with `...`. Messages are Vietnamese because users see them.')
    d.code('Snippet 1 — One Drone, One Mission: Row Lock at Dispatch (MissionDispatchServiceImpl.java)', '''
Mission mission = access.accessibleForUpdate(id, authentication);
ensureResourceAssignmentAllowed(mission);
...
Uav uav = resources.lockUav(request.resourceId());
if (uav.getStatus() != UavStatus.AVAILABLE
        || missions.existsByUavIdAndIdNotAndStatusNotIn(
                uav.getId(), mission.getId(), resources.excludedStatuses())) {
    throw SystemException.conflict("UAV_NOT_AVAILABLE");
}
...
if (missions.exists(MissionSpecifications.overlappingUav(
        uav.getId(), resources.excludedStatuses(),
        mission.getStartTime(), mission.getExpectedEndTime()))) {
    throw SystemException.conflict("UAV_TIME_CONFLICT");
}''', 'the lock is taken before the status is read. If the order were the other way round, two requests could both read AVAILABLE. The method runs in one transaction, so the lock is held until the change is saved.')
    d.code('Snippet 2 — Bank Webhook: Trust Nothing, Count Once (SepayWebhookOperations.java)', '''
if (!providerEnabled || ipnSecret.length() < 32) {
    throw SystemException.serviceUnavailable(
            "Payment gateway is not configured", "PAYMENT_UNAVAILABLE");
}
if (!SepayReconciliationOperations.isValidWebhookSecret(
        ipnSecret, authorizationHeader, webhookSecretHeader)) {
    throw SystemException.unauthorized(
            "Invalid or missing webhook API key", "WEBHOOK_SECRET_INVALID");
}
...
String transactionCode =
        SepayReconciliationOperations.deriveTransactionCode(request);
BillingInvoiceLifecycleOperations.acquirePaymentGuard(billingJdbc);
var existing = paymentDao.findByTransactionCode(transactionCode).orElse(null);
if (existing != null) {
    ...
    return new SepayWebhookResponse(true, "DUPLICATE_IGNORED",
            "Transaction already processed", existingInvoiceCode, transactionCode);
}''', 'a payment address is open to the internet, so the secret is checked first and a short secret turns the feature off. The guard puts payment messages in a queue, so two copies that arrive together cannot both pass the “already processed” check.')
    d.code('Snippet 3 — No Take-off Without a Valid Permit (MissionPermitOperations.java)', '''
FlightPermitStatus status = mission.getPermitStatus();
if (status == FlightPermitStatus.NOT_REQUIRED && !airspaceRequiresPermit) {
    return;
}
if (status != FlightPermitStatus.VERIFIED) {
    throw SystemException.conflict(
        "Chuyến bay phải có giấy phép bay đã được thẩm định trước khi cất cánh.",
        "MISSION_PERMIT_REQUIRED");
}
...
if (scheduleBeforeStart || scheduleAfterEnd) {
    throw SystemException.conflict(
            "Thời gian thực hiện nhiệm vụ nằm ngoài hiệu lực của giấy phép bay.",
            "MISSION_PERMIT_EXPIRED");
}''', 'having a permit is not enough. The dates must cover both the planned time and the present moment, and a later part of the method compares the planned height with the permitted height.')
    d.code('Snippet 4 — Prohibited Zones Are Named, Not Only Refused (MissionPermitOperations.java)', '''
public static void rejectIfBlocked(AirspaceCheckResponse check) {
    if (check != null && check.blocked()) {
        String names =
                check.violations().stream()
                        .filter(AirspaceViolationResponse::blocking)
                        .map(v -> v.code() + " (" + v.name() + ")")
                        .collect(Collectors.joining(", "));
        throw SystemException.badRequest(
                        "Vùng bay vi phạm khu vực cấm bay: " + names,
                        "AIRSPACE_PROHIBITED_ZONE")
                .at("flightPlan.vertices");
    }
}''', 'the answer contains the zone name and the form field, so the page can mark the map and tell the customer which airport is in the way.')
    d.code('Snippet 5 — Refund Goes to the Account That Was Really Paid (CustomerRefundServiceImpl.java)', '''
CustomerRefund refund =
        refunds.findByIdForUpdate(refundId)
                .orElseThrow(CustomerRefundServiceImpl::refundNotFound);
requirePending(refund);
if (refund.getBankAccountNumber() == null) {
    throw SystemException.conflict(
            "Khách chưa chọn tài khoản nhận tiền.", "REFUND_ACCOUNT_MISSING");
}
if (!refund.getBankAccountNumber().equals(request.paidAccountNumber().trim())) {
    throw SystemException.conflict(
        "Khách vừa đổi tài khoản nhận tiền. ...",
        "REFUND_ACCOUNT_CHANGED");
}''', 'this closes the race described for Figure {F:q4}. The refund can be completed once, and the bank reference must be new.')
    d.code('Snippet 6 — The Last Administrator Cannot Lock Everybody Out (AccessRecoveryGuard.java)', '''
public long begin() {
    catalog.findByCodeForUpdate(PermissionCode.USER_PERMISSION_MANAGE)
            .orElseThrow(
                () -> SystemException.conflict(
                        "Permission catalog is not initialized"));
    return countManagers();
}

public void finish(long before) {
    users.flush();
    if (before > 0 && countManagers() == 0)
        throw SystemException.conflict(
                "LAST_ACCESS_MANAGER: retain an active account with USER_MANAGE and "
                        + "USER_PERMISSION_MANAGE");
}''', 'the guard counts managers before and after a change and rolls back if none is left. One shared row is locked first, so two administrators who demote each other at the same moment cannot both succeed.')
    d.code('Snippet 7 — Repairing a Stale CSRF Token Once (customer/src/lib/api/index.ts)', '''
if (isApiOrigin && typeof document !== 'undefined' && isMutating
        && !callerProvidedCsrf && response.status === 403
        && detail.code === 'CSRF_INVALID') {
    clearHostOnlyCookie('XSRF-TOKEN');
    let freshCsrf =
        response.headers?.get('x-xsrf-token')?.trim() || readCsrfCookie();
    ...
    if (freshCsrf && freshCsrf !== headers.get('x-xsrf-token')) {
        const csrfRetryHeaders = new Headers(headers);
        csrfRetryHeaders.set('x-xsrf-token', freshCsrf);
        response = await fetch(url, {...options, credentials: 'include',
                                     headers: csrfRetryHeaders});''', 'the page tries again exactly once and only if the token really changed, so a true refusal does not become an endless loop. This fixed BUG-S6-04, where two cookies with the same name caused random 403 errors.')
    d.code('Snippet 8 — A Test That Guards the Structure (ArchitecturePackageTest.java)', '''
@Test
void controllerMappingsTakeTheirPathsFromApiRoutes() throws IOException {
    Pattern mapping = Pattern.compile(
        "@(Get|Post|Put|Patch|Delete|Request)Mapping\\\\((?<args>[^)]*)\\\\)");
    List<String> offenders = new ArrayList<>();
    for (Path file :
            javaFiles(MAIN_SOURCE.resolve("com/uav/platform/rest")).toList()) {
        ...
                if (path.contains("\\""))
                    offenders.add(''', 'the test reads the source code and fails when someone writes an address directly in a controller. Rules like this need no reviewer, because the build says no.')
    d.h2('5.4. Final Web & Mobile Screenshots')
    d.p('The figures below were taken on 26 December 2026 from commit `6dba9f76`. We ran the whole system on our own computer with an empty database, created the data through the normal API flows, and photographed the result. In this way no real customer data appears in the report. The native iOS screens are the exception: they read production, which so far holds test and demo orders. The interface is shown in Vietnamese, its default language.')
    S = 'Screenshots of the local system, commit 6dba9f76 (26 December 2026).'
    def ui(k, f, cap, alt, text, src=S): d.fig(k, FIG/f, cap, src, alt); d.p(text)
    ui('u1', 'ui_public.jpg', 'Stage 1 — Public Website and Service Catalogue', 'Home page and service list', 'A visitor can search and compare prices before creating an account. Partner names are hidden from customers, because the platform and not the partner is responsible for the order.')
    ui('u2', 'ui_lang.jpg', 'Stage 1 — English and Japanese Versions', 'Home page in English and Japanese', 'Texts are stored in files and in the database, so an administrator can correct a word without a new release.')
    ui('u3', 'ui_book.jpg', 'Stage 2 — Service Page and Booking Map', 'Service detail and booking form with a drawn area', 'The booking form calculates the area while the user draws. Height is limited to 30, 50, 80, 100 or 120 metres.')
    ui('u4', 'ui_customer.jpg', 'Stage 3 — Mission List and Mission in Progress', 'Customer mission list and detail', 'The detail page answers the three questions a customer asks: what was ordered, how far is it, and is my money safe.')
    ui('u5', 'ui_pay.jpg', 'Stage 4 — VietQR Payment and Refund', 'QR payment window and refund box', 'The QR code contains amount and transfer note, so the payment is recognised without a screenshot. The account in the picture is a demo account.')
    ui('u6', 'ui_partner.jpg', 'Stage 5 — Partner Verification and Orders', 'Partner documents and orders', 'The partner works through three steps. In the order list only the buttons that are allowed in the present state are shown.')
    ui('u7', 'ui_partner2.jpg', 'Stage 5 — Partner Fleet and Wallet', 'Partner fleet and wallet', 'Licence class and expiry date are shown next to each pilot. The wallet separates held, waiting and available money, and each entry shows the fee.')
    ui('u8', 'ui_dispatch.jpg', 'Stage 6 — Dispatching a Mission', 'Dispatch screen with weather and suggestions', 'The dispatcher sees the forecast for the exact flight time and place. Suggested resources have a score; here no pilot is suggested because the only one is busy at that time.')
    ui('u9', 'ui_fleet.jpg', 'Stage 6 — Fleet Health and Stock', 'Fleet list and stock list', 'The first drone is in repair and has a low health value, so it cannot be dispatched. Every stock change is listed with person and time.')
    ui('u10', 'ui_pilot.jpg', 'Stage 7 — Pilot Work List and Running Flight', 'Pilot list and mission', 'A pilot sees only the missions that are assigned to them.')
    ui('u11', 'ui_safety.jpg', 'Stage 8 — Flight Weather and Simulation', 'Weather page and simulator', 'The weather page shows wind at 80 and 120 metres and not only at ground level, because drones fly there. The simulator can add wind, signal loss and low battery.')
    ui('u12', 'ui_admin1.jpg', 'Stage 9 — Partner Papers and Permission Matrix', 'Document review and role matrix', 'Papers open inside the page and are never sent as a public link.')
    ui('u13', 'ui_admin2.jpg', 'Stage 9 — Refunds and Invoices', 'Refund list and invoice list', 'The refund button stays inactive until a bank reference is typed.')
    ui('u14', 'ui_admin3.jpg', 'Stage 10 — Airspace Map and Audit Log', 'Airspace map and audit log', 'The audit log in the picture was filled by the live checks in Section 6.3.')
    ui('u15', 'ui_admin4.jpg', 'Stage 10 — Notification Rules and System Health', 'Notification table and health page', 'The health page is honest: on this local system mail is off and backup is not configured, and it says so.')
    ui('u16', 'ui_mweb.png', 'Stage 11 — Website on a Phone', 'Four phone screens of the website', 'The same pages at a width of 390 px. Tables scroll inside their own frame.')
    ui('u17', 'ui_ios.jpg', 'Stage 11 — Native iOS App for Field Staff', 'Three screens of the iOS app', 'The app uses the same types, forms and texts as the web. Missions that are past their planned time have a red label. The grey gear belongs to the debug build and is not in the TestFlight version.', 'iPhone 17 Pro simulator, debug build (26 December 2026).')

    # ------------------------------------------------------------------ 6
    d.h1('6. TESTING')
    d.h2('6.1. Formal Test Plan')
    d.p('Table {T:plan} is the test plan, organised by the elements of IEEE 829. Our main principle is written in the repository: a test must be able to answer the question “which mistake would make you fail?”. A test that exists only to raise coverage is not accepted.')
    d.table('plan', 'Formal Software Test Plan (IEEE 829 Elements)', ['Element', 'UAV PAS Specification'], [
        ['Test objectives', 'Show that the 174 backlog items work as accepted, that money and flight-safety rules cannot be bypassed, that users see only their own data, and that a release does not break what worked before.'],
        ['In scope', 'All 16 business areas on the backend, three web portals and the mobile app; database migrations; file storage; payment messages; three languages; layouts from 320 px.'],
        ['Out of scope', 'Real flights, real bank transfers in automated tests, outside penetration test, formal accessibility audit, load tests at production size.'],
        ['Environments', 'Developer computer; GitHub Actions on Linux with PostgreSQL 16 and MinIO; production checks that only read data. There is no running staging server at present.'],
        ['Test data', 'Demo accounts and data from the seed program; one-time accounts created by the browser suite. Test emails end in `.invalid`, so nothing can be sent.'],
        ['Roles', 'QA lead (Lương Gia Khánh): test cases, Definition of Done, mobile tests. Back-end (Nguyễn Xuân Phát): API, database and security tests. Front-end (Đoàn Kinh Quốc): portal tests and layout. All members: re-test of fixed bugs.'],
        ['Schedule', 'Automated checks on every push. Full regression at the end of each sprint. Production audits on 12 December and 23–24 December 2026.'],
        ['Entry criteria', 'Code builds, migrations have valid numbers, acceptance criteria are written in the backlog.'],
        ['Exit criteria', 'All automated tests pass; coverage gates pass (90% lines on web and mobile); no open critical bug; shared files identical; database dump made before release.'],
        ['Risks', 'Tests that depend on the clock: fixed time zone and own clock in tests. Tests with false storage: one test per file feature uses real MinIO. Slow computer: slow tests get their own time limit.']],
        [1701, 7370], '`docs/architecture/TESTING.md`, CI workflows and Definition of Done v6.0 (December 2026).')
    d.p('Quality is checked in eight layers (Table {T:layers}). The cheap and fast ones come first. We ran layers 1 to 6 again for this report.')
    d.table('layers', 'Eight Quality Layers and Latest Results', ['Layer', 'Tools & Scope', 'Latest Result', 'Status'], [
        ['1. Migrations', 'Script: numbering, order, no demo data', '86 of 86 applied to an empty database; 11 upgrade tests', 'PASS'],
        ['2. Structure', 'Architecture tests, file size limit, shared-file check', '238 shared web files identical', 'PASS'],
        ['3. Backend tests', 'JUnit 5, Mockito, Spring Boot Test, H2', '1,574 passed, 0 failed', 'PASS'],
        ['4. Backend on real services', 'PostgreSQL 16 and MinIO', '255 passed, 0 failed', 'PASS'],
        ['5. Web and mobile tests', 'Vitest, Testing Library, contract tests', '2,142 passed, 0 failed at the end (see 6.3)', 'PASS'],
        ['6. Live rule checks', 'Requests against the running system', '17 of 18 as expected; the defect was fixed the same day (OBS-01)', '1 FIXED'],
        ['7. Browser journeys', 'Playwright on three portals with real database', 'Runs on every push to the main branch; not repeated here', 'CI'],
        ['8. Static analysis', 'SonarQube 26.12', 'Grade A for bugs, security and maintainability at release 1.0.0 (18 December); not repeated here', 'PASS (1.0.0)']],
        [1927, 2948, 3062, 1134], f'{SRC}, test run of 26 December 2026 and release record of 18 December 2026.', 'lllc')
    d.h2('6.2. Test Scenarios & Test Cases')
    d.p('The workbook has 637 acceptance test cases. Each one belongs to one acceptance criterion of one backlog item, with evidence, tester and date. At release 1.0.0 all 637 were marked as passed. Table {T:tcs} gives examples from all sprints.')
    d.table('tcs', 'Representative Requirement-Linked Test Cases', ['TC ID', 'Item', 'Scenario', 'Expected and Actual Result', 'Result'], [
        ['TC-PB-01-02', 'PB-01', 'Register with an email that is already used', 'No account is created; the wrong field is marked', 'PASS'],
        ['TC-PB-01.2b-02', 'PB-01.2b', 'Sign in with a return address on a foreign website', 'Foreign address ignored; user lands on the home page', 'PASS'],
        ['TC-PB-02.4-01', 'PB-02.4', 'Change the password', 'Needs the correct old password and a strong new one', 'PASS'],
        ['TC-PB-08.2-01', 'PB-08.2', 'Order a flight with all required fields', 'Mission is created and waits for confirmation', 'PASS'],
        ['TC-PB-09.1-01', 'PB-09.1', 'Service calendar near midnight', 'Date is correct in Vietnamese time', 'PASS'],
        ['TC-PB-15.1-01', 'PB-15.1', 'Create a circle and a polygon zone', 'Both are saved and shown on the map', 'PASS'],
        ['TC-PB-23.1-01', 'PB-23.1', 'Open an unpaid invoice', 'QR code with exact amount and transfer note', 'PASS'],
        ['TC-PB-29.4-01', 'PB-29.4', 'Change a no-fly zone', 'Alert is sent in the airspace group', 'PASS'],
        ['TC-PB-30.3-01', 'PB-30.3', 'Send a chat message', 'Message appears at once as “sending”; the field is empty again', 'PASS'],
        ['TC-PB-37.3-01', 'PB-37.3', 'Open an order of another account', 'Access is refused', 'PASS'],
        ['TC-PB-40.3-01', 'PB-40.3', 'Review the eight partner papers', 'PDF opens inside the page', 'PASS']],
        [1587, 1020, 2778, 2835, 851], 'Product Backlog workbook, sheet “Kiểm thử & E2E” (18 December 2026), translated.', 'lcllc')
    d.h2('6.3. Test Logs & Evidence')
    d.p('**Automated run for this report.** On 26 December 2026 we copied commit `6dba9f76` to a clean folder and ran all test suites. Table {T:run} and Figure {F:ct} show the result: 3,971 tests passed.', 454)
    d.table('run', 'Automated Test Run of 26 December 2026', ['Module', 'Tests Passed', 'Failed', 'Line Coverage', 'Branch Coverage'], [
        ['Backend: unit, web and integration', '1,574', '0', '96.4%', '81.7%'], ['Backend: real PostgreSQL and MinIO', '255', '0', 'not measured', 'not measured'],
        ['Customer portal', '470 (49 + 421)', '0', '94.0%', '84.5%'], ['Operations portal', '517 (29 + 488)', '0', '92.9%', '84.6%'], ['Admin portal', '648 (52 + 596)', '0', '93.5%', '84.2%'], ['Mobile app', '507 (23 + 484)', '0', '92.6%', '83.5%'], ['TOTAL', '3,971', '0', '', '']],
        [3345, 1814, 1020, 1446, 1446], 'Maven, JaCoCo and Vitest logs. In brackets: contract tests + unit and component tests.', 'lcccc', True)
    d.fig('ct', FIG/'chart_tests.png', 'Automated Tests and Coverage per Module', 'Test run of 26 December 2026.', 'Bar charts of tests and coverage')
    d.p('Three details are needed to read these numbers correctly:')
    d.bl(['**The first run was not fully green.** Two mobile tests exceeded their limit of 5 seconds while other suites used the processor, and one admin contract file needs Node 22 but was started with Node 20. Both passed when repeated alone and with the right version. We count the repeated run and mention the first one, because a test that fails under load is a weakness of the test.',
          '**205 tests are skipped in a normal local run**, because they need a real database. They are the ones about locks, migrations and files. We started them separately with an empty PostgreSQL and MinIO. CI always runs them.',
          '**The total is lower than at release 1.0.0** (4,013), although features were added. In the web portals 17 test files were deleted because the duplicate or unused code behind them was removed. In the backend 13 test files were added and none deleted, yet the count is 1,829 instead of 1,884. The older number was counted in another way and we could not reproduce it, so we rely on the new one.'])
    d.p('**Live checks.** Automated tests are written by the same people who write the code, so they can share the same wrong idea. We therefore also sent real requests to the running system and wrote down the answers (Table {T:live}).', 454)
    d.table('live', 'Live Rule Checks on the Running System', ['ID', 'What We Did', 'Answer of the System', 'Verdict'], [
        ['LV-01', 'Bank message with a wrong secret', '401 WEBHOOK_SECRET_INVALID', 'OK'],
        ['LV-02', 'Bank message with the right secret, 5,400,000 VND', '200 PAID, invoice and escrow updated', 'OK'],
        ['LV-03', 'Same bank message again', '200 DUPLICATE_IGNORED, no second entry', 'OK'],
        ['LV-04', 'Six requests at the same moment assign one drone to six overlapping missions', 'One 200, five 409 UAV_NOT_AVAILABLE', 'OK'],
        ['LV-05', 'Order a flight at Noi Bai airport', '400 AIRSPACE_PROHIBITED_ZONE, zone named', 'OK'],
        ['LV-06', 'Order a flight at 200 m', '400 FLIGHT_ALTITUDE_INVALID', 'OK'],
        ['LV-07', 'Order more hours than the plan allows', '409 QUOTA_FLIGHT_HOURS_EXCEEDED with the numbers', 'OK'],
        ['LV-08', 'Start a flight three days early', '409 MISSION_START_TOO_EARLY', 'OK'],
        ['LV-09', 'Start a paid flight without a permit', '409 MISSION_PERMIT_REQUIRED', 'OK'],
        ['LV-10', 'Partner opens a mission of somebody else', '403 ACCESS_DENIED', 'OK'],
        ['LV-11', 'Customer opens the administrator’s refund list', '403 ACCESS_DENIED', 'OK'],
        ['LV-12', 'Request without signing in', '401', 'OK'],
        ['LV-13', 'Last administrator lowers their own role', '409 LAST_ACCESS_MANAGER', 'OK'],
        ['LV-14', 'Customer cancels a paid order', 'Refund of 7,200,000 VND opened, saved account filled in', 'OK'],
        ['LV-15', 'Give a pilot two missions at the same time', '409 OPERATOR_TIME_CONFLICT', 'OK'],
        ['LV-16', 'Read a partner document number in the database', 'Value starts with AES256GCM::v1::', 'OK'],
        ['LV-17', 'Ask for open offers (RFQ), which is switched off', '409 RFQ_DISABLED with a clear message', 'OK'],
        ['LV-18', 'Assigned pilot starts a flight; the drone also has a later order', '409 UAV_NOT_AVAILABLE. The fleet owner could start the same flight', 'BUG']],
        [851, 3685, 3515, 1020], 'Requests sent on 26 December 2026 to the local system with demo data.', 'cllc')
    d.p('LV-18 is a new defect found while writing this report. The later order was only the first obstacle: without it the same request fails with MISSION_RESOURCE_MISSING, because the Start button on the mission page used the rules for our own missions, which demand a station and reserved equipment. A partner order has neither. The “Today” page of the pilot used the correct partner path, so the defect was easy to miss. We fixed it on the same day (OBS-01 in Table {T:open}). It also shows why this kind of check is useful: 3,971 automated tests were green at the same time.')
    d.h2('6.4. Defects & Result Evaluation')
    d.p('The Bug Log has 52 defects from six sprints: 8 critical, 22 major and 22 minor. All are closed. Table {T:bugs} shows the ones that taught us most.')
    d.table('bugs', 'Selected Closed Defects from the Bug Log', ['Bug ID', 'Defect Found', 'Cause', 'Fix and Regression Check'], [
        ['BUG-S1-01', 'Users were signed out at random', 'Several requests renewed the session together', 'One shared renewal; session test'],
        ['BUG-S1-05', 'Batteries stayed reserved after a cancelled mission', 'Drone was freed, stock was not', 'Both in one transaction; release test'],
        ['BUG-S2-05', 'One bad zone made the whole map white', 'Invalid coordinates went to the map library', 'Coordinates are filtered; map test'],
        ['BUG-S4-13', 'Server disk 85% full', 'Old Docker build data', '23 GB removed, automatic cleaning, alert'],
        ['BUG-S5-01', 'One drone in two orders at the same time', 'Overlap was not checked in all three places', 'Check and lock in assign, accept and start'],
        ['BUG-S5-02', 'Partner names visible to customers', 'Timeline text came from internal data', 'Names removed in the mapper; access test'],
        ['BUG-S6-04', 'Random 403 errors', 'Two CSRF cookies with the same name', 'Old cookie removed, one retry (Snippet 7)'],
        ['BUG-S6-06', 'Partner papers did not open (500)', 'Writing a log inside a read-only transaction', 'Transactions separated; test without mocks'],
        ['BUG-S6-08', 'Cover photo upload failed (400)', 'A file type was missing in one switch', 'Type added with owner check; real storage test']],
        [1247, 2551, 2551, 2722], 'Product Backlog workbook, sheet “Nhật ký lỗi” (52 of 52 closed), translated.')
    d.p('**The production audit.** On 12 December we stopped writing features and used the live system as strangers: 108 pages, the API and the source code. We found 83 more defects, 14 of them critical (Figure {F:cd}), although all acceptance tests of the finished sprints were marked as passed. A second audit on 23 and 24 December added 31 findings. Table {T:audit} shows the most serious ones.', 454)
    d.fig('cd', FIG/'chart_defects.png', 'Defects per Sprint and in the Production Audit', 'Bug Log sheet and `docs/bug-reports/2026-12-12-production-audit.md`.', 'Bar charts of defects')
    d.table('audit', 'Serious Findings of the Production Audits', ['No.', 'Finding', 'Likely Reason Our Tests Missed It', 'Result'], [
        ['#3', 'A partner could be verified with missing papers', 'We tested that verification works, not that it is refused', 'Fixed: required papers are checked on the server'],
        ['#6', 'A verified partner could change the bank account without review', 'Nobody had written this rule', 'Fixed: change needs a new review'],
        ['#13', 'Document numbers were stored as plain text', 'The page said “encrypted” and we believed it', 'Fixed: migration V76, checked by LV-16'],
        ['#37', 'A partner could start without airspace and weather checks', 'A second start path was added later without the checks', 'Fixed: both paths use the same gates'],
        ['#40', 'A partner could decline a flight already in the air', 'Only the normal order of steps was tested', 'Fixed: allowed states are checked'],
        ['#45', 'Cancelled paid orders had no refund record', 'The money path ended at “paid”', 'Fixed: refund process, migration V86'],
        ['#67', 'A place name could run a script on the map (stored XSS)', 'Tests used friendly names', 'Fixed: text is escaped'],
        ['#9 (2nd)', 'All partner wallets showed the same demo balance', 'Demo data was in a production migration', 'Fixed: V81; CI refuses new migrations named seed or demo']],
        [907, 2835, 2835, 2494], 'Production audit reports of 12 and 23–24 December 2026.', 'clll')
    d.p('Table {T:open} lists the points that were open when we finished testing. OBS-01 is fixed since then; the others are still open. We prefer to name these points here before a reader finds them.')
    d.table('open', 'Open Defects and Observations on 26 December 2026', ['ID', 'Observation', 'Effect', 'Planned Action'], [
        ['OBS-01', 'On the mission page, the assigned pilot could not start a partner order. The page used the rules for our own missions, which a partner order can never meet.', 'The pilot had to use the “Today” page, or the fleet owner had to press Start', 'FIXED after commit `6dba9f76`, not deployed yet: both pages now use the partner rules, and ending a flight frees drone and pilot. New regression test'],
        ['OBS-02', 'Payment is not required before take-off by default (`marketplace.require_escrow_before_start` is off).', 'A partner may fly an unpaid order', 'Business decision, then switch on'],
        ['OBS-03', 'The API contract file describes 175 of 430 operations.', 'The rest is covered by tests but not by the contract', 'Generate the file from the running server'],
        ['OBS-04', 'The licence class is checked by drone weight only.', 'Flights beyond sight are not recognised', 'Add the flight type to the plan'],
        ['OBS-05', 'Mail is switched off in production.', 'No email for password reset or invoices', 'Set up a mail account'],
        ['OBS-06', 'The toast close button cannot be pressed while a dialog is open.', 'Small; the toast disappears by itself', 'Next interface update']],
        [964, 3799, 2154, 2154], f'{SRC}, live checks and audit notes (26 December 2026).', 'clll')
    d.p('**Evaluation of the results.** The numbers are good: 3,971 tests pass, line coverage is above 92% in every module, and all logged sprint bugs are closed. The audit teaches a more careful lesson. A pass rate of 100% means that the system does what we thought of. It does not mean that we thought of everything. Most critical findings were missing rules or second paths, and coverage cannot show a line that was never written. We take three lessons from it: test the refusal and not only the success, search for every path to the same action, and use the live system as a stranger before each release.', 454)

    # ------------------------------------------------------------------ 7
    d.h1('7. METHODOLOGY')
    d.p('We used Scrum in six sprints from 1 October to 18 December 2026. The sprints had different lengths, from 4 to 27 days, because each one was closed when its goal was reached and not on a fixed date. After release 1.0.0 we continued with a hardening week that is not counted in the sprint numbers.')
    d.h2('7.1. User Stories')
    d.p('Functions are written as “As a [role], I want [action], so that [benefit]”. After a review in Sprint 4 all technical words were removed from the stories, because a customer must be able to read them. The backlog also holds 12 research items and 28 technical items without a user role.')
    d.table('us', 'Representative User Stories', ['ID', 'Role', 'User Story', 'SP', 'Sprint'], [
        ['PB-05.2', 'Administrator', 'I want to create role templates and give or remove single permissions, so that each person can do exactly their job.', '5', '1'],
        ['PB-08.2', 'Customer', 'I want to order a flight with place, height and time, so that the operations team can prepare it.', '5', '1'],
        ['PB-08.4', 'Dispatcher', 'I want to assign drone, pilot and batteries and change them if something breaks, so that the flight stays on time.', '5', '1'],
        ['PB-08.5', 'Pilot', 'I want to confirm my shift, check the safety points and report the result, so that the flight is safe and clear.', '5', '1'],
        ['PB-15.1', 'Airspace manager', 'I want to draw no-fly and restricted zones on the map, so that flights stay out of them.', '5', '2'],
        ['PB-22.2', 'Partner', 'I want to register, publish services and manage my own fleet, so that I can reach customers.', '5', '3'],
        ['PB-23.1', 'Customer', 'I want to pay by scanning a QR code and see the confirmation by itself, so that I need not send screenshots.', '5', '3'],
        ['PB-23.3', 'Customer and partner', 'I want the money to be held until the work is accepted, so that both sides are protected.', '5', '3'],
        ['PB-30.4', 'Support user', 'I want to see sent, delivered and seen with name and time, so that I know my message arrived.', '5', '4'],
        ['PB-33.2', 'Customer', 'I want to subscribe a project to a weekly or monthly flight, so that I need not order each time.', '5', '5'],
        ['PB-35.2', 'Fleet owner', 'I want to choose a drone and pilot without a time conflict and hand over files, so that I can finish orders on one page.', '5', '5']],
        [1020, 1531, 5046, 567, 907], 'Product Backlog workbook, translated and shortened.', 'cllcc')
    d.h2('7.2. Product Backlog')
    d.p('The backlog has 174 items and 545 story points: 134 user functions, 12 research items and 28 technical items. Table {T:pb} groups them by subject. The groups and the priority column were made for this report from the module names in the workbook.')
    d.table('pb', 'Product Backlog by Subject', ['Subject', 'Items', 'Story Points', 'Priority', 'Status at 1.0.0'], [
        ['Accounts, permissions, security', '23', '63', 'Must', '23 / 23 Done'], ['Fleet, stations, stock, maintenance', '10', '27', 'Must', '10 / 10 Done'], ['Missions, dispatch, handover', '11', '40', 'Must', '11 / 11 Done'],
        ['Airspace, permits, weather', '14', '46', 'Must', '14 / 14 Done'], ['Market, partners, payment, escrow', '22', '78', 'Must', '22 / 22 Done'], ['Mobile app and shared code', '9', '33', 'Should', '9 / 9 Done'],
        ['Files, notifications, support chat', '16', '57', 'Should', '16 / 16 Done'], ['Website, design, languages', '20', '57', 'Should', '20 / 20 Done'], ['Training', '3', '10', 'Could', '3 / 3 Done'], ['Rescue, simulation, AI assistant', '8', '29', 'Could', '8 / 8 Done*'],
        ['Architecture, quality, releases, research', '38', '105', 'Must', '38 / 38 Done'], ['TOTAL', '174', '545', '', '174 / 174 Done']],
        [3685, 1020, 1361, 1191, 1814], 'Product Backlog workbook (18 December 2026). * The web rescue screen was withdrawn after the release; see Section 8.4.', 'lcccc', True)
    d.h2('7.3. Sprint Backlogs')
    d.p('In each planning meeting we moved items to the sprint, named an owner and agreed on the Definition of Done. Table {T:sprints} summarises the sprints and Table {T:dod} shows how the Definition of Done grew: each bad experience became a rule.')
    d.table('sprints', 'Sprints 1–6', ['Sprint', 'Period (2026)', 'Goal and Result', 'Items', 'SP', 'Test Cases', 'Bugs Closed'], [
        ['1', '01/10 – 17/10', 'Foundation: accounts, permissions, drones, stations, missions, maintenance (V1–V25)', '45', '126', '172', '7'],
        ['2', '18/10 – 05/11', 'Safety and structure: three portals, airspace, permits, weather, simulation, training (V26–V52)', '32', '98', '122', '8'],
        ['3', '06/11 – 15/11', 'Market: listings, QR payment, escrow, payouts, mobile app (V53–V55)', '24', '81', '90', '6'],
        ['4', '15/11 – 19/11', 'Support: Google Drive storage, nine alert groups, chat states (V56–V58)', '25', '83', '93', '14'],
        ['5', '18/11 – 21/11', 'Projects and languages: repeated orders, faster pages, three languages, version 0.7.0 (V59–V67)', '24', '79', '88', '7'],
        ['6', '22/11 – 18/12', 'Release: coverage over 90%, SonarQube A/A/A, airports, TestFlight, version 1.0.0 (V68–V77)', '24', '78', '72', '10'],
        ['Total', '79 days', 'All committed items completed', '174', '545', '637', '52']],
        [907, 1531, 3345, 794, 680, 850, 964], 'Product Backlog workbook and QA Metrics workbook (18 December 2026).', 'cclcccc', True)
    d.table('dod', 'Growth of the Definition of Done', ['Version', 'New Rule', 'Reason'], [
        ['1.0 (Sprint 1)', 'Unit tests pass; migrations are numbered and never edited', 'Early disagreement between document and code'],
        ['2.0 (Sprint 2)', 'Each portal is separate; components under 300 lines; no browser dialogs', 'One application had become too large'],
        ['3.0 (Sprint 3)', 'Web and mobile share the same generated files', 'Phone and web disagreed about field names'],
        ['4.0 (Sprint 4)', 'Database dump before each release; server disk under 50%', 'Disk reached 85% during a build'],
        ['5.0 (Sprint 5)', 'Check with real data on web and phone; no 500 errors; layout at 390 px', 'Demo texts were visible to users'],
        ['6.0 (Sprint 6)', 'SonarQube A/A/A; coverage over 90%; no difference in shared files', 'Nine shared files had been edited by hand']],
        [1701, 4422, 2948], 'Sheet “Definition of Done” (13 rules, version 6.0).')
    d.h2('7.4. Burn-down Chart & Velocity')
    d.fig('bv', FIG/'chart_velocity.png', 'Six-Sprint Velocity and Release Burn-down', 'Product Backlog workbook (December 2026).', 'Velocity bars and burn-down line')
    d.p('Figure {F:bv} shows 126 points in Sprint 1 and then 78 to 98. The first sprint was too large for three people, so we planned less afterwards. From Sprint 2 the amount was stable, although the sprints had different lengths. This means our points measure the size of an item and not the number of days.')
    d.fig('b6', FIG/'chart_s6.png', 'Sprint 6 Burn-down', 'Completion dates in the Sprint Backlog sheet.', 'Burn-down of sprint 6')
    d.p('Figure {F:b6} is above the even line for most of Sprint 6. In the first two weeks the team worked on test coverage and SonarQube items, which are finished only when the last warning is gone. A burn-down counts finished items, so this work was invisible for 14 days. Next time we would cut such an item by module.')
    d.h2('7.5. Team Challenges')
    d.table('imp', 'Impediment Log', ['Sprint / Date', 'Challenge & Impact', 'Action & Result', 'Status'], [
        ['Sprint 1\n07/10', 'Documents and code did not match, so progress was hard to prove', 'Strict migration order and automatic contract tests', 'Closed 16/10'],
        ['Sprint 2\n20/10', 'One large web application; slow builds and risk of showing internal pages', 'Split into three applications, guarded by a structure check', 'Closed 25/10'],
        ['Sprint 3\n12/11', 'Types and texts differed between web and mobile', 'Script copies shared files and CI compares them', 'Closed 15/11'],
        ['Sprint 4\n15/11', 'One storage provider limited space for survey files', 'Google Drive storage pool as second provider', 'Closed 16/11'],
        ['Sprint 4\n16/11', 'Server disk 85% full, builds at risk', '23 GB removed, build cache limited', 'Closed 16/11'],
        ['Sprint 5\n20/11', 'Demo texts and 19 unused images in the product', 'Clean-up migrations and a content test', 'Closed 21/11'],
        ['Sprint 6\n06/12', '102 SonarQube warnings and weak coverage in some classes', 'All 102 fixed, more PostgreSQL tests', 'Closed 07/12'],
        ['Sprint 6\n17/12', 'Nine shared files different, three versions of one table', 'One source file, check on every push', 'Closed 17/12'],
        ['Sprint 6\n17/12', 'Containers left in “Created” state after a release', 'Clean start command and health check after release', 'Closed 18/12']],
        [1247, 3345, 3118, 1361], f'Impediment Log (Sprint 1-6), 9 of 9 closed. Translated.')
    d.p('The hardest challenge is not in the log. Three people built and also tested the system, so we became blind to our own assumptions. The production audit was our answer, and it came late: if we had done one after Sprint 3, the missing refund process would have been found a month earlier.')
    d.h2('7.6. Meeting Minutes')
    d.p('Each sprint has a planning file (M01), a daily log (M02), a review (M03) and a retrospective (M04) in its Drive folder, and one unified log lists the decisions. Table {T:min} shows the key meetings and the commitment score that the team agreed on.')
    d.table('min', 'Key Meetings and Team Commitment', ['Date', 'Meeting', 'Decisions and Results'], [
        ['01/10/2026', 'Sprint 1 planning', 'Core scope of 45 items; roles; backend first'],
        ['25/10/2026', 'Design review', 'Split the web application into three portals'],
        ['15/11/2026', 'Sprint 3 review', 'Market, QR payment and mobile app shown; same data on web and phone'],
        ['16/11/2026', 'Release meeting', 'Versions V57 and V58 released; 23 GB freed on the server'],
        ['19/11/2026', 'Sprint 4 retrospective', 'Always dump the database before a release'],
        ['21/11/2026', 'Sprint 5 review', 'Version 0.7.0; 546 API requests without a 500 error'],
        ['07/12/2026', 'Sprint 6 mid-review', 'SonarQube A/A/A; 237 PostgreSQL tests at that time'],
        ['14/12/2026', 'Sprint 6 review 2', 'Civil airports loaded; partner papers open inside the page'],
        ['18/12/2026', 'Final review', 'Version 1.0.0 and TestFlight build 11 released'],
        ['Commitment (0–10)', 'Agreed by the team', 'Nguyễn Xuân Phát: 10 | Đoàn Kinh Quốc: 10 | Lương Gia Khánh: 10']],
        [1701, 2268, 5102], 'Unified Meeting Minutes and final presentation (December 2026).')

    # ------------------------------------------------------------------ 8
    d.h1('8. CONCLUSION')
    d.h2('8.1. Summary & System Evaluation')
    d.p('UAV PAS turns an order that used to be a chat message into a controlled process. The customer draws an area, the system checks airspace, plan and weather, a verified crew flies with a verified permit, the money waits in escrow, and every step leaves a record. The platform is live at https://uav.all1.vn with three web portals and an iOS app, 84 tables, 430 API operations and 3,971 passing tests. Table {T:grow} shows that the system kept growing in a controlled way after release 1.0.0.')
    d.table('grow', 'From Release 1.0.0 to Today', ['Measure', 'Release 1.0.0 (18/12)', 'Today (26/12)', 'Reason'], [
        ['Commits', '380', '409', 'Hardening week'], ['Migrations', '77', '86', 'Permits, refunds, repairs of demo data'], ['Tables', '81', '84', 'AI client keys, refunds, bank accounts'], ['Shared web files', '204', '238', 'Copies merged into one source'], ['Automated tests passed', '4,013', '3,971', '17 web test files removed with unused code; backend counted anew (Section 6.3)']],
        [2494, 2154, 1701, 2722], 'Release record and repository (December 2026).', 'lccl')
    d.p('We judge the software as good and its operation as not yet mature. In our own review of 24 December we gave 8 of 10 for security and permissions, 7 for business logic, code and testing, and only 4 for operation: releases are done by hand, mail is off, and there is no staging server.')
    d.h2('8.2. Agile Evaluation')
    d.p('Scrum worked well in three ways. Short sprints showed early that one web application was too large. The growing Definition of Done turned mistakes into rules. One backlog with test cases made it possible to say for each function whether it was tested. Three things did not work well. Our review meetings had no outside user, so we approved our own ideas. Sprint lengths changed too often to compare them. The written log was sometimes completed at the end of a sprint and not on the same day.')
    d.h2('8.3. AI, Infrastructure & Application Risks')
    d.table('risk', 'Risks and Controls', ['Risk Layer', 'What Can Go Wrong', 'Controls in Place'], [
        ['AI', 'The assistant gives wrong advice about a flight; a detected person is not a person; an AI client changes data by mistake', 'The assistant cannot start a flight or move money. A person must confirm each detection. AI clients have their own key with a chosen list of tools, limited to the rights of the owner, and the key can be withdrawn.'],
        ['Infrastructure', 'Server failure, full disk, lost files, outage during a release', 'Daily dump and copy outside the server, health check every 5 minutes, warning in the server log at 85% disk, old images kept, upgrade page for visitors. Still one single server.'],
        ['Application', 'Double booking, double payment, foreign access, false papers, script in user text', 'Row locks, unique transaction code, owner checks, review of each paper, escaped text, audit log. See Table {T:live} for the evidence.'],
        ['Legal', 'Holding customers’ money and organising flights are regulated activities', 'Permit, registration and licence checks are built in. Whether the escrow model needs a payment licence is not decided and must be answered by a lawyer before commercial use.']],
        [1644, 3175, 4252], f'{SRC}, risk review (December 2026).')
    d.h2('8.4. Known Limits')
    d.bl(['**No outside users.** The orders in production so far are test and demo orders. We have no recorded feedback from a drone company yet.',
          '**Rescue function is only partly available.** The API and the mobile screens exist, but the web cockpit was withdrawn and its address leads to another page. The AI models for the edge computer are archived, and no real rescue flight was tested.',
          '**Flight data is simulated.** The telemetry interface works with device keys, but no real drone has been connected.',
          '**Automatic release is not active.** The GitHub job exists but its server keys are not installed.',
          '**The contract file is incomplete** (OBS-03), and open offers (RFQ) are built but switched off.',
          '**Refunds and payouts are transferred by hand.** The system records and checks them but does not send money.'])
    d.h2('8.5. Future Improvements')
    d.bl(['**1. Pilot with one real fleet.** Let one drone company run ten real orders and measure where they stop or call us. This comes first, because it answers questions that tests cannot.',
          '**2. Close the open points in Table {T:open}**, starting with the rule about payment before take-off (OBS-02).',
          '**3. Real flight data.** Connect one drone through its controller and compare the recorded path with the plan.',
          '**4. Safer releases.** Staging server, automatic release after all checks, and a second copy of the backend so that visitors do not see an interruption.',
          '**5. Link to the permit authority**, if an official electronic service becomes available, so that permit numbers are checked and not only typed.'])

    d.h1('9. BIBLIOGRAPHY')
    for i, t in enumerate(['K. Schwaber and J. Sutherland, *The Scrum Guide*, November 2020. Available: https://scrumguides.org/',
        'IEEE Std 829-2008, *IEEE Standard for Software and System Test Documentation*, IEEE Computer Society, 2008.',
        'Government of Vietnam, Decree No. 288/2025/NĐ-CP on the management of unmanned aircraft and other flying vehicles, 2025.',
        'OWASP Foundation, *Application Security Verification Standard 4.0.3* and *OWASP Top 10:2021*. Available: https://owasp.org/',
        'NIST, *SP 800-38D: Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (GCM) and GMAC*, 2007.',
        'OpenAPI Initiative, *OpenAPI Specification 3.1.0*. Available: https://spec.openapis.org/oas/v3.1.0',
        'Broadcom, *Spring Boot and Spring Security Reference Documentation*. Available: https://docs.spring.io/',
        'PostgreSQL Global Development Group, *PostgreSQL 16 Documentation: Explicit Locking*. Available: https://www.postgresql.org/docs/16/explicit-locking.html',
        'Redgate, *Flyway Documentation*. Available: https://documentation.red-gate.com/fd/',
        'Vercel, *Next.js Documentation: App Router*. Available: https://nextjs.org/docs',
        'Expo, *Expo SDK and EAS Build Documentation*. Available: https://docs.expo.dev/',
        'SePay, *Webhook and VietQR Documentation*. Available: https://docs.sepay.vn/',
        'Open-Meteo, *Weather Forecast API*. Available: https://open-meteo.com/en/docs',
        'W3C, *Web Content Accessibility Guidelines (WCAG) 2.1*. Available: https://www.w3.org/TR/WCAG21/'], 1):
        p = d.fmt(d.d.add_paragraph(), 0, 90, 293, 'both')
        for j, x in enumerate(f'[{i}] {t}'.split('*')): d.run(p, x, i=j % 2 == 1)

    d.h1('APPENDIX A. GENERATIVE AI USE DECLARATION')
    d.p('Following the CSE3077 coursework guide, Table {T:ai} declares the AI tools used in the project and in this report.')
    d.table('ai', 'Generative AI Use Declaration', ['AI Tool', 'Used For', 'Example Request', 'Check by the Team'], [
        ['Gemini / Antigravity', 'Code drafts, interface ideas, text ideas', '“Suggest a layout for a dispatch queue with a ranked list of fleets.”', 'Changes read before merging; all automated checks must pass'],
        ['Claude Code', 'Code changes, bug search, production audit, test ideas, release notes', '“Use the live system as a partner and list every rule that can be bypassed.”', 'Each finding was reproduced or traced in the code; each fix has a test'],
        ['GitHub Copilot', 'Completion of repeated code and texts', 'Completion inside the editor', 'Type check, lint and key comparison of three languages'],
        ['Claude Code (this report)', 'Draft of the text, diagrams from the database and code, screenshots, repeated test run and live checks', '“Write the group report with the same structure as the sample, using real data of the project.”', 'To be done by the three members before submission: read every page, compare numbers with the sources, correct and approve'],
        ['AI inside the product', 'Assistant chat and optional AI client access (MCP). This is a product function and not report writing.', 'Question of a user in the chat', 'Limited rights, withdrawable keys, no control over flights or money']],
        [1587, 2608, 2551, 2325], f'{SRC}, AI use declaration (26 December 2026).')

    d.h1('APPENDIX B. GROUP AUTHORSHIP & VIVA DECLARATION')
    d.p('We, the three members of the UAV PAS Team, declare that the UAV PAS platform, its Git repository, its live system and the project records on Google Drive are the result of our work, with the AI support declared in Appendix A. Each member is ready to explain architecture, database, security, tests and design decisions in the oral examination.')
    d.table('sign', 'Group Authorship and Viva Readiness', ['Member Name', 'Student ID', 'Official Role', 'Signature and Date'], [
        ['Nguyễn Xuân Phát', '23110209', 'Team Lead, Product Owner, Back-end & DevOps', '\n______________  ___/___/2026'], ['Đoàn Kinh Quốc', '23110215', 'Front-end Web Lead, Co-Business Analyst', '\n______________  ___/___/2026'], ['Lương Gia Khánh', '23110180', 'Scrum Master, Mobile & QA Lead', '\n______________  ___/___/2026']],
        [2154, 1304, 2778, 2835], 'To be signed by each member.', 'lclc')

    d.h1('APPENDIX C. PILOT & TECHNICAL REVIEW FORMS')
    d.p('The two forms are prepared for an outside reviewer. They are empty on purpose: no review has taken place yet.')
    d.h2('C.1. Operational Review by a Drone Company or Customer')
    L = '_'*54
    t = d._tbl([2268, 6803]); jc = None
    for i, r in enumerate([['Review Section', 'Assessment (Waiting for a Reviewer)'], ['Reviewer / Company', '______________________________'], ['System', 'https://uav.all1.vn'],
        ['Points to confirm', '[  ] 1. Ordering: a customer can draw an area and send an order without help.\n[  ] 2. Safety: no-fly zones, weather and permit checks match daily practice.\n[  ] 3. Partner work: papers, drones, pilots and orders can be managed on one site.\n[  ] 4. Money: escrow, fee, payout and refund are clear and fair for both sides.\n[  ] 5. Field work: pilots can use the system on a phone at the flight place.'],
        ['Comments', f'{L}\n\n{L}'], ['Signature', 'Name: ____________________  Signature: ____________________  Date: ___/___/____']]):
        d._row(t, r, [2268, 6803], head=i == 0, tb=70)
    d.h2('C.2. Technical Review by the Teaching Assistant'); from docxlib import OE; d.d.paragraphs[-1]._p.pPr.insert(2, OE('w:pageBreakBefore'))
    t = d._tbl([2268, 6803])
    for i, r in enumerate([['Technical Dimension', 'Assessment (Waiting for a Reviewer)'], ['Reviewer', 'Teaching Assistant, CSE3077 Software Quality Assurance (VJU)'], ['Code', GH],
        ['Points to confirm', '[  ] 1. Architecture: clear layers in the backend, three separate portals, shared code from one source.\n[  ] 2. Database: normalized schema, 86 migrations, locks and constraints in the right places.\n[  ] 3. Security: permissions on the server, encrypted data, owner checks.\n[  ] 4. Testing: automated suites, tests on a real database, honest list of open defects.\n[  ] 5. Operation: backup, rollback and monitoring are sufficient for a pilot.'],
        ['Verdict', '[  ] Ready for a pilot    [  ] Ready with small changes    [  ] Needs rework'], ['Comments', f'{L}\n\n{L}'], ['Signature', 'Name: ____________________  Signature: ____________________  Date: ___/___/____']]):
        d._row(t, r, [2268, 6803], head=i == 0, tb=70)
