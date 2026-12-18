package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMarketplaceListingDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionReviewDao;
import com.uav.platform.dao.IProviderDocumentDao;
import com.uav.platform.dao.IProviderPayoutDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IProviderWalletDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.IWalletTransactionDao;
import com.uav.platform.dto.request.PayoutProcessRequest;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Invoice;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionReview;
import com.uav.platform.entity.ProviderPayout;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.ProviderWallet;
import com.uav.platform.enums.EscrowStatus;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.PayoutStatus;
import com.uav.platform.enums.UserRole;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MarketplaceMapper;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.SystemConfigService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/** Escrow auto-release, manual refund hand-off, deposit note and payout UNC rules. */
class MarketplaceEscrowSettlementRulesTest {

    private IProviderWalletDao wallets;
    private IInvoiceDao invoices;
    private IMissionDao missions;
    private IMissionReviewDao reviews;
    private NotificationEventOperations notificationEvents;
    private MarketplaceEscrowServiceImpl escrow;

    private ProviderProfile provider;
    private ProviderWallet wallet;
    private Mission mission;
    private Invoice invoice;

    @BeforeEach
    void setUp() {
        wallets = mock(IProviderWalletDao.class);
        invoices = mock(IInvoiceDao.class);
        missions = mock(IMissionDao.class);
        reviews = mock(IMissionReviewDao.class);
        notificationEvents = mock(NotificationEventOperations.class);
        escrow =
                new MarketplaceEscrowServiceImpl(
                        mock(IProviderProfileDao.class),
                        mock(IMarketplaceListingDao.class),
                        wallets,
                        mock(IWalletTransactionDao.class),
                        invoices,
                        missions,
                        reviews,
                        null);
        ReflectionTestUtils.setField(escrow, "notificationEvents", notificationEvents);

        AppUser providerUser = new AppUser();
        providerUser.setId(30L);
        provider = new ProviderProfile();
        provider.setId(5L);
        provider.setUser(providerUser);
        wallet = new ProviderWallet();
        wallet.setProvider(provider);
        wallet.setEscrowHeldVnd(new BigDecimal("900000"));
        when(wallets.findByProviderId(5L)).thenReturn(Optional.of(wallet));
        when(wallets.findByProviderIdForUpdate(5L)).thenReturn(Optional.of(wallet));

        mission = new Mission();
        mission.setId(10L);
        mission.setCode("MSN-010");
        mission.setProvider(provider);
        mission.setStatus(MissionStatus.COMPLETED);
        mission.setCompletedAt(LocalDateTime.now().minusDays(8));
        when(missions.findByIdForUpdate(10L)).thenReturn(Optional.of(mission));
        when(missions.findById(10L)).thenReturn(Optional.of(mission));

        invoice =
                new Invoice("INV-MKT-10", null, mission, null, new BigDecimal("1000000"), null, "");
        invoice.setId(77L);
        invoice.setStatus(InvoiceStatus.PAID);
        invoice.setProvider(provider);
        invoice.setEscrowStatus(EscrowStatus.HELD);
        invoice.setProviderNetVnd(new BigDecimal("900000"));
        invoice.setPlatformFeeVnd(new BigDecimal("100000"));
        when(invoices.findByMissionIdAndStatus(10L, InvoiceStatus.PAID))
                .thenReturn(List.of(invoice));
        when(invoices.findByIdForUpdate(77L)).thenReturn(Optional.of(invoice));
    }

    // ---- Bug 5 ----

    @Test
    void autoReleasePaysProviderAfterProtectionWindow() {
        when(reviews.findByMissionId(10L)).thenReturn(Optional.empty());

        assertEquals(1, escrow.autoReleaseEscrow(10L, LocalDateTime.now().minusDays(7)));

        assertEquals(EscrowStatus.RELEASED, invoice.getEscrowStatus());
        assertEquals(0, wallet.getEscrowHeldVnd().signum());
        assertEquals(new BigDecimal("900000"), wallet.getAvailableBalanceVnd());
        assertTrue(invoice.getNotes().contains("[Tự động giải ngân]"));
        verify(notificationEvents)
                .notifyUser(
                        eq(30L),
                        anyString(),
                        anyString(),
                        eq(NotificationType.PAYMENT),
                        eq("MISSION"),
                        eq(10L));
    }

    @Test
    void autoReleaseSkipsRejectedDeliverablesAndRecentCompletion() {
        MissionReview rejected = new MissionReview();
        rejected.setDeliverablesAccepted(false);
        when(reviews.findByMissionId(10L)).thenReturn(Optional.of(rejected));
        assertEquals(0, escrow.autoReleaseEscrow(10L, LocalDateTime.now().minusDays(7)));

        when(reviews.findByMissionId(10L)).thenReturn(Optional.empty());
        mission.setCompletedAt(LocalDateTime.now().minusDays(2));
        assertEquals(0, escrow.autoReleaseEscrow(10L, LocalDateTime.now().minusDays(7)));

        assertEquals(EscrowStatus.HELD, invoice.getEscrowStatus());
        verifyNoInteractions(notificationEvents);
    }

