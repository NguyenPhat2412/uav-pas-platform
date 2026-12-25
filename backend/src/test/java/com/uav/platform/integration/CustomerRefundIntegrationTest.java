package com.uav.platform.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.INotificationDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.*;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Invoice;
import com.uav.platform.enums.*;
import com.uav.platform.service.*;
import com.uav.platform.support.ProviderKycTestSupport;
import com.uav.platform.support.TestTx;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** Money of a paid order that does not happen goes back to an account the customer saved. */
@SpringBootTest(
        properties =
                "spring.datasource.url=jdbc:h2:mem:uav_refunds;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE")
class CustomerRefundIntegrationTest {
    private static final String ACCOUNTS = "/api/v1/users/profile/bank-accounts";
    private static final String REFUNDS = "/api/v1/billing/refunds";
    private static final String ADMIN_REFUNDS = "/api/v1/billing/admin/refunds";
    private static final String DISPUTES = "/api/v1/billing/admin/disputes";

    @Autowired WebApplicationContext context;
    @Autowired IUserDao users;
    @Autowired IInvoiceDao invoices;
    @Autowired INotificationDao notifications;
    @Autowired MarketplaceProviderService providerService;
    @Autowired MarketplaceAdminService adminService;
    @Autowired MarketplaceEscrowService escrow;
    @Autowired MissionLifecycleService lifecycle;
    @Autowired MissionExtendedWorkflowService workflow;
    @Autowired JdbcTemplate jdbc;

    MockMvc mvc;
    AppUser admin;
    AppUser seller;
    AppUser buyer;
    Long missionId;
    Invoice invoice;

