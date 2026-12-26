"""Front part of the report: cover, project information, chapters 1 to 4."""
SRC = 'UAV PAS Team'
GH = 'https://github.com/NguyenPhat2412/uav-pas-platform'
MENU = 'https://docs.google.com/document/d/1XwZAcwoZy4j9rr8Lqjyw8Cg_gU_Hso5SrFa6FZFvBmc/edit'
HUB = 'https://drive.google.com/drive/folders/1XIEMM23_0lirBKT4yXnKVssxLWWK-JSP'
PB = 'https://drive.google.com/file/d/1b6h1nGN3DWXLeb4EjGTwM2AiKn-UgLL2/view'
QA = 'https://drive.google.com/file/d/1JmkI7T0B3gt5LoCAf_wlEmFQOQAiTC6H/view'
IMP = 'https://drive.google.com/file/d/1xXD21JkG-2fzm9R5Q7V3AmPIVb-5Tsig/view'
MIN = 'https://drive.google.com/file/d/1J4wXyWeaa5JwhZYt6g7VHh95OGUmduaj/view'

def part1(d, FIG):
    d.h1('PROJECT INFORMATION')
    d.p('Tables {T:info} and {T:team} list the live addresses, the source code, the project records on Google Drive, the demo accounts, the technology and the role of each member. All numbers in this report describe commit `6dba9f76` of 26 December 2026 unless a different date is written next to them.')
    d.table('info', 'Project Information, Live Links & Demo Accounts', ['Item', 'Project Details'], [
        ['Group Name', 'UAV PAS Team — BCSE2023 (Vietnam Japan University), 3 members'],
        ['Repository URL', f'[{GH[8:]}]({GH})\n(one repository, 409 commits, 5 GitHub workflows)'],
        ['Group Board / Backlog', f'[Product Backlog - UAV PAS (Sprint 1-6).xlsx]({PB})\n(174 backlog items, 6 sprint backlogs, 637 test cases, 52 bugs, Definition of Done)'],
        ['Group Repository', f'[Master Menu - UAV PAS Platform]({MENU}) | [Google Drive folder]({HUB})'],
        ['Web Hosting URL', 'Production: [https://uav.all1.vn](https://uav.all1.vn)\nPortals on the same address: `/customer`, `/operations`, `/admin`'],
        ['API', 'Health check: [https://api.uav.all1.vn/actuator/health](https://api.uav.all1.vn/actuator/health)\nSwagger UI is switched off in production and open on a local run at `/swagger-ui.html`'],
        ['Mobile app', 'iOS on Apple TestFlight, build 11 (`vn.all1.uavpas`). The Android app is built from the same code.'],
        ['Demo material', f'Presentation, walkthrough script and screens are in the [Google Drive folder]({HUB})'],
        ['Test Accounts (local run)', 'Administrator: `demo_admin`\nCustomer: `demo_customer`\nPartner (fleet owner): `demo_fleet`\nPilots: `demo_pilot`, `demo_pilot2`\nThe accounts are created when `APP_DEV_SEED_ENABLED=true`; the password is the value you set in `APP_DEV_SEED_PASSWORD`. No password is printed in this report. Production has no shared demo password.'],
        ['Front-End Tech', 'Next.js 16.5, React 19.2, TypeScript 5, Tailwind CSS 4, TanStack Query and Table, Leaflet maps, Three.js, Vitest, Playwright'],
        ['Mobile Tech', 'Expo SDK 58, React Native 0.88, Expo Router, TypeScript'],
        ['Back-End Tech', 'Java 21, Spring Boot 4.1.1, Spring Security, Hibernate, Flyway, WebSocket, JaCoCo, SonarQube'],
        ['Database & Storage', 'PostgreSQL 16 (84 tables, 86 migrations), Cloudflare R2 in production, MinIO in tests, optional Google Drive storage pool'],
        ['Outside services', 'SePay and VietQR (bank transfer), Open-Meteo and NOAA Kp index (weather), Google and Apple sign-in, Apple and Google push']],
        [2381, 6690], f'{SRC}, repository and Master Menu (December 2026).')
    d.table('team', 'Group Information and Scrum Roles', ['#', 'Full Name', 'Student ID', 'Official Role', 'Main Ownership in Sprints 1–6'], [
        ['1', 'Nguyễn Xuân Phát', '23110209', 'Team Lead, Product Owner, Back-end & DevOps', 'Product backlog, business analysis, Spring Boot services, PostgreSQL schema V1–V86, payment, server and releases'],
        ['2', 'Đoàn Kinh Quốc', '23110215', 'Front-end Web Lead, Co-Business Analyst', 'Three Next.js portals (customer, operations, admin), maps, design system, shared web modules'],
        ['3', 'Lương Gia Khánh', '23110180', 'Scrum Master, Mobile & QA Lead', 'Expo mobile app, test case workbook, Definition of Done, sprint meetings and quality gates']],
        [454, 1871, 1191, 2438, 3117], 'Role profile (Form B03) and final presentation of the team (December 2026).', 'clcll')

    # ------------------------------------------------------------------ 1
    d.h1('1. INTRODUCTION')
    d.h2('1.1. Purpose & Report Structure')
    d.p('This report describes how we analysed, designed, built, tested and managed UAV PAS, a live platform for ordering and running drone flights in Vietnam. A customer draws an area on a map and orders a flight. Our own fleet or a verified partner flies it. The platform checks airspace, weather and legal papers, holds the payment, and releases it when the customer accepts the result. The structure follows the CSE3077 assessment guide:')
    d.bl(['**Chapter 2 (Requirement Analysis):** six user roles, functions in 16 business areas, non-functional needs, 16 key business rules, two use-case diagrams and ten use-case specifications.',
          '**Chapter 3 (Database):** normalization, validation and security, five entity-relationship diagrams generated from the real schema, the table directory, the migration history and the class diagram.',
          '**Chapter 4 (Design):** sitemap, usability rules, three flowcharts, two state-machine figures, four sequence diagrams and the deployment architecture.',
          '**Chapter 5 (Implementation):** technology, feature catalogue, reports, eight code snippets and 17 screen figures.',
          '**Chapter 6 (Testing):** test plan, eight quality layers, test cases, a fresh test run made for this report, 18 live checks, and the defects we found, including the ones still open.',
          '**Chapter 7 (Methodology):** user stories, backlog, six sprints, burn-down, team challenges and meeting minutes.',
          '**Chapter 8 and Appendices:** evaluation, risks, known limits, next steps, bibliography, AI declaration, authorship declaration and review forms.'])
    d.h2('1.2. Background and Problem')
    d.p('Drones are used in Vietnam for mapping, crop spraying, solar-panel inspection and filming. Orders are usually agreed by phone and chat. That causes six problems which we took as the starting point of the project:')
    d.bl(['**Lost requests.** Orders are spread over calls, chats and spreadsheets, so nobody has one list.',
          '**Unsafe flights.** No-fly zones around airports, wind at flight height and permit dates are checked by hand, or not at all.',
          '**Too few drones.** One fleet cannot serve the busy season, and customers have no safe way to use a second provider.',
          '**Payment disputes.** The customer pays first and hopes, or the pilot flies first and hopes.',
          '**Late repairs.** A drone that needs service is sent to the next job because the repair record is on paper.',
          '**Weak records.** When something goes wrong there is no timeline showing who decided what.'])
    d.p('The law became stricter during the project. Decree 288/2025/NĐ-CP asks for a registration certificate for each drone, a pilot licence that fits the drone, and a flight permit for each mission and place. We read the decree in December 2026 and added these checks to the take-off step (migration V83). This is our own reading as students and not legal advice.')
    d.h2('1.3. The Business Model')
    d.p('UAV PAS joins three things under one account, one payment flow and one set of safety rules:')
    d.bl(['**Our own fleet.** Staff plan and fly the mission with company drones, stations and stock.',
          '**Partner market.** Verified partners publish services. The platform sends them orders, keeps the money in escrow and takes a fee of 10% by default. An administrator can set a different rate for one partner.',
          '**Safety and training.** Airspace map, flight weather, checklists, flight simulation and safety lessons are shared by both.'])
    d.h2('1.4. Repository Guide')
    d.p('Project records are kept in one Google Drive folder. The Master Menu is the entry page and links to everything in Table {T:repo}.')
    d.table('repo', 'Google Drive Repository Menu', ['Repository Area', 'Contents', 'Direct Access Link'], [
        ['Master Menu', 'Live addresses, sprint summary, links to all records', f'[Open the Master Menu]({MENU})'],
        ['Product Backlog & QA', '174 items, 6 sprint backlogs, 637 test cases, 52 bugs, Definition of Done v6.0', f'[Product Backlog (Sprint 1-6).xlsx]({PB})'],
        ['Project Info & Metrics', 'Velocity per sprint and the quality gates of release 1.0.0', f'[QA Metrics.xlsx]({QA})'],
        ['Impediments & Releases', '9 impediments with their solution, 9 release and backup records', f'[Impediment Log (Sprint 1-6).xlsx]({IMP})'],
        ['Meeting Minutes', 'One running log for all sprints, plus planning, daily, review and retrospective files', f'[Unified Meeting Minutes]({MIN})'],
        ['Specifications', 'Business Analysis v4.0 (16 areas, 96 rules), system specification in Vietnamese and English, Form B03', f'[Specification folder]({HUB})'],
        ['Source of this report', 'Diagram code, screenshots and the script that builds this document', '`docs/reports/cse3077/report` in the Git repository']],
        [2268, 4082, 2721], f'{SRC}, Google Drive repository (December 2026).')

    # ------------------------------------------------------------------ 2
    d.h1('2. REQUIREMENT ANALYSIS')
    d.h2('2.1. Functional Requirements & Roles')
    d.p('Requirements came from four sources: our business analysis document (version 4.0, 16 areas and 96 rules), the acceptance criteria in the backlog, the drone and payment rules we read, and the problems found when we tried the live system ourselves in December. We did not run formal interviews with outside drone companies; this is a limit of the project and is listed in Section 8.4.')
    d.p('Six kinds of users work with the system:')
    d.bl(['**1. Visitor:** reads services, prices and guides, and can start a support chat without an account.',
          '**2. Customer:** draws the flight area, orders, pays by bank QR code, follows the flight, downloads the files, accepts or disputes the result, and chooses where a refund goes.',
          '**3. Partner (fleet owner):** submits legal papers, registers drones and pilots, publishes services, accepts orders, hands over results and withdraws earnings.',
          '**4. Dispatcher:** confirms or rejects missions, assigns station, drone, pilot and equipment, and verifies flight permits.',
          '**5. Pilot or technician:** signs the pre-flight checklist, starts and completes the flight, uploads the results, and opens or closes repair orders.',
          '**6. System administrator:** approves partners and listings, manages permissions, airspace zones, refunds, payouts, storage and settings, and reads the audit log.'])
    d.p('In the code there are four role templates (administrator, commander, operator, pilot/customer) with 58 permissions. A permission can also be given to or taken from a single account. Partner rights come from owning a verified partner profile and not from a role.')
    d.table('areas', 'Functional Requirements in 16 Business Areas', ['Code', 'Business Area', 'What the User Can Do'], [
        ['M01', 'Identity and sign-in', 'Register, sign in with password, Google or Apple, reset a password, turn on two-step login, delete the account'],
        ['M02', 'Roles and permissions', 'Edit four role templates, give or remove one permission for one person, end sessions'],
        ['M03', 'Fleet, stations and stock', 'Register drones with certificate and weight, place them at stations, count, reserve and move equipment'],
        ['M04', 'Missions and dispatch', 'Draw an area, order, confirm, assign crew, start, complete, hand over'],
        ['M05', 'Flight data and simulation', 'Watch a flight on the map, rehearse a mission with a 3D model, replay the path'],
        ['M06', 'Search and rescue support', 'Search plan and rescue records through the API and the mobile app (see Section 8.4)'],
        ['M07', 'Airspace and permits', 'See 27 zones, block prohibited areas, submit and verify a flight permit'],
        ['M08', 'Flight weather', 'GO, CAUTION or NO-GO score, wind at 80 m and 120 m, best hours to fly'],
        ['M09', 'Maintenance', 'Service calendar, repair orders with parts and cost, drone locked while in repair'],
        ['M10', 'Training', 'Safety lessons with text, video and files, progress for each learner'],
        ['M11', 'Partner market', 'Partner verification with 8 document types, listings, orders, reviews'],
        ['M12', 'Payment and escrow', 'Bank QR payment, held money, wallet, payout, refund, PDF receipt'],
        ['M13', 'Files', 'Upload with a signed link, private and public files, two storage providers'],
        ['M14', 'Notifications', 'Nine groups, in-app, pop-up, phone push and email; two safety groups cannot be turned off'],
        ['M15', 'Support chat and languages', 'Chat with sent, delivered and seen states; Vietnamese, English and Japanese'],
        ['M16', 'Reports, alerts and audit', 'Dashboards, alert centre, webhooks, audit log, connection for AI clients (MCP)']],
        [794, 2608, 5669], 'Business Analysis v4.0 and the running system (December 2026).', 'cll')
    d.h2('2.2. Non-Functional & Business Rules')
    d.p('Table {T:nfr} gives each quality goal with the way we check it. A goal without a check is only a wish, so every row has one.')
    d.table('nfr', 'Non-Functional Requirements and How They Are Checked', ['Quality', 'Requirement', 'How It Is Checked'], [
        ['Security', 'Passwords hashed with BCrypt. Bank accounts, tax numbers and document numbers encrypted with AES-256-GCM. HttpOnly cookies and a CSRF token.', 'Access tests on the API; live check LV-16 reads the encrypted value in the database'],
        ['Privacy', 'A user sees only their own missions, files and invoices. Private files open only through a signed link.', 'Tests for each role; live checks LV-10 and LV-11'],
        ['Correct money', 'A bank message is counted once. Every wallet change has a ledger line with the new balance.', 'Payment and concurrency tests on PostgreSQL; live checks LV-01 to LV-03'],
        ['Flight safety', 'No order inside a prohibited zone. No take-off without a verified permit, a signed checklist and acceptable weather.', 'Rule tests and live checks LV-05, LV-08, LV-09'],
        ['Performance', 'Lists are paged and foreign keys are indexed (265 indexes). Java virtual threads and a pool of 40 connections.', 'Load probe in the browser suite; load script in `deploy/load`'],
        ['Usability', 'Works from 320 px wide to desktop. Required fields have a red star, optional fields say so.', 'Screen tests on form markers and layout; browser suite'],
        ['Languages', 'Vietnamese, English and Japanese with the same keys.', 'A contract test fails when a key is missing in one language'],
        ['Maintainability', 'Each web component stays under 300 lines. 238 shared files are the same in three portals.', '`check-architecture.mjs` and `sync-web-shared.mjs --check` on every push'],
        ['Recovery', 'Daily database dump, dump before each release, old images kept for rollback.', 'Restore and rollback steps in the runner script; release log']],
        [1757, 4026, 3288], f'{SRC}, quality rules and CI configuration (December 2026).')
    d.p('The business analysis lists 96 rules. Table {T:rules} shows the 16 that matter most for safety and money. The numbers are the original rule numbers.')
    d.table('rules', 'Key Business Rules', ['Rule ID', 'Domain', 'What the System Enforces'], [
        ['BR-07', 'Permissions', 'Every action is checked on the server against the 58 permission codes. Hiding a button is not a check.'],
        ['BR-09', 'Admin recovery', 'The last active account that can manage users and permissions cannot be demoted or locked.'],
        ['BR-10', 'Owner isolation', 'A customer or partner cannot open a mission, invoice, project or file of someone else.'],
        ['BR-16', 'Stock', 'Reserved quantity can never exceed the stock. Reservation locks the stock row.'],
        ['BR-20', 'Dispatch', 'One drone or one pilot cannot be booked for two missions that overlap in time.'],
        ['BR-24', 'Release', 'When a mission is cancelled, rejected, failed or completed, its drone and reserved equipment are freed.'],
        ['BR-38', 'Airspace', 'An area that touches a prohibited zone is refused when the order is created.'],
        ['BR-39*', 'Permit', 'Since V83 every flight needs a verified permit that covers its time and height. Only a rescue flight approved by staff is exempt.'],
        ['BR-45', 'Weather', 'If weather data is missing the answer is UNAVAILABLE. The system never guesses GO.'],
        ['BR-48', 'Maintenance', 'Starting a repair order takes the drone out of the dispatch list.'],
        ['BR-58', 'Partner', 'Only a verified partner can publish a service. If a required paper is rejected later, the listings are paused.'],
        ['BR-65', 'Payment', 'A bank transaction code is processed once; a repeated message is ignored.'],
        ['BR-66', 'Fee', 'The platform fee is fixed on the invoice and shown as its own amount in the ledger.'],
        ['BR-68', 'Payout', 'A partner can withdraw only the available balance, never the held money.'],
        ['BR-79', 'Notifications', 'The rescue and airspace groups are always on.'],
        ['BR-90', 'Audit', 'The application offers no way to change or delete an audit record.']],
        [1020, 1701, 6350], 'Business Analysis v4.0, Chapter 4. * Rule changed by migration V83 (25 December 2026).', 'cll')
    d.h2('2.3. Use-Case Diagram & Specs')
    d.fig('uc1', FIG/'usecase1.png', 'System Use-Case Diagram across Six Actors', f'{SRC}, requirement analysis (December 2026).', 'Use-case diagram with visitor, customer and partner on the left and dispatcher, pilot and administrator on the right')
    d.p('Figure {F:uc1} separates outside users from staff. The four use cases in the middle are not started by a person. They run every time one of the connected use cases runs, so a customer cannot skip the airspace check and a pilot cannot skip the weather check.')
    d.fig('uc2', FIG/'usecase2.png', 'Partner Onboarding and Order Fulfilment Use Cases', f'{SRC}, requirement analysis (December 2026).', 'Use-case diagram of the partner and administrator')
    d.p('Figure {F:uc2} shows why the partner side needs the administrator at three points: papers, listing and money. Each of them ends in a record that can be checked later. Table {T:ucs} specifies ten use cases in detail.')
    d.table('ucs', 'Representative Use-Case Specifications', ['ID', 'Use Case & Actor', 'Precondition', 'Main Flow & Result', 'Exceptions'], [
        ['UC01', 'Sign in with two-step login (all users)', 'Active account', 'Enter password, enter the 6-digit code, receive cookies, open the page for the role', 'Wrong code; too many tries; locked account'],
        ['UC02', 'Order a flight (customer)', 'Signed in; hours left in the plan', 'Choose service, draw area, choose height 30 to 120 m, image detail and time, send. Status PENDING_CONFIRMATION', 'Prohibited zone (400); no hours left (409)'],
        ['UC03', 'Dispatch a mission (dispatcher)', 'Mission CONFIRMED', 'Read the suggested resources, assign station, drone, pilot and equipment, mark READY', 'Resource busy (409); wrong station'],
        ['UC04', 'Verify a flight permit (dispatcher)', 'Permit number, authority and dates submitted', 'Compare with the plan, approve or reject with a note', 'Dates or height do not cover the flight (409)'],
        ['UC05', 'Fly and hand over (pilot)', 'READY, permit VERIFIED, within 120 minutes of the start', 'Sign checklist, start, upload files, write the completion note', 'NO-GO weather; missing licence; too early (409)'],
        ['UC06', 'Pay by VietQR (customer)', 'Unpaid invoice', 'Scan the code, bank message arrives, invoice PAID, money HELD', 'Wrong secret (401); repeated message ignored'],
        ['UC07', 'Accept or dispute (customer)', 'Mission COMPLETED', 'Accept and review: money released to the partner. Dispute: money frozen until a ruling', 'No answer: released after 7 days'],
        ['UC08', 'Get a refund (customer, administrator)', 'Paid order cancelled before the flight, failed, or dispute won', 'Refund of 100% opened, customer picks an account, administrator transfers and records the reference', 'Account changed meanwhile (409)'],
        ['UC09', 'Verify a partner (administrator)', 'Profile sent for review', 'Open each file, set expiry date, approve or reject, verify the partner', 'Missing file; own profile cannot be approved'],
        ['UC10', 'Repair a drone (technician)', 'Drone not in flight', 'Open the order, add parts and cost, start, inspect, complete. Drone AVAILABLE again', 'Inspection failed: the order stays open']],
        [737, 1814, 1701, 3005, 1814], 'Business Analysis v4.0, checked against the source code (December 2026).', 'cllll')

    # ------------------------------------------------------------------ 3
    d.h1('3. DATABASE')
    d.h2('3.1. Normalization, Validation & Security')
    d.p('The database is PostgreSQL 16. It has 84 application tables, 108 foreign keys, 98 unique constraints, 22 check constraints and 265 indexes. We counted these on a new database after running all 86 migrations. Hibernate only validates the schema at start-up and never changes it, so a difference between code and database stops the server instead of going unnoticed.')
    d.bl(['**First normal form:** repeated groups have their own tables. Repair parts are in `repair_materials`, reserved equipment in `mission_equipment_reservations`, lesson slides in `training_lesson_slides`.',
          '**Second normal form:** many-to-many links are separate tables such as `role_template_permissions`, `user_permissions` and `mission_media`.',
          '**Third normal form:** a mission stores the key of the customer, drone, station and listing, not their names. There are three planned exceptions. The unit price on a mission, the fee on an invoice and the bank account on a refund are copied on purpose, because later price or account changes must not change a finished deal.',
          '**Stored as JSON:** the flight plan and zone shapes are kept as text in GeoJSON-like form. They are always read as a whole and never searched by a part.'])
    d.p('**Validation** happens three times: in the form (Zod), in the API (Jakarta Bean Validation and service rules) and in the database (NOT NULL, UNIQUE, CHECK and foreign keys). Only the last two protect the data; the first one helps the user.', 454)
    d.p('**Security of stored data.** Passwords are BCrypt hashes. Tax numbers, bank account numbers, document numbers, two-step secrets and outside API keys are encrypted with AES-256-GCM. The value in the database starts with `AES256GCM::v1::`, which allows a later change of key or method. Device keys and AI client keys are stored only as a hash.', 454)
    d.p('**Concurrency.** Rows that two people may change at once use a row lock (`SELECT ... FOR UPDATE`), for example drones, stock, wallets, invoices and refresh tokens. Missions, stock and repair orders also have a `version` column, so an old browser tab cannot overwrite newer data.', 454)
    d.h2('3.2. ERD & Database Diagrams')
    d.p('The schema is too large for one readable page, so it is split into five diagrams. The script that draws them reads the columns and foreign keys from the live database. A dot marks the table that holds the foreign key and an arrow points to the parent (many to one). Some less important columns are left out.')
    N = 'Generated from the PostgreSQL 16 schema after migration V86 (December 2026).'
    d.fig('erd1', FIG/'erd1.png', 'ERD Part 1 — Identity, Sessions, Permissions and Audit', N, 'Entity-relationship diagram of users, tokens, roles and permissions')
    d.p('In Figure {F:erd1} a person’s final permissions are the ones in their role template, plus the ones granted and minus the ones removed in `user_permissions`. The audit log has no foreign key to `users` on purpose: the record must stay when an account is deleted, so it also stores the user name as text.')
    d.fig('erd2', FIG/'erd2.png', 'ERD Part 2 — Missions, Fleet, Inventory and Maintenance', N, 'Entity-relationship diagram of missions, drones, stations and stock')
    d.p('Figure {F:erd2} is the operational core. The mission row holds the current state, and `mission_events` holds the history: who did what, from which status to which. Permit data is part of the mission because the law ties a permit to one flight and one place.')
    d.fig('erd3', FIG/'erd3.png', 'ERD Part 3 — Partners, Listings, Projects and Offers', N, 'Entity-relationship diagram of partner profiles and listings')
    d.p('Figure {F:erd3} shows the partner market. Pilot licences have a class and an expiry date, and documents have an expiry date. A job at 08:00 every day reads these dates and warns the partner. A project groups several orders and can repeat a service weekly or monthly.')
    d.fig('erd4', FIG/'erd4.png', 'ERD Part 4 — Invoices, Escrow, Refunds and Wallets', N, 'Entity-relationship diagram of invoices, payments, wallets and refunds')
    d.p('In Figure {F:erd4} the invoice is the centre of all money. `transaction_code` is unique, so the database itself refuses a second booking of the same bank transfer. The outbox table stores events in the same transaction as the payment, and a job delivers them later. A crash between the two steps therefore loses nothing.')
    d.fig('erd5', FIG/'erd5.png', 'ERD Part 5 — Files, Training, Support, Notifications and Airspace', N, 'Entity-relationship diagram of supporting domains')
    d.p('Figure {F:erd5} covers the supporting areas. A file is first recorded as not confirmed. If the upload is not confirmed in time, a cleaning job deletes the object from storage. Airspace zones have start and end dates, so a temporary restriction ends by itself.')
    d.h2('3.3. Schema Directory & Migrations')
    d.table('dir', 'Database Domain Directory (84 Tables)', ['Domain Group', 'Main Tables', 'Integrity & Security Controls'], [
        ['1. Identity and access', 'users, refresh_tokens, auth_otp_tokens, auth_session_revocations, invalidated_tokens, permissions, role_templates, role_template_permissions, user_permissions, audit_logs', 'Unique user name and email; codes stored as hashes with an end time; tokens rotated under a lock'],
        ['2. Fleet and stock', 'uavs, uav_stations, uav_status_history, uav_telemetry, equipment, inventory_movements, device_api_keys', 'Unique serial number; version column on stock; movement request ID stops double clicks'],
        ['3. Missions', 'missions, mission_events, mission_media, mission_preflight_logs, mission_equipment_reservations, mission_reviews, saved_flight_sites, simulation_run_logs', 'Mission code from a database sequence; one review per mission; version column'],
        ['4. Maintenance', 'maintenance_schedules, repair_orders, repair_materials', 'Version column; decimal amounts kept exactly'],
        ['5. Safety', 'airspace_zones, weather_observations_cache, weather_provider_settings, sar_missions, ai_tasks, ai_detections', 'Unique zone code; zone dates; provider key encrypted'],
        ['6. Partner market', 'provider_profiles, provider_documents, provider_pilots, marketplace_listings, mission_bids, projects, project_subscriptions, uav_services', 'Encrypted document numbers; unique web address of a listing; expiry dates'],
        ['7. Money', 'invoices, payment_transactions, customer_refunds, user_bank_accounts, provider_wallets, wallet_transactions, provider_payouts, service_plans, user_quotas, financial_outbox_events, mission_billing_jobs', 'Unique transaction code; one refund per invoice; ledger with balance after each entry'],
        ['8. Files and training', 'media_assets, storage_drive_nodes, storage_drive_objects, training_documents, training_lessons, training_assets, training_lesson_progress', 'Private by default; signed links; encrypted storage credentials'],
        ['9. Communication', 'notifications, notification_module_policies, user_notification_preferences, push_device_tokens, support_threads, support_messages, support_quick_replies, assistant_conversations, assistant_messages', 'Two locked safety groups; secret visitor token for guest chats'],
        ['10. System', 'system_configurations, system_configuration_history, ui_translations, webhook_subscriptions, webhook_delivery_logs, mcp_api_keys, ai_router_settings, mail_otp_settings', 'Old and new value of each setting kept; webhook secrets can overlap during a change']],
        [1701, 4422, 2948], 'PostgreSQL 16 schema at migration V86 (December 2026). Main tables of each group; not every helper table is listed.')
    d.p('Migrations are numbered SQL files and are never edited after they reach the main branch. A script in CI refuses a repeated number, a number lower than the newest one, and demo data in a production migration. Table {T:mig} shows how the schema grew with the sprints.')
    d.table('mig', 'Database Schema Evolution (86 Migrations)', ['Stage', 'Sprint', 'Migrations', 'Main Changes'], [
        ['Foundation', 'Sprint 1', 'V1–V25', 'Users, drones, stations, stock, missions, notifications, billing, webhooks, repair orders, flight plan, telemetry, two-step login, training, payment settings'],
        ['Safety and portals', 'Sprint 2', 'V26–V52', 'Device keys, session control, permission registry, airspace zones, permits, weather, checklist, simulation, support chat, Apple sign-in, invoice cycle, partner profiles and listings'],
        ['Market', 'Sprint 3', 'V53–V55', 'Marketplace orders, escrow, wallets, payouts, offers, live marketplace settings'],
        ['Storage and alerts', 'Sprint 4', 'V56–V58', 'Google Drive storage pool, nine notification groups, delivered and seen states in chat'],
        ['Projects and languages', 'Sprint 5', 'V59–V67', 'Fee levels, invoice email, projects and repeated orders, query indexes, cleaned demo data'],
        ['Release 1.0.0', 'Sprint 6', 'V68–V77', 'Wider encrypted columns, neutralized demo accounts, encrypted document numbers, civil airports'],
        ['After release', 'Hardening', 'V78–V86', 'AI client keys, quota repair, wallet repair, permit and licence fields, lessons that match the rules, refunds and saved bank accounts']],
        [1701, 1134, 1247, 4989], '`backend/src/main/resources/db/migration` (December 2026).', 'lccl')
    d.h2('3.4. Class Diagram')
    d.fig('class', FIG/'class.png', 'UML Domain and Service Class Diagram', f'{SRC}, backend source code (December 2026).', 'Class diagram with eight entities and eight service interfaces')
    d.p('The backend has 82 entities; Figure {F:class} shows the eight that carry the main flow and the service interfaces that change them. Controllers depend only on interfaces, and an automated test fails if a controller uses a data-access class or an implementation directly. When a mission is cancelled, the lifecycle service calls the escrow service, which opens the refund. The three steps run in one transaction.')

    # ------------------------------------------------------------------ 4
    d.h1('4. DESIGN')
    d.h2('4.1. Web Sitemap, Wireframes & Usability')
    d.p('The web side has 143 pages in three separate applications behind one address (Figure {F:site}). We began with one application and split it on 25 October 2026, because builds had become slow and internal pages were too close to public ones.')
    d.fig('site', FIG/'sitemap.png', 'Hierarchical Sitemap of the Three Web Portals', 'Next.js routes in `customer`, `operations` and `admin` (December 2026).', 'Sitemap of the public site, customer, operations and admin portals')
    d.p('We did not keep paper wireframes. The team worked with clickable Next.js pages and corrected them after each review; the final screens are in Section 5.4. Five usability principles guided the design:')
    d.bl(['**Consistency.** One crimson, white and grey palette, one table component and one dialog style. A test scans the source for colours outside the palette.',
          '**Error prevention.** The map shows no-fly zones while the user draws. The height field offers only allowed values. Browser pop-up dialogs are forbidden by a test; the system uses its own confirm dialog.',
          '**Clear feedback.** An error message says what happened and what to do next, in the user’s language. When the server is down, the user sees a friendly drone page without an error code.',
          '**Less work.** Saved flight sites, saved bank accounts, copy of an old mission, and suggested flight hours mean that nothing has to be typed twice.',
          '**Accessibility.** Labels are tied to their inputs, tables can be used with the keyboard and dialogs close with Escape. We have not had an outside accessibility audit, so we do not claim a WCAG level.'])
    d.h2('4.2. Flowcharts & Activity Diagrams')
    d.fig('fa', FIG/'flow_book.png', 'Flowchart A — Booking, Dispatch and Take-off', f'{SRC}, process design (December 2026).', 'Flowchart from booking to acceptance')
    d.p('Figure {F:fa} follows one mission from the form to acceptance. The checks are spread over time for a reason. Airspace is checked when ordering, because a customer should not pay for an impossible flight. Weather is checked again at take-off, because a forecast from last week is worth little.')
    d.fig('fb', FIG/'flow_money.png', 'Flowchart B — Escrow Payment, Payout and Refund', f'{SRC}, process design (December 2026).', 'Flowchart of payment, escrow, payout and refund')
    d.p('Figure {F:fb} shows the money. If the customer does nothing after delivery, the money goes to the partner after seven days (a setting). Refund transfers are made by hand, because the bank service we use only reports incoming money. The system therefore records the reference number and refuses to use the same one twice.')
    d.fig('fc', FIG/'flow_kyc.png', 'Flowchart C — Partner Verification and Listing Approval', f'{SRC}, process design (December 2026).', 'Flowchart of partner verification')
    d.p('In Figure {F:fc} a partner cannot send the profile before all mandatory files are present, and an administrator cannot verify it before every required file is approved. A company needs seven papers and a single person five. The rule that nobody approves their own profile was added after our production audit found exactly that case.')
    d.h2('4.3. State Machines')
    d.fig('s1', FIG/'state_mission.png', 'State Machine 1 — Mission Lifecycle', '`MissionStatus` and lifecycle services (December 2026).', 'State machine of a mission')
    d.fig('s2', FIG/'state_money.png', 'State Machines 2 and 3 — Escrow and Partner Order', '`EscrowStatus` and `ProviderOrderStatus` (December 2026).', 'State machines of escrow and partner order')
    d.p('Figures {F:s1} and {F:s2} define the allowed steps. The states are kept in three separate fields because they answer different questions: how far is the work, where is the money, and what did the partner say. A mission can be COMPLETED while the money is still HELD.')
    d.h2('4.4. Sequence Diagrams')
    d.p('Figures {F:q1} to {F:q4} trace four features through browser, server and database. We chose the ones where timing matters, because these are the places where simple code fails.')
    d.fig('q1', FIG/'seq_login.png', 'Sequence Diagram 1 — Sign-in, Two-Step Check and Session Renewal', f'{SRC}, authentication design (December 2026).', 'Sequence diagram of login')
    d.p('The lower part of Figure {F:q1} fixes our first serious bug (BUG-S1-01). Several requests noticed the expired token together, each asked for a new one, and the second request made the first new token invalid. Now one renewal is shared by all waiting requests.')
    d.fig('q2', FIG/'seq_dispatch.png', 'Sequence Diagram 2 — Two Dispatchers Assign the Same Drone', '`MissionDispatchServiceImpl.assignUav` (December 2026).', 'Sequence diagram of a dispatch race')
    d.p('Figure {F:q2} shows a race for the same drone. The mission numbers come from the live check in Section 6.3, where six requests were sent at the same moment and exactly one succeeded.')
    d.fig('q3', FIG/'seq_pay.png', 'Sequence Diagram 3 — VietQR Payment and Webhook', '`SepayWebhookOperations` (December 2026).', 'Sequence diagram of payment')
    d.p('In Figure {F:q3} the repeated message gets the answer 200 and not an error. A bank service that receives an error sends the message again and again, so a polite “already done” is the correct reply.')
    d.fig('q4', FIG/'seq_refund.png', 'Sequence Diagram 4 — Paid Order Cancelled and Refunded', '`CustomerRefundServiceImpl` (December 2026).', 'Sequence diagram of refund')
    d.p('The last steps of Figure {F:q4} protect against a small but costly race: the administrator reads account A and transfers the money, while the customer changes the refund to account B. The administrator must send the number that was really paid, and the server compares it.')
    d.h2('4.5. System Architecture & CI/CD')
    d.fig('arch', FIG/'arch.png', 'System Architecture, Release Pipeline and Backup', f'{SRC}, deployment files and workflows (December 2026).', 'Architecture and release pipeline')
    d.p('Production runs on one Linux server with five containers (Figure {F:arch}). Nginx ends HTTPS and sends each path to the right portal. Only the backend can reach the database. Every push to the main branch runs four groups of checks and builds one image per commit. The release itself is done by hand from a written recipe: dump the database, copy the source, build one service at a time, start the backend first, then check that all containers are healthy. The backend needs about 47 seconds to restart, and visitors see an upgrade page in that time.')