    @Test
    void autoReleaseJobUsesConfiguredDaysAndKeepsGoingAfterAFailure() {
        MarketplaceEscrowService service = mock(MarketplaceEscrowService.class);
        SystemConfigService config = mock(SystemConfigService.class);
        when(config.valueOrDefault(
                        eq(MarketplaceEscrowAutoReleaseServiceImpl.AUTO_RELEASE_DAYS_KEY),
                        anyString()))
                .thenReturn("3");
        when(missions.findIdsWithHeldEscrowCompletedBefore(any())).thenReturn(List.of(1L, 2L));
        when(service.autoReleaseEscrow(eq(1L), any())).thenThrow(new IllegalStateException("x"));
        MarketplaceEscrowAutoReleaseServiceImpl job =
                new MarketplaceEscrowAutoReleaseServiceImpl(missions, service, config);

        job.releaseDue();

        var cutoff = org.mockito.ArgumentCaptor.forClass(LocalDateTime.class);
        verify(missions).findIdsWithHeldEscrowCompletedBefore(cutoff.capture());
        LocalDateTime expected = LocalDateTime.now().minusDays(3);
        assertTrue(
                Math.abs(
                                java.time.Duration.between(
                                                expected.toInstant(java.time.ZoneOffset.UTC),
                                                cutoff.getValue()
                                                        .toInstant(java.time.ZoneOffset.UTC))
                                        .toSeconds())
                        < 5);
        verify(service).autoReleaseEscrow(2L, cutoff.getValue());

        job.workerEnabled = false;
        job.releaseDue();
        verify(missions, times(1)).findIdsWithHeldEscrowCompletedBefore(any());
    }

    // ---- Bug 13 ----

    @Test
    void cancelledPaidOrderIsMarkedRefundPendingAndAdminsAreNotified() {
        escrow.onMissionCancelledOrFailed(10L, "Khách hủy");

        assertEquals(EscrowStatus.REFUNDED, invoice.getEscrowStatus());
        assertEquals(InvoiceStatus.PAID, invoice.getStatus());
        assertTrue(invoice.getNotes().contains("Chờ hoàn tiền thủ công"));
        assertEquals("REFUND_PENDING", mission.getBillingStatus());
        verify(notificationEvents)
                .notifyRoles(
                        eq(List.of(UserRole.ROLE_ADMIN)),
                        isNull(),
                        anyString(),
                        anyString(),
                        eq(NotificationType.PAYMENT),
                        eq("INVOICE"),
                        eq(77L));
    }

    // ---- Bug 12 ----

    @Test
    void escrowInvoiceNoteDoesNotClaimTheDepositIsCollected() {
        Mission booking = new Mission();
        booking.setId(11L);
        booking.setCode("MSN-011");
        booking.setQuotedSubtotalVnd(new BigDecimal("500000"));
        booking.setSecurityDepositVnd(new BigDecimal("2000000"));
        when(missions.findById(11L)).thenReturn(Optional.of(booking));
        when(invoices.findByMissionIdOrderByIdDesc(11L)).thenReturn(List.of());
        when(invoices.save(any(Invoice.class))).thenAnswer(inv -> inv.getArgument(0));

        escrow.issueOrSyncEscrowInvoiceForMission(11L);

        var saved = org.mockito.ArgumentCaptor.forClass(Invoice.class);
        verify(invoices).save(saved.capture());
        assertEquals(new BigDecimal("500000"), saved.getValue().getAmount());
        assertTrue(saved.getValue().getNotes().contains("thu riêng khi bàn giao thiết bị"));
    }

    // ---- Bug 14 ----

    @Test
    void payoutRejectsReusedUncAndRejectionWithoutReason() {
        IProviderPayoutDao payouts = mock(IProviderPayoutDao.class);
        IUserDao users = mock(IUserDao.class);
        MarketplaceAdminServiceImpl admin =
                new MarketplaceAdminServiceImpl(
                        mock(IProviderProfileDao.class),
                        mock(IProviderDocumentDao.class),
                        mock(IMarketplaceListingDao.class),
                        wallets,
                        payouts,
                        mock(IWalletTransactionDao.class),
                        users,
                        mock(AuditLogService.class),
                        new MarketplaceMapper());
        ProviderPayout payout = new ProviderPayout();
        payout.setId(401L);
        payout.setCode("PO-401");
        payout.setProvider(provider);
        payout.setAmountVnd(new BigDecimal("500000"));
        payout.setStatus(PayoutStatus.PENDING);
        when(payouts.findByIdForUpdate(401L)).thenReturn(Optional.of(payout));
        when(payouts.existsByBankTransferRefIgnoreCaseAndStatusAndIdNot(
                        "UNC-1", PayoutStatus.PAID, 401L))
                .thenReturn(true);

        SystemException dup =
                assertThrows(
                        SystemException.class,
                        () ->
                                admin.processPayout(
                                        401L,
                                        new PayoutProcessRequest(true, " UNC-1 ", null),
                                        "admin"));
        assertEquals("DUPLICATE_BANK_TRANSFER_REF", dup.getCode());

        SystemException noReason =
                assertThrows(
                        SystemException.class,
                        () ->
                                admin.processPayout(
                                        401L,
                                        new PayoutProcessRequest(false, null, "  "),
                                        "admin"));
        assertEquals("adminNote", noReason.getField());
        assertEquals(PayoutStatus.PENDING, payout.getStatus());
    }
}