    /** A buyer whose 1,000,000đ order with a verified partner is already paid and held. */
    @BeforeEach
    void paidOrder() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        admin = user("rf_admin_", UserRole.ROLE_ADMIN);
        seller = user("rf_seller_", UserRole.ROLE_PILOT);
        buyer = user("rf_buyer_", UserRole.ROLE_PILOT);
        var profile =
                ProviderKycTestSupport.submitWithApprovedDocuments(
                        providerService,
                        adminService,
                        admin.getUsername(),
                        new ProviderOnboardingRequest(
                                "Refund Team",
                                ProviderType.INDIVIDUAL,
                                "079099003355",
                                "CAAV-RF",
                                "Đối tác kiểm thử hoàn tiền",
                                "Hà Nội",
                                100,
                                "0912000444",
                                "ACB",
                                "12345680",
                                "NGUYEN VAN D",
                                true),
                        seller.getUsername());
        adminService.moderateProvider(
                profile.id(),
                new ProviderModerationRequest(
                        ProviderVerificationStatus.VERIFIED, "OK", new BigDecimal("0.1000")),
                admin.getUsername());
        var draft =
                providerService.createListing(
                        new MarketplaceListingUpsertRequest(
                                null,
                                "Khảo sát kiểm thử hoàn tiền",
                                "Bay chụp trực giao",
                                "Gói kiểm thử",
                                ListingType.FLIGHT_SERVICE,
                                MissionType.DATA_COLLECTION,
                                PricingModel.PER_HECTARE,
                                new BigDecimal("500000"),
                                BigDecimal.ONE,
                                BigDecimal.ZERO,
                                "Hà Nội",
                                100,
                                "DJI Mavic 3E",
                                "GeoTIFF",
                                null,
                                24,
                                48,
                                true),
                        seller.getUsername());
        Long listingId =
                adminService
                        .moderateListing(
                                draft.id(),
                                new ListingModerationRequest(
                                        ListingModerationStatus.PUBLISHED, "OK", true),
                                admin.getUsername())
                        .id();
        LocalDate day = LocalDate.now().plusDays(2);
        missionId =
                lifecycle
                        .create(
                                new MissionCreateRequest(
                                        MissionType.DATA_COLLECTION,
                                        "Khảo sát khu dân cư",
                                        null,
                                        day,
                                        day.atTime(8, 0),
                                        day.atTime(10, 0),
                                        "Hà Nội",
                                        new BigDecimal("21.0285"),
                                        new BigDecimal("105.8542"),
                                        null,
                                        MissionPriority.NORMAL,
                                        null,
                                        null,
                                        listingId,
                                        new BigDecimal("2"),
                                        false),
                                buyer.getUsername())
                        .id();
        lifecycle.submit(missionId, token(buyer));
        invoice = invoices.findByMissionIdOrderByIdDesc(missionId).get(0);
        invoice.setStatus(InvoiceStatus.PAID);
        invoice.setPaidAt(LocalDateTime.now());
        TestTx.call(() -> invoices.saveAndFlush(invoice));
        escrow.onInvoicePaid(invoice.getId());
    }

    @Test
    void cancelledOrderIsRefundedToTheAccountTheCustomerPicks() throws Exception {
        long main = addAccount(buyer, "Vietcombank", "0071 0001 2345");
        long other = addAccount(buyer, "Techcombank", "19036667778889");
        cancelOrder();

        // The default account is used without asking; the customer may switch while unpaid.
        call(buyer, get(REFUNDS))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].status").value("PENDING"))
                .andExpect(jsonPath("$[0].amountVnd").value(1000000))
                .andExpect(jsonPath("$[0].bankAccountNumber").value("007100012345"));
        long refund = refundId();
        call(buyer, put(REFUNDS + "/" + refund + "/account"), "{\"bankAccountId\":" + other + "}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bankName").value("Techcombank"));
        assertThat(billingStatus()).isEqualTo("REFUND_PENDING");
        assertThat(providerService.getMyWallet(seller.getUsername()).escrowHeldVnd())
                .isEqualByComparingTo("0");

        // The admin still has the old account on screen: paying that one must not be recorded.
        complete(refund, "FT-1", "007100012345")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("REFUND_ACCOUNT_CHANGED"));
        String reference = "FT-" + UUID.randomUUID();
        complete(refund, reference, "19036667778889")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REFUNDED"))
                .andExpect(jsonPath("$.processedBy").value(admin.getUsername()));
        assertThat(billingStatus()).isEqualTo("REFUNDED");
        assertThat(titles(buyer)).anyMatch(t -> t.equals("Đã hoàn 1.000.000đ"));

        // Paid once only, and no longer redirectable.
        complete(refund, "FT-again", "19036667778889")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("REFUND_ALREADY_DONE"));
        call(buyer, put(REFUNDS + "/" + refund + "/account"), "{\"bankAccountId\":" + main + "}")
                .andExpect(status().isConflict());

        // The same bank transfer cannot prove two refunds.
        paidOrder();
        addAccount(buyer, "ACB", "55556666");
        cancelOrder();
        complete(refundId(), reference.toLowerCase(), "55556666")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DUPLICATE_BANK_TRANSFER_REF"));
    }

    @Test
    void orderPaidBeforeAnyPartnerTookItIsAlsoRefunded() throws Exception {
        runByPlatform();
        cancelOrder();

        assertThat(billingStatus()).isEqualTo("REFUND_PENDING");
        assertThat(titles(admin)).anyMatch(t -> t.equals("Cần hoàn tiền 1.000.000đ"));
        assertThat(titles(buyer)).anyMatch(t -> t.equals("Bạn sẽ được hoàn 1.000.000đ"));
        // Nothing saved yet: the admin cannot close it before the customer picks an account.
        long refund = refundId();
        complete(refund, "FT-2", "123456")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("REFUND_ACCOUNT_MISSING"));
        long account = addAccount(buyer, "MB Bank", "0987654321");
        call(buyer, put(REFUNDS + "/" + refund + "/account"), "{\"bankAccountId\":" + account + "}")
                .andExpect(status().isOk());
        complete(refund, "FT-" + UUID.randomUUID(), "0987654321").andExpect(status().isOk());
    }

    @Test
    void refundsAndSavedAccountsStayPrivateToTheirOwner() throws Exception {
        long mine = addAccount(buyer, "Vietcombank", "11112222");
        cancelOrder();
        long refund = refundId();
        AppUser stranger = user("rf_stranger_", UserRole.ROLE_PILOT);
        long theirs = addAccount(stranger, "ACB", "99998888");

        call(stranger, get(REFUNDS)).andExpect(jsonPath("$", hasSize(0)));
        call(
                        stranger,
                        put(REFUNDS + "/" + refund + "/account"),
                        "{\"bankAccountId\":" + theirs + "}")
                .andExpect(status().isNotFound());
        call(buyer, put(REFUNDS + "/" + refund + "/account"), "{\"bankAccountId\":" + theirs + "}")
                .andExpect(status().isNotFound());
        call(stranger, delete(ACCOUNTS + "/" + mine)).andExpect(status().isNotFound());
        for (var request : List.of(get(ADMIN_REFUNDS), get(DISPUTES)))
            call(buyer, request).andExpect(status().isForbidden());
        call(
                        buyer,
                        post(ADMIN_REFUNDS + "/" + refund + "/complete"),
                        "{\"bankReference\":\"X\",\"paidAccountNumber\":\"11112222\"}")
                .andExpect(status().isForbidden());
        // The number is encrypted at rest.
        assertThat(
                        jdbc.queryForObject(
                                "SELECT bank_account_number FROM customer_refunds WHERE id = ?",
                                String.class,
                                refund))
                .doesNotContain("11112222");
    }

    @Test
    void savedAccountsAreCheckedLimitedAndKeepOneDefault() throws Exception {
        saveAccount(buyer, "Vietcombank", "12", "NGUYEN A").andExpect(status().isBadRequest());
        saveAccount(buyer, "Vietcombank", "số tài khoản", "NGUYEN A")
                .andExpect(status().isBadRequest());
        saveAccount(buyer, " ", "12345678", "NGUYEN A").andExpect(status().isBadRequest());
        saveAccount(buyer, "Vietcombank", "12345678", " ").andExpect(status().isBadRequest());

        long first = addAccount(buyer, "Vietcombank", "1000000001");
        saveAccount(buyer, "vietcombank", "1000-000-001", "NGUYEN A")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("BANK_ACCOUNT_DUPLICATE"));
        long second = addAccount(buyer, "Vietcombank", "1000000002");
        call(buyer, put(ACCOUNTS + "/" + second + "/default"))
                .andExpect(jsonPath("$[0].id").value(second))
                .andExpect(jsonPath("$[0].defaultAccount").value(true))
                .andExpect(jsonPath("$[1].defaultAccount").value(false));
        call(buyer, delete(ACCOUNTS + "/" + second))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(first))
                .andExpect(jsonPath("$[0].defaultAccount").value(true));
        for (int i = 2; i <= 5; i++) addAccount(buyer, "ACB", "200000000" + i);
        saveAccount(buyer, "ACB", "2000000009", "NGUYEN A")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("BANK_ACCOUNT_LIMIT"));
        assertThat(titles(buyer)).contains("Đã thêm tài khoản nhận hoàn tiền");
    }

    @Test
    void adminDecidesWhoGetsTheMoneyWhenTheCustomerRefusesTheResult() throws Exception {
        refuseResult();
        call(admin, get(DISPUTES))
                .andExpect(
                        jsonPath("$[?(@.invoiceId == " + invoice.getId() + ")].customerComment")
                                .value("Ảnh mờ, không dùng được"));
        // Deleting the account now would leave nobody to pay back.
        call(buyer, get("/api/v1/users/profile/deletion-policy"))
                .andExpect(jsonPath("$.eligible").value(false))
                .andExpect(jsonPath("$.ineligibleReasonCode").value("REFUND_PENDING_BLOCKING"));

        resolve(true, "Ảnh không đạt yêu cầu").andExpect(status().isNoContent());
        assertThat(billingStatus()).isEqualTo("REFUND_PENDING");
        assertThat(providerService.getMyWallet(seller.getUsername()).escrowHeldVnd())
                .isEqualByComparingTo("0");
        assertThat(titles(seller)).anyMatch(t -> t.startsWith("Đã có quyết định cho đơn"));
        resolve(false, "Đổi ý")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DISPUTE_NOT_OPEN"));
        call(buyer, get("/api/v1/users/profile/deletion-policy"))
                .andExpect(jsonPath("$.ineligibleReasonCode").value("REFUND_PENDING_BLOCKING"));

        paidOrder();
        refuseResult();
        resolve(null, "Thiếu lựa chọn").andExpect(status().isBadRequest());
        resolve(false, "Kết quả đúng yêu cầu đã đặt").andExpect(status().isNoContent());
        assertThat(providerService.getMyWallet(seller.getUsername()).availableBalanceVnd())
                .isEqualByComparingTo("900000");
        call(buyer, get(REFUNDS)).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void refusedResultOfThePlatformsOwnServiceAlsoWaitsForADecision() throws Exception {
        runByPlatform();
        refuseResult();
        resolve(true, "Làm lại không kịp hạn").andExpect(status().isNoContent());
        assertThat(billingStatus()).isEqualTo("REFUND_PENDING");
        assertThat(refundId()).isPositive();

        paidOrder();
        runByPlatform();
        refuseResult();
        // The customer may still change their mind, which ends the dispute without a refund.
        workflow.upsertReview(
                missionId,
                new MissionReviewUpsertRequest(4, 4, 4, true, "Đã xem lại"),
                token(buyer));
        resolve(true, "Quá muộn").andExpect(status().isConflict());
        refuseResult();
        resolve(false, "Đúng yêu cầu đã đặt").andExpect(status().isNoContent());
        assertThat(invoices.findById(invoice.getId()).orElseThrow().getEscrowStatus())
                .isEqualTo(EscrowStatus.RELEASED);
        call(buyer, get(REFUNDS)).andExpect(jsonPath("$", hasSize(0)));
    }

    private void runByPlatform() {
        jdbc.update(
                "UPDATE invoices SET provider_id = NULL, escrow_status = 'NONE' WHERE id = ?",
                invoice.getId());
        jdbc.update("UPDATE missions SET provider_id = NULL WHERE id = ?", missionId);
    }

    private void refuseResult() {
        jdbc.update(
                "UPDATE missions SET status = 'COMPLETED', completed_at = ? WHERE id = ?",
                java.sql.Timestamp.valueOf(LocalDateTime.now()),
                missionId);
        workflow.upsertReview(
                missionId,
                new MissionReviewUpsertRequest(2, 2, 2, false, "Ảnh mờ, không dùng được"),
                token(buyer));
        assertThat(invoices.findById(invoice.getId()).orElseThrow().getEscrowStatus())
                .isEqualTo(EscrowStatus.DISPUTED);
    }

    private ResultActions resolve(Boolean refundCustomer, String note) throws Exception {
        return call(
                admin,
                post(DISPUTES + "/" + invoice.getId() + "/resolve"),
                "{\"refundCustomer\":" + refundCustomer + ",\"note\":\"" + note + "\"}");
    }

    private void cancelOrder() throws Exception {
        call(
                        buyer,
                        post("/api/v1/missions/" + missionId + "/cancel"),
                        "{\"reason\":\"Không cần nữa\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.billingStatus").value(containsString("REFUND_PENDING")));
    }

    private long refundId() {
        return jdbc.queryForObject(
                "SELECT id FROM customer_refunds WHERE invoice_id = ?",
                Long.class,
                invoice.getId());
    }

    private String billingStatus() {
        return jdbc.queryForObject(
                "SELECT billing_status FROM missions WHERE id = ?", String.class, missionId);
    }

    private List<String> titles(AppUser user) {
        return notifications.findByUserIdAndIsReadFalseOrderByCreatedAtDesc(user.getId()).stream()
                .map(n -> n.getTitle())
                .toList();
    }

    private ResultActions complete(long refund, String reference, String paidAccount)
            throws Exception {
        return call(
                admin,
                post(ADMIN_REFUNDS + "/" + refund + "/complete"),
                "{\"bankReference\":\""
                        + reference
                        + "\",\"paidAccountNumber\":\""
                        + paidAccount
                        + "\"}");
    }

    private long addAccount(AppUser user, String bank, String number) throws Exception {
        String body =
                saveAccount(user, bank, number, "Nguyen Van A")
                        .andExpect(status().isCreated())
                        .andExpect(jsonPath("$.accountHolder").value("NGUYEN VAN A"))
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private ResultActions saveAccount(AppUser user, String bank, String number, String holder)
            throws Exception {
        return call(
                user,
                post(ACCOUNTS),
                "{\"bankName\":\""
                        + bank
                        + "\",\"accountNumber\":\""
                        + number
                        + "\",\"accountHolder\":\""
                        + holder
                        + "\"}");
    }

    private ResultActions call(AppUser user, MockHttpServletRequestBuilder request)
            throws Exception {
        return mvc.perform(request.with(authentication(token(user))).with(csrf()));
    }

    private ResultActions call(AppUser user, MockHttpServletRequestBuilder request, String json)
            throws Exception {
        return call(user, request.contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private AppUser user(String prefix, UserRole role) {
        AppUser u = new AppUser();
        String name = prefix + UUID.randomUUID().toString().substring(0, 8);
        u.setUsername(name);
        u.setEmail(name + "@uav.local");
        u.setFullName("User " + name);
        u.setPasswordHash("hashed");
        u.setRole(role);
        u.setStatus(UserStatus.ACTIVE);
        return TestTx.call(() -> users.save(u));
    }

    private static UsernamePasswordAuthenticationToken token(AppUser user) {
        return UsernamePasswordAuthenticationToken.authenticated(
                user.getUsername(),
                null,
                List.of(new SimpleGrantedAuthority(user.getRole().name())));
    }
}
