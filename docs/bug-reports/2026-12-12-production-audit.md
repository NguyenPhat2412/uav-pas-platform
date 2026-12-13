# Báo cáo bug production — 12/12/2026

Phạm vi: uav.all1.vn (cổng customer, admin, operations), api.uav.all1.vn, app mobile (code), backend (code).
Cách làm: đọc code; crawl 108 trang trên production bằng tài khoản admin (chỉ xem, không bấm duyệt/xoá/gửi); gọi API chỉ-đọc; xem trạng thái container trên VPS (chỉ đọc).

Mức độ: **P0** = mất tiền / an toàn bay / bảo mật; **P1** = sai nghiệp vụ, chặn người dùng; **P2** = sai hiển thị, dữ liệu, UX; **P3** = nhỏ.
"Xác nhận" = đã thấy trên production hoặc đọc rõ trong code. "Cần thử" = suy ra từ code, chưa tái hiện.

Tổng cộng: **83 bug** (66 trên production + 17 khi bấm thử trên localhost). Chưa đủ 100 — chỉ ghi lỗi có bằng chứng, không độn số.

---

## A. Hồ sơ đối tác / KYC (customer → admin → operations → mobile)

| # | Mức | Nơi | Bug | Bằng chứng |
|---|---|---|---|---|
| 1 | P1 | Mobile | App chỉ cho chọn **ảnh** khi nộp giấy tờ KYC, không chọn được PDF/tài liệu. Backend và web đều đã nhận PDF ≤25 MB. Các giấy tờ thường là PDF (Phụ lục biểu phí, hồ sơ thuế) không nộp được từ app. | [ProviderKycDocumentsCard.tsx:81](../../mobile/src/components/marketplace/provider/ProviderKycDocumentsCard.tsx#L81) `mediaTypes: ['images']`; app chưa cài `expo-document-picker` |
| 2 | P0 | Backend | Nút "Gửi duyệt hồ sơ" ở cả 3 client gọi `PUT /provider/me` với `submitForReview=true`. Đường này chuyển sang `PENDING_REVIEW` **mà không kiểm tra giấy tờ bắt buộc** (chỉ endpoint `submit` riêng mới kiểm tra). Đối tác gửi duyệt được khi chưa có giấy tờ nào. | [MarketplaceProviderOperations.java:82](../../backend/src/main/java/com/uav/platform/service/impl/MarketplaceProviderOperations.java#L82) |
| 3 | P0 | Backend + Prod | Admin bấm "Xác minh" thì backend không kiểm tra đã đủ giấy tờ bắt buộc chưa. **Trên prod, cả 6/6 đối tác "Đã xác minh" đều chỉ có 6/7 giấy tờ bắt buộc (thiếu CCCD).** | [MarketplaceAdminServiceImpl.java:202](../../backend/src/main/java/com/uav/platform/service/impl/MarketplaceAdminServiceImpl.java#L202); trang /admin/marketplace/providers |
| 4 | P1 | Backend | Khi "Xác minh", mọi giấy tờ PENDING tự chuyển APPROVED mà admin không duyệt từng cái; ghi chú chung của hồ sơ bị chép vào ghi chú mọi giấy tờ. | như trên, dòng 207-214 |
| 5 | P1 | Backend | `moderateProvider` không kiểm tra luồng trạng thái: đi được từ trạng thái bất kỳ sang bất kỳ (VERIFIED → DRAFT, REJECTED → VERIFIED…). | [MarketplaceAdminServiceImpl.java:197](../../backend/src/main/java/com/uav/platform/service/impl/MarketplaceAdminServiceImpl.java#L197) |
| 6 | P0 | Backend | Đối tác đã VERIFIED vẫn sửa được **tài khoản ngân hàng**, loại hình, MST mà không cần duyệt lại, trạng thái vẫn VERIFIED. Lệnh rút tiền lấy STK tại lúc rút, nên chiếm được tài khoản là rút tiền về STK khác. | [MarketplaceProviderOperations.java:70-85](../../backend/src/main/java/com/uav/platform/service/impl/MarketplaceProviderOperations.java#L70) |
| 7 | P1 | Backend | Đối tác bị REJECTED / chuyển về PENDING vẫn giữ tin đăng PUBLISHED trên sàn (chỉ SUSPENDED mới tạm dừng tin). API public cũng không lọc theo trạng thái đối tác. | MarketplaceAdminServiceImpl.java:216; MarketplaceCatalogServiceImpl.java:51-62 |
| 8 | P0 | Prod | Tài khoản admin `masterrio2412` vừa là đối tác "Đội bay miền bắc" vừa **tự duyệt chính mình** ("Duyệt bởi masterrio2412"). Không có chặn tự duyệt. | Drawer hồ sơ đối tác trên /admin/marketplace/providers |
| 9 | P1 | Prod | 42 giấy tờ đã APPROVED của cả 6 đối tác **không có tệp và không có link** (không `mediaAssetId`, không `fileUrl`). Admin không có gì để xem. | `GET /admin/marketplace/providers` |
| 10 | P1 | Prod | "Đội bay miền bắc" đã xác minh nhưng chưa có thông tin ngân hàng; khi xác minh không kiểm tra, sau này rút tiền sẽ lỗi. | như trên (`bank=false`) |
| 11 | P1 | Admin | Bảng kiểm giấy tờ ở admin đếm cả giấy tờ **bị từ chối** là "đã nộp", còn backend loại REJECTED ra, nên admin thấy "đủ" trong khi backend báo thiếu. | [provider-verification-checklist.ts:188](../../admin/src/forms/provider-verification-checklist.ts#L188) |
| 12 | P1 | Backend | Khi đính kèm tệp vào giấy tờ, backend không kiểm tra tệp có thuộc loại `PROVIDER_DOCUMENT` không, cũng không chặn một tệp gắn vào nhiều giấy tờ. Xoá 1 giấy tờ thì xoá luôn tệp mà giấy tờ kia đang dùng. | [ProviderOnboardingAndWalletOperations.java:194](../../backend/src/main/java/com/uav/platform/service/impl/ProviderOnboardingAndWalletOperations.java#L194), :230 |
| 13 | P0 | Backend | Số CCCD/hộ chiếu trong `ProviderDocument.documentNumber` lưu **dạng thô**, trong khi UI ghi "dữ liệu định danh được mã hoá" (các trường khác của hồ sơ thì có mã hoá AES). | [ProviderDocument.java:39](../../backend/src/main/java/com/uav/platform/entity/ProviderDocument.java#L39) |
| 14 | P2 | Backend/UI | "Bước 5 · Giám sát hiệu lực giấy phép, bảo hiểm; tạm khoá nếu hết hạn" nhưng giấy tờ không có ngày hết hạn, cũng không có job theo dõi. | entity ProviderDocument |
| 15 | P2 | Admin/Ops | Copy lệch nhau: "đủ bộ giấy tờ (8 hạng mục)" trong khi doanh nghiệp cần 7, cá nhân cần 5; "Hoàn tất 3 bước" nhưng stepper có 5 bước; trang đối tác đã xác minh hiện "Giấy tờ bắt buộc 6/7" cạnh dòng "đủ điều kiện nhận đơn". | /admin/marketplace/providers, /operations/provider/onboarding |
| 16 | P2 | Admin | Đối tác "Đã xác minh" vẫn hiện "Bước 3/5"; nút "Duyệt xác minh" vẫn hiện cho hồ sơ đã xác minh. | /admin/marketplace/providers |
| 17 | P2 | Ops/Customer | "Mã số thuế / CCCD" là trường **tuỳ chọn** trong form KYC. | /operations/provider/onboarding |
| 18 | P2 | Mobile | Danh sách giấy tờ hiện mã thô `PILOT_CERTIFICATE · PENDING` thay vì nhãn tiếng Việt. | ProviderKycDocumentsCard.tsx (đoạn render `doc.documentType · doc.status`) |
| 19 | P1 | Mobile | Không hiện lý do admin từ chối giấy tờ (`reviewerNote`), đối tác không biết phải sửa gì. Web thì có hiện. | ProviderKycDocumentsCard.tsx |
| 20 | P2 | Mobile | Nút "Xoá" vẫn hiện với giấy tờ đã duyệt, bấm vào thì backend trả 409 `DOCUMENT_LOCKED`. | ProviderKycDocumentsCard.tsx + ProviderOnboardingAndWalletOperations.java:227 |
| 21 | P2 | Mobile | Xoá giấy tờ, tin đăng, UAV, kỹ sư chỉ cần **1 chạm, không hỏi xác nhận**. Web operations cũng vậy với tin đăng, UAV, kỹ sư. | ProviderListingsScreen.tsx:317, ProviderFleetScreen, ProviderPilotsScreen; operations ProviderListingGrid/FleetView/PilotsView |
| 22 | P2 | Mobile (cần thử) | Ảnh HEIC chụp từ iPhone có thể bị backend trả lỗi "chỉ chấp nhận JPG/PNG/WebP/PDF". | ProviderDocumentMediaServiceImpl.java:45 |
| 23 | P3 | Mobile | Chuỗi xin quyền thư viện ảnh trên iOS chỉ nói "ảnh đại diện, ảnh hiện trường", không nhắc giấy tờ KYC (rủi ro App Review 5.1.1). | mobile/app.json plugin expo-image-picker |

## B. Gian hàng / tin đăng dịch vụ

| # | Mức | Nơi | Bug | Bằng chứng |
|---|---|---|---|---|
| 24 | P1 | Tất cả | Tin đăng **không đính kèm được tệp** (không gallery, không PDF thông số/chứng chỉ). Backend chỉ có `coverImageUrl` dạng text; web bắt dán URL ảnh. | MarketplaceListingUpsertRequest.java; ProviderListingForm.tsx:54 |
| 25 | P1 | Mobile | Form tin đăng trên mobile thiếu: ảnh bìa, mô tả, tỉnh/khu vực, bán kính, SLA, danh mục dịch vụ. | ProviderListingsScreen.tsx:214-280 |
| 26 | P0 | Backend | Sửa tin **đang PUBLISHED** thì thay đổi (giá, tiêu đề, mô tả) **lên sàn ngay, không qua kiểm duyệt**. | [ProviderCatalogAndFleetOperations.java:89](../../backend/src/main/java/com/uav/platform/service/impl/ProviderCatalogAndFleetOperations.java#L89) |
| 27 | P2 | Mobile | Mobile luôn gửi `submitForReview: true`, không có lưu nháp; mọi lần sửa đều gửi duyệt lại. | ProviderListingsScreen.tsx:91, :129 |
| 28 | P1 | Backend | Admin kiểm duyệt tin không có ràng buộc trạng thái: đăng (PUBLISHED) được cả tin DRAFT mà đối tác chưa gửi duyệt. | [MarketplaceAdminServiceImpl.java:276](../../backend/src/main/java/com/uav/platform/service/impl/MarketplaceAdminServiceImpl.java#L276) |
| 29 | P1 | Backend | Xoá tin đăng không kiểm tra đơn hàng đang mở của tin đó. | MarketplaceProviderFleetServiceImpl.java:225 |
| 30 | P2 | Mobile | Nút "Xem trước" tin chưa đăng gọi API public (chỉ trả tin PUBLISHED), nên tin nháp/chờ duyệt báo 404. | ProviderListingsScreen.tsx:312 |
| 31 | P2 | Backend | Thông báo gửi đối tác hiện enum thô: "Trạng thái mới: PUBLISHED", "Trạng thái hồ sơ …: VERIFIED". | MarketplaceAdminServiceImpl.java:292 |
| 32 | P1 | Prod | Đánh giá như giả: tin "Thuê UAV khảo sát kèm tổ lái" hiện 4.95★ (16 đánh giá), 30 lượt đặt, nhưng `reviews: []`, tin tạo ngày 05/12. Trang chủ hiện "5.0 (18)", "4.9 (22)"… | `GET /public/marketplace/listings/thue-uav-khao-sat-kem-to-lai` |
| 33 | P2 | Backend | `bookingCount` (+1) tăng ngay khi khách tạo đơn, kể cả đơn bị huỷ, nên số "lượt đặt" bị thổi phồng. | [MissionLifecycleOperations.java:92](../../backend/src/main/java/com/uav/platform/service/impl/MissionLifecycleOperations.java#L92) |
| 34 | P2 | Prod | 4 tin "official" có tiêu đề tiếng Anh trên site tiếng Việt: "Data Collection", "Area Inspection", "Aerial Video Recording", "Basic UAV Rental". | API public listings |
| 35 | P2 | Prod | Dữ liệu demo đang chạy thật: slug `…-minh-hoa`, trang chủ "Theo dõi ví minh hoạ", admin hiện "Chuẩn 10.0% minh hoạ", thống kê sàn trả `illustrativeGrossRevenueVnd` kèm chữ "minh hoạ trên nền tảng demo". | trang chủ; /admin/marketplace/stats |
| 36 | P3 | Customer/Mobile | Trang gian hàng đối tác `/providers/[slug]` vẫn tồn tại (web trả 200), nhưng backend luôn trả 404 `PROVIDER_ANONYMIZED`, nên trang chết. | MarketplaceCatalogServiceImpl.java:97 |

## C. Đơn hàng, ký quỹ, thanh toán, rút tiền

| # | Mức | Nơi | Bug | Bằng chứng |
|---|---|---|---|---|
| 37 | P0 | Backend | **An toàn bay:** đội bay bấm "Bắt đầu" ở luồng marketplace (`startOrder`) **không kiểm tra vùng trời (airspace), khung giờ bay, cổng thời tiết NO-GO**. Luồng operations thì có kiểm tra. | [ProviderOrderExecutionOperations.java:185](../../backend/src/main/java/com/uav/platform/service/impl/ProviderOrderExecutionOperations.java#L185) so với MissionLifecycleServiceImpl.start |
| 38 | P0 | Prod/Backend | Cổng **thanh toán chuyển khoản chưa cấu hình** trên prod ("Chưa có tài khoản nhận"), nên khách không nạp ký quỹ được. | /admin/system-health: "Thanh toán chuyển khoản · Suy giảm · NOT_CONFIGURED" |
| 39 | P0 | Backend | Mặc định `marketplace.require_escrow_before_start=false`: đội bay bay và bàn giao được khi khách **chưa trả tiền**. | ProviderOrderExecutionOperations.java:199 |
| 40 | P0 | Backend | Đội bay "từ chối" được cả đơn đang CONFIRMED/READY/**IN_PROGRESS**. Khi đó đơn quay về hàng chờ nhưng UAV kẹt ở `IN_USE`, kỹ sư kẹt `IN_FLIGHT`, mô phỏng vẫn chạy, và hoá đơn ký quỹ vẫn gắn với đội bay cũ, nên tiền có thể giải ngân nhầm đội. | [MarketplaceProviderOperations.java:132-165](../../backend/src/main/java/com/uav/platform/service/impl/MarketplaceProviderOperations.java#L132) |
| 41 | P1 | Backend | "Hoàn thành bàn giao" được phép ngay từ CONFIRMED/READY, tức là chưa bay lần nào. | MarketplaceProviderOperations.java:175 |
| 42 | P1 | Backend | Đơn thật vẫn tự chạy **mô phỏng bay** khi bắt đầu; sự kiện ghi "(mô phỏng)"; khách được báo "theo dõi trực tiếp trên bản đồ" nhưng đang xem telemetry giả. | ProviderOrderExecutionOperations.java:220 |
| 43 | P1 | Backend | Tiền đặt cọc thiết bị chỉ được ghi vào ghi chú hoá đơn, **không bao giờ thu**. | [MarketplaceEscrowServiceImpl.java:165](../../backend/src/main/java/com/uav/platform/service/impl/MarketplaceEscrowServiceImpl.java) |
| 44 | P1 | Backend | Trang chủ hứa "Bảo vệ ký quỹ 7 ngày" nhưng không có job tự giải ngân. Khách không nghiệm thu thì tiền đội bay bị giữ mãi. | chỉ có 8 `@Scheduled`, không có job escrow |
| 45 | P1 | Backend (cần thử) | Huỷ hoặc thất bại sau khi đã trả tiền: escrow đổi sang REFUNDED nhưng hoá đơn vẫn PAID và không có giao dịch hoàn tiền cho khách. | MarketplaceEscrowServiceImpl.java:324 |
| 46 | P0 | Backend | Nghiệm thu thiếu trường `deliverablesAccepted` thì mặc định là **đồng ý**, nên giải ngân tiền. | [MissionExtendedWorkflowServiceImpl.java:352](../../backend/src/main/java/com/uav/platform/service/impl/MissionExtendedWorkflowServiceImpl.java#L352) |
| 47 | P1 | Backend | Admin có `USER_MANAGE` viết được đánh giá thay khách: điểm sao tính như của khách, và giải ngân ký quỹ. | MissionExtendedWorkflowServiceImpl.java (upsertReview) |
| 48 | P2 | Backend | Đánh giá sửa được không giới hạn, kể cả sau khi đã giải ngân, nên điểm sao bị thao túng. | như trên |
| 49 | P2 | Backend | Timeline đơn có câu tiếng Anh: "Customer handover rated 5/5". | MissionExtendedWorkflowServiceImpl.java:398 |
| 50 | P1 | Backend | Giá tính theo ha (`PER_HECTARE`) lấy số đơn vị khách tự nhập, không gắn với diện tích vùng bay đã vẽ. `bookingUnits` cũng không có giới hạn trên. | MissionCreateRequest.java:43; MissionLifecycleOperations.java:85 |
| 51 | P2 | Backend | Mã UNC khi duyệt rút tiền không bị chặn trùng; từ chối rút tiền không bắt buộc ghi lý do. | MarketplaceAdminServiceImpl.processPayout |
| 52 | P1 | Backend | Kỹ sư bay: số chứng chỉ là trường tuỳ chọn, không có ngày hết hạn; kỹ sư không có chứng chỉ vẫn được giao bay. | ProviderPilotUpsertRequest.java |
| 53 | P1 | Prod | Đơn #33, 34, 36, 37 ở trạng thái **CONFIRMED** nhưng chưa có đội bay (`PENDING_DISPATCH`), chưa có hoá đơn (`NOT_REQUESTED`). | `GET /missions` |
| 54 | P1 | Prod | Đơn có lịch bay 06/12 (đã qua 6 ngày) vẫn chờ xác nhận/điều phối; đơn #1 lịch 22/11 vẫn treo. Không có cơ chế tự hết hạn đơn quá hạn. | `GET /missions` |

## D. Giao diện admin / operations / customer

| # | Mức | Nơi | Bug | Bằng chứng |
|---|---|---|---|---|
| 55 | P2 | Admin | /admin/security/secrets hiện **key dịch thô**: thiếu `names.app_crypto_aes_secret`, `names.app_storage_signing_secret`, `rotation.items.cryptoAes`, `rotation.items.storageSigning`. | admin/src/messages/sections/adminSecurity/*.json |
| 56 | P2 | Operations | /operations/missions/35 hiện enum thô: `NOT_REQUIRED`, `AREA_INSPECTION`, `QUADCOPTER_GNSS`. | crawl |
| 57 | P3 | Customer/Ops | Trang hồ sơ cá nhân liệt kê mã quyền thô (`AUDIT_VIEW`, `INVENTORY_STOCK_IN`, `PAYOUT_MANAGE`…). | /customer/profile, /operations/profile |
| 58 | P3 | Admin | /admin/services hiện mã loại dịch vụ thô (`AERIAL_RECORDING`, `UAV_RENTAL`…). | crawl |
| 59 | P1 | Prod | **Email hệ thống đang tắt** (`APP_MAIL_ENABLED=false`): không có email xác minh, đặt lại mật khẩu, thông báo đơn/hoá đơn. | /admin/system-health |
| 60 | P3 | Backend | API thống kê trả trùng trường `pendingProviderCount` / `pendingProvidersCount`. | `GET /admin/marketplace/stats` |
| 61 | P2 | Code | Luồng đối tác bị **nhân bản 3 nơi**: `customer/…/provider/*`, `operations/…/provider/*`, và mobile. Các bản đã lệch nhau (mobile chỉ có ảnh, form thiếu trường…). | thư mục components/marketplace/provider |

## E. Hạ tầng / bảo mật

| # | Mức | Nơi | Bug | Bằng chứng |
|---|---|---|---|---|
| 62 | P1 | VPS | Mỗi lần deploy, cả 4 container app tạo lại **cùng lúc**, nên site **502 khoảng 1-3 phút** (12 trang admin trả "Bad gateway" lúc 11:07 hôm nay). | `docker inspect`: admin/backend/customer/operations đều start 04:07 UTC |
| 63 | P2 | VPS | Swap dùng 3.5/4 GB trên host dùng chung với 3 dự án khác, có nguy cơ OOM hoặc chậm. | `free -m` |
| 64 | P3 | Web | CSP cho phép `'unsafe-inline' 'unsafe-eval'` trong script-src, làm yếu lớp chống XSS. | header của uav.all1.vn |
| 65 | P3 | Web | Header `x-powered-by: Next.js` lộ công nghệ. | header |
| 66 | P2 | Backend | RFQ: các đội bay trượt thầu không được báo; khi chốt thầu không kiểm tra lại đội bay thắng còn VERIFIED không (cần thử). | ProviderRfqBiddingOperations.java:138-200 |

## F. Đợt 2 — bấm thử luồng trên localhost

Môi trường: backend :18082 (DB `uav_pas_dev`), customer :3102, operations :3200, admin :3300, MinIO :9034; tài khoản seed `demo_admin`, `demo_customer`, `demo_fleet`, `demo_pilot`.

| # | Mức | Nơi | Bug | Cách tái hiện / bằng chứng |
|---|---|---|---|---|
| 67 | P0 | Customer + Operations | **XSS lưu trữ**: tên địa điểm của đơn được đưa thẳng vào `bindTooltip()` của Leaflet (render HTML). Khách nhập `<img src=x onerror=…>` thì script chạy khi mở tab "Giám sát bay"; điều hành viên hoặc admin mở đơn đó cũng bị chạy. | Đơn #6 local → `document.title` đổi thành "XSS-FIRED". customer/…/MissionMonitoring.tsx:202, operations/…/MissionMonitoring.tsx:183 |
| 68 | P1 | Backend | Đội bay **nhận được đơn khách mới lưu nháp, chưa gửi**: đơn DRAFT nhảy sang READY và phát hoá đơn ký quỹ. Danh sách đơn của đội bay cũng hiện cả đơn nháp của khách. | `POST /marketplace/provider/orders/6/respond` trên đơn DRAFT → 200 READY |
| 69 | P1 | Backend | Khi nhận đơn, hệ thống tự gán **chủ đội bay làm kỹ sư** và không cho chọn kỹ sư, nên đội 10 UAV chỉ nhận được 1 đơn mỗi khung giờ. Thông báo lỗi "Kỹ sư đã được phân công…" gây khó hiểu vì người dùng không chọn kỹ sư nào. | Nhận đơn #3 khi đơn #6 cùng giờ → 409 OPERATOR_TIME_CONFLICT |
| 70 | P1 | Backend | Đội bay huỷ sau khi đã nhận: đơn quay về hàng chờ nhưng hoá đơn ký quỹ vẫn PENDING và gắn với đội cũ, `billingStatus` vẫn ISSUED. | Đơn #6: INV-MKT-6 vẫn providerId=4 |
| 71 | P0 | Backend | Tái hiện trực tiếp #37/#39: đội bay bắt đầu bay **sớm 2 ngày** so với lịch khi khách chưa trả tiền. (Agent đơn hàng đang sửa — bản build mới đã trả 409 MISSION_START_TOO_EARLY.) | Đơn #3 → IN_PROGRESS |
| 72 | P0 | Backend | Tái hiện trực tiếp #40: từ chối đơn đang bay → đơn về hàng chờ, UAV #9 kẹt `IN_USE`. | Đơn #3 |
| 73 | P2 | Backend | Hoá đơn ký quỹ được phát ngay khi khách gửi đơn, trước khi có đội bay nhận. | INV-MKT-3 PENDING ngay sau submit |
| 74 | P2 | Backend | `bookingUnits = 1e12` → 409 "Dữ liệu bị xung đột hoặc đã tồn tại bản ghi trùng lặp" (thực chất là tràn số). | `POST /missions` |
| 75 | P2 | Backend | Toạ độ đặt dịch vụ không được kiểm tra theo lãnh thổ VN hay bán kính phục vụ của tin: đặt được ở (0,0). | Đơn #5 |
| 76 | P2 | Backend | Gọi sai HTTP method trả **500** thay vì 405 (vd. `DELETE /auth/me`, `GET /missions/{id}/permit`), làm nhiễu giám sát lỗi. | |
| 77 | P3 | Backend | Thông báo lỗi lộ chi tiết nội bộ, tiếng Anh: "Failed to convert value of type 'java.lang.String' to required type 'java.lang.Long'"; 404 trả message `MISSION_NOT_FOUND` thô; mã lỗi tự sinh từ câu tiếng Việt (`NOI_DUNG_TEP_KHONG_KHOP_…`). | |
| 78 | P2 | Backend | Timeline đơn còn tiếng Anh: "Mission created", "Mission submitted". | `GET /missions/3/timeline` |
| 79 | P2 | Backend | Đơn IN_PROGRESS treo nhiều ngày (đơn #1 từ 05/12) mà không có timeout hay cảnh báo. | |
| 80 | P3 | Backend | `PayoutCreateRequest` báo "tối thiểu 50.000 VNĐ" nhưng service mặc định tối thiểu 100.000 VNĐ. | dto/request/PayoutCreateRequest.java |
| 81 | P3 | Backend | Tài khoản seed dùng email `@uav.local`, trái quy định `@demo.invalid` trong db/seed/README; khách hàng được gán `ROLE_PILOT` trong khi enum ghi chú "Operator / UAV Pilot". | DevSeedDataInitializer.java:84-110 |
| 82 | P2 | Admin | Tin đã "Đang mở" vẫn hiện nút "Duyệt mở bán". | /admin/marketplace/listings |
| 83 | P3 | Customer | Bấm "Hoàn tất & Gửi khách nghiệm thu" khi chưa nhập biên bản: lỗi hiện ở alert ngoài màn hình, ô nhập không được đánh dấu. | /customer/provider/orders |

---

## G. Trạng thái sửa (12/12/2026, chưa commit, chưa deploy)

**Đã sửa trong code và kiểm tra:**
- KYC/đối tác: #1–8, #11–13, #15–21, #22 (HEIC → JPEG), #23.
- Tin đăng: #25–31, #33, #36.
- Đơn hàng/ký quỹ: #37, #39–42, #44, #46–49, #51, #52, #66, #68–72, #74.
- Giao diện: #55–58.
- Lỗi API: #76, #77 (thông báo lỗi tham số).
- XSS: #67.
- #43, #45 chỉ sửa một phần: ghi chú tiền cọc không còn nói là đã thu; huỷ đơn đã trả tiền thì đánh dấu `REFUND_PENDING` và báo admin hoàn tiền thủ công.

Kiểm tra lại trên localhost sau khi sửa: 21/21 kiểm tra luồng đơn hàng + KYC đều PASS, XSS đã vá (tooltip hiện dạng chữ).
Test: backend 1692 test, 0 lỗi. Admin/operations/customer: typecheck + lint pass. Unit test còn 3 lỗi CSRF có từ trước (admin 2, customer 1). Mobile 452/452 unit test pass, typecheck còn 41 lỗi có từ trước, chỉ trong thư mục `tests/`.

**Chưa sửa — cần bạn quyết định hoặc thao tác trên production:**
- Dữ liệu production: #9, #10, #32, #34, #35 (slug và dữ liệu demo). Sau khi deploy, cả 6 đối tác sẽ không xác minh lại được nếu chưa có CCCD đã duyệt.
- Cấu hình production: #38 (tài khoản nhận chuyển khoản), #59 (bật email), `marketplace.require_escrow_before_start`.
- Quyết định sản phẩm: #24 (đính kèm tệp cho tin đăng), #43 (thu tiền cọc thật), #50 (giá theo ha gắn với diện tích vẽ), #73 (phát hoá đơn khi khách gửi đơn).
- Chưa làm: #14 (hạn giấy tờ), chữ "minh hoạ" trên trang marketing.
- Hạ tầng: #62 (deploy gây downtime), #63 (swap), #64 (CSP).
- #78 không phải lỗi người dùng thấy: giao diện hiển thị tiêu đề timeline theo loại sự kiện.

**Đợt sửa thứ 2 (đã xong, chưa commit):**
- #75: chặn đặt dịch vụ ở toạ độ ngoài lãnh thổ VN (400 `LOCATION_OUTSIDE_SERVICE_COUNTRY`). Chưa chặn theo bán kính, vì tin đăng và đối tác không lưu toạ độ gốc.
- #54/#79: job tự huỷ đơn đã quá giờ bay hơn 24 giờ mà chưa có đội bay nhận (đi đúng luồng huỷ, hoàn tiền thủ công nếu khách đã trả). Admin nhận cảnh báo `MISSIONS_OVERDUE` khi đơn quá giờ hơn 12 giờ.
- #80: thông báo mức rút tiền tối thiểu theo đúng cấu hình, có dấu chấm ngăn cách (100.000 VNĐ).
- #81: email seed đổi sang `@demo.invalid`.
- #73 (một phần): ghi chú hoá đơn nói rõ tiền được hoàn nếu không có đội bay nhận.
- #82: admin chỉ thấy nút duyệt hợp lệ với trạng thái hiện tại của tin và đối tác, lỗi 409 hiện ngay tại dòng đó.
- #83: lỗi thiếu biên bản bàn giao hiện ngay dưới ô nhập (customer + operations).
- #65: tắt header `x-powered-by` ở cả 3 cổng.
- Chọn kỹ sư khi nhận đơn: đã có trên customer, operations và mobile. Nút nhận, từ chối, hoàn thành chỉ hiện ở đúng trạng thái.
- Khoá đánh giá sau khi giải ngân (web + mobile). Mobile báo "Đã gửi duyệt lại thay đổi" khi sửa tin đang hiển thị.
- Sửa 3 test CSRF hỏng sẵn: mock thiếu header `X-XSRF-TOKEN` mà backend thật có gửi.
- Format lại 14 file Java vi phạm spotless có sẵn trong commit cũ, để bước `verify` của CI xanh.
- Đồng bộ `useAlertMessage.ts` giữa 3 cổng và thư mục shared của mobile.

**Còn lại:** contract test webhook của admin cần Node 22 (máy local đang Node 20; CI đã dùng 22). 4 file web dùng chung (thông báo, xoá tài khoản, 2FA, i18n config) đã lệch nhau sẵn trong commit trước.

**Kiểm tra trên iPhone 17 Pro simulator (bản Debug, backend local):**
- Đạt: chọn PDF từ Files rồi tải lên (lưu `application/pdf`); ảnh HEIC được chuyển thành JPEG (`cccd-photo.jpg`, `image/jpeg`); bảng kiểm giấy tờ (0/5 → 1/5, trạng thái từng loại đúng); MST/CCCD bắt buộc khi gửi duyệt; backend báo thiếu giấy tờ bằng tên tiếng Việt; lý do từ chối hiện chữ đỏ; ẩn nút xoá giấy tờ đã duyệt; hỏi xác nhận trước khi xoá; ô chọn kỹ sư khi nhận đơn; khoá đánh giá sau khi giải ngân.
- Lỗi tìm thêm và đã sửa trong code: ô tên đăng nhập bị bàn phím Telex đổi `demo_customer` thành `demo_cútomer` (đã chuyển sang bàn phím ASCII trên iOS; simulator gõ qua bàn phím Mac nên chưa kiểm chứng được, cần thử trên máy thật); trang hồ sơ hiện mã `INDIVIDUAL`; sau khi chọn ảnh/tệp màn hình nhảy về ô đang nhập.
- Ghi nhận, chưa sửa: hộp xin quyền ảnh của iOS vẫn là câu cũ vì thư mục `ios` local chưa chạy lại `expo prebuild` (bản EAS sẽ tự sinh lại); dữ liệu seed có 2 kỹ sư dùng chung tài khoản nên thẻ đơn hiện nhầm tên; nút "Theo dõi bay mô phỏng" vẫn hiện chữ "mô phỏng" cho khách trên đơn thật.

**Đợt 3 — nộp hồ sơ theo bước, admin xem file, thông báo (13/12):**
- Bỏ ô "Liên kết bản chụp"; giấy tờ mới bắt buộc có ảnh hoặc PDF (400 `DOCUMENT_FILE_REQUIRED`).
- Đối tác nộp hồ sơ theo 3 bước (web customer, operations, mobile): Thông tin đối tác → Giấy tờ (mỗi loại bắt buộc một dòng, có "Tải ảnh" và "Chọn tệp PDF", tải xong tự tạo giấy tờ) → Xem lại & gửi duyệt (chỉ bật khi đủ MST/CCCD và giấy tờ).
- Admin xem ảnh/PDF ngay trong trang qua `GET /api/v1/admin/marketplace/providers/{id}/documents/{docId}/file` (chỉ quyền `MARKETPLACE_MODERATE`), duyệt theo 3 bước: thông tin → duyệt từng giấy tờ (từ chối phải có lý do) → xác minh (chỉ bật khi đủ giấy tờ đã duyệt và có tài khoản ngân hàng).
- Thông báo trong app cho: gửi hồ sơ, duyệt/từ chối từng giấy tờ, xác minh đối tác (kích hoạt tài khoản, mở ví), yêu cầu bổ sung, tạm khoá, gian hàng chờ duyệt/được duyệt/bị từ chối/tạm ẩn/chờ duyệt lại. Bấm thông báo mở đúng trang.
- Đã thử trên localhost: admin xem được PDF và ảnh trong trang; tài khoản không phải admin bị chặn (403); đối tác nộp PDF trên web tự tạo giấy tờ; thông báo duyệt giấy tờ tới đúng đối tác.
- Khi deploy: thêm `blob:` vào `frame-src` trong CSP nginx production (`/etc/nginx/sites-available/uav.all1.vn`), nếu không PDF sẽ không hiển thị trong trang admin (ảnh vẫn hiển thị).

**Khi deploy cần lưu ý:**
- Migration mới `V76__encrypt_provider_document_number.sql`.
- Cấu hình mới: `marketplace.simulate_on_start` (false), `marketplace.escrow_auto_release_days` (7), `marketplace.stale_order_cancel_hours` (24), `marketplace.overdue_flight_alert_hours` (12).
- Job tự huỷ sẽ huỷ ngay các đơn đang treo trên production (#53/#54).
- Mobile cần build native mới (`expo-document-picker`, chuỗi xin quyền ảnh).

---

## Chưa kiểm tra

- Chưa chạy app iOS thật (chỉ đọc code mobile). Bug #22 cần thử trên iPhone.
- Không thao tác các nút có tác động thật trên prod (duyệt, từ chối, tạo đơn, rút tiền, gửi hồ sơ), nên các bug luồng ghi được suy ra từ code.
- Chưa đăng nhập bằng tài khoản customer/đội bay riêng (admin đang kiêm cả hai), nên chưa test được phân quyền chéo giữa các tài khoản.
- Một số trang admin đo trong lúc deploy (11:07) đã kiểm tra lại và trả 200.
