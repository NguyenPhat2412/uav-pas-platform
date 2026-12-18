package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IMarketplaceListingDao;
import com.uav.platform.dao.IProviderDocumentDao;
import com.uav.platform.dao.IProviderPayoutDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IProviderWalletDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.IWalletTransactionDao;
import com.uav.platform.dto.request.AdminPayoutCreateRequest;
import com.uav.platform.dto.response.AdminPayoutSummaryResponse;
import com.uav.platform.dto.response.ProviderPayoutResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.ProviderPayout;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.ProviderWallet;
import com.uav.platform.entity.WalletTransaction;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.PayoutStatus;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.enums.WalletTransactionType;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MarketplaceMapper;
import com.uav.platform.service.AuditLogService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

class MarketplaceAdminCreatePayoutTest {

    private IProviderProfileDao providers;
    private IProviderDocumentDao documents;
    private IMarketplaceListingDao listings;
    private IProviderWalletDao wallets;
    private IProviderPayoutDao payouts;
    private IWalletTransactionDao ledger;
    private IUserDao users;
    private AuditLogService audit;
    private NotificationEventOperations notificationEvents;
    private MarketplaceAdminServiceImpl service;

    @BeforeEach
    void setUp() {
        providers = mock(IProviderProfileDao.class);
        documents = mock(IProviderDocumentDao.class);
        listings = mock(IMarketplaceListingDao.class);
        wallets = mock(IProviderWalletDao.class);
        payouts = mock(IProviderPayoutDao.class);
        ledger = mock(IWalletTransactionDao.class);
        users = mock(IUserDao.class);
        audit = mock(AuditLogService.class);
        notificationEvents = mock(NotificationEventOperations.class);

        service =
                new MarketplaceAdminServiceImpl(
                        providers,
                        documents,
                        listings,
                        wallets,
                        payouts,
                        ledger,
                        users,
                        audit,
                        new MarketplaceMapper());
        ReflectionTestUtils.setField(service, "notificationEvents", notificationEvents);

        AppUser admin = new AppUser();
        admin.setId(1L);
        admin.setUsername("admin");
        when(users.findByUsername("admin")).thenReturn(Optional.of(admin));
    }

    @Test
    void getPayoutSummaryAggregatesTotalsAndSortsWalletsNullSafely() {
        ProviderProfile p1 = provider(30L, "Alpha Drones", ProviderVerificationStatus.VERIFIED);
        ProviderProfile p2 = provider(10L, "Beta Drones", ProviderVerificationStatus.VERIFIED);
        ProviderProfile p3 = provider(20L, "Gamma Drones", null);

        ProviderWallet w1 =
                wallet(
                        p1,
                        new BigDecimal("1500000"),
                        new BigDecimal("500000"),
                        new BigDecimal("200000"),
                        new BigDecimal("3000000"),
                        new BigDecimal("1000000"));
        ProviderWallet w2 =
                wallet(
                        p2,
                        new BigDecimal("1500000"),
                        new BigDecimal("300000"),
                        new BigDecimal("100000"),
                        new BigDecimal("2000000"),
                        new BigDecimal("400000"));
        ProviderWallet w3 =
                wallet(p3, new BigDecimal("5000000"), null, null, null, new BigDecimal("200000"));
        ProviderWallet orphan = wallet(null, new BigDecimal("100000"), null, null, null, null);

        when(wallets.findAll()).thenReturn(List.of(w1, w2, w3, orphan));

        AdminPayoutSummaryResponse summary = service.getPayoutSummary();

        assertEquals(0, new BigDecimal("8100000").compareTo(summary.totalAvailableVnd()));
        assertEquals(0, new BigDecimal("800000").compareTo(summary.totalEscrowHeldVnd()));
        assertEquals(0, new BigDecimal("300000").compareTo(summary.totalPendingPayoutVnd()));
        assertEquals(0, new BigDecimal("1600000").compareTo(summary.totalWithdrawnVnd()));

        assertEquals(3, summary.wallets().size());
        // Highest available balance first (p3 = 5M), then tie 1.5M broken by providerId ASC (p2=10,
        // p1=30)
        assertEquals(20L, summary.wallets().get(0).providerId());
        assertNull(summary.wallets().get(0).verificationStatus());
        assertEquals(BigDecimal.ZERO, summary.wallets().get(0).escrowHeldVnd());
        assertEquals(BigDecimal.ZERO, summary.wallets().get(0).totalEarnedVnd());

        assertEquals(10L, summary.wallets().get(1).providerId());
        assertEquals("Beta Drones", summary.wallets().get(1).providerDisplayName());
        assertEquals("VERIFIED", summary.wallets().get(1).verificationStatus());
        assertEquals("Vietcombank", summary.wallets().get(1).bankName());

        assertEquals(30L, summary.wallets().get(2).providerId());
    }

    @Test
    void getPayoutSummaryReturnsZeroesWhenNoWalletsExist() {
        when(wallets.findAll()).thenReturn(List.of());

        AdminPayoutSummaryResponse summary = service.getPayoutSummary();

        assertEquals(BigDecimal.ZERO, summary.totalAvailableVnd());
        assertEquals(BigDecimal.ZERO, summary.totalEscrowHeldVnd());
        assertEquals(BigDecimal.ZERO, summary.totalPendingPayoutVnd());
        assertEquals(BigDecimal.ZERO, summary.totalWithdrawnVnd());
        assertTrue(summary.wallets().isEmpty());
    }

    @Test
    void createPayoutWithUncMarksPaidUpdatesWalletSavesLedgerAndNotifies() {
        ProviderProfile provider = provider(12L, "Sky Team", ProviderVerificationStatus.VERIFIED);
        ProviderWallet wallet =
                wallet(
                        provider,
                        new BigDecimal("2000000"),
                        BigDecimal.ZERO,
                        new BigDecimal("100000"),
                        new BigDecimal("5000000"),
                        new BigDecimal("1000000"));

        when(providers.findById(12L)).thenReturn(Optional.of(provider));
        when(wallets.findByProviderIdForUpdate(12L)).thenReturn(Optional.of(wallet));
        when(payouts.existsByBankTransferRefIgnoreCaseAndStatusAndIdNot(
                        "UNC-2026-001", PayoutStatus.PAID, -1L))
                .thenReturn(false);
        when(payouts.save(any(ProviderPayout.class)))
                .thenAnswer(
                        inv -> {
                            ProviderPayout p = inv.getArgument(0);
                            p.setId(501L);
                            return p;
                        });

        AdminPayoutCreateRequest req =
                new AdminPayoutCreateRequest(
                        12L, new BigDecimal("750000"), "  UNC-2026-001  ", "  Giải ngân đợt 1  ");

        ProviderPayoutResponse response = service.createPayout(req, "admin");

        assertEquals(501L, response.id());
        assertEquals(PayoutStatus.PAID, response.status());
        assertEquals("UNC-2026-001", response.bankTransferRef());
        assertEquals("Giải ngân đợt 1", response.adminNote());
        assertEquals("admin", response.processedBy());
        assertNotNull(response.processedAt());

        assertEquals(0, new BigDecimal("1250000").compareTo(wallet.getAvailableBalanceVnd()));
        assertEquals(0, new BigDecimal("1750000").compareTo(wallet.getTotalWithdrawnVnd()));
        assertEquals(0, new BigDecimal("100000").compareTo(wallet.getPendingPayoutVnd()));

        verify(wallets).save(wallet);
        ArgumentCaptor<WalletTransaction> txCap = ArgumentCaptor.forClass(WalletTransaction.class);
        verify(ledger).save(txCap.capture());
        WalletTransaction tx = txCap.getValue();
        assertEquals(WalletTransactionType.PAYOUT_COMPLETED, tx.getTransactionType());
        assertEquals(0, new BigDecimal("750000").compareTo(tx.getGrossAmountVnd()));
        assertEquals(BigDecimal.ZERO, tx.getFeeAmountVnd());
        assertEquals(0, new BigDecimal("-750000").compareTo(tx.getNetAmountVnd()));
        assertEquals(0, new BigDecimal("1250000").compareTo(tx.getBalanceAfterVnd()));
        assertEquals(
                "Admin giải ngân trực tiếp " + response.code() + " (UNC: UNC-2026-001)",
                tx.getDescription());

        verify(notificationEvents)
                .notifyUser(
                        eq(112L),
                        eq("Đã giải ngân " + response.code()),
                        eq("Quản trị viên đã giải ngân trực tiếp (UNC: UNC-2026-001)."),
                        eq(NotificationType.PAYMENT),
                        eq("PAYOUT"),
                        eq(501L));
        verify(audit)
                .record(1L, "admin", AuditAction.UPDATE, "PROVIDER_PAYOUT_CREATE", "501", "PAID");
    }

    @Test
    void createPayoutWithoutUncCreatesPendingUpdatesPendingPayoutLogsTxAndNotifies() {
        ProviderProfile provider = provider(15L, "Aero Fleet", ProviderVerificationStatus.VERIFIED);
        ProviderWallet wallet =
                wallet(
                        provider,
                        new BigDecimal("1000000"),
                        BigDecimal.ZERO,
                        new BigDecimal("250000"),
                        new BigDecimal("3000000"),
                        new BigDecimal("500000"));

        when(providers.findById(15L)).thenReturn(Optional.of(provider));
        when(wallets.findByProviderIdForUpdate(15L)).thenReturn(Optional.of(wallet));
        when(payouts.save(any(ProviderPayout.class)))
                .thenAnswer(
                        inv -> {
                            ProviderPayout p = inv.getArgument(0);
                            p.setId(502L);
                            return p;
                        });

        AdminPayoutCreateRequest req =
                new AdminPayoutCreateRequest(15L, new BigDecimal("400000"), "   ", null);

        ProviderPayoutResponse response = service.createPayout(req, "admin");

        assertEquals(502L, response.id());
        assertEquals(PayoutStatus.PENDING, response.status());
        assertNull(response.bankTransferRef());
        assertNull(response.processedBy());
        assertNull(response.processedAt());

        assertEquals(0, new BigDecimal("600000").compareTo(wallet.getAvailableBalanceVnd()));
        assertEquals(0, new BigDecimal("650000").compareTo(wallet.getPendingPayoutVnd()));
        assertEquals(0, new BigDecimal("500000").compareTo(wallet.getTotalWithdrawnVnd()));

        verify(wallets).save(wallet);
        ArgumentCaptor<WalletTransaction> txCap = ArgumentCaptor.forClass(WalletTransaction.class);
        verify(ledger).save(txCap.capture());
        WalletTransaction tx = txCap.getValue();
        assertEquals(WalletTransactionType.PAYOUT_REQUEST, tx.getTransactionType());
        assertEquals(0, new BigDecimal("-400000").compareTo(tx.getNetAmountVnd()));
        assertEquals(0, new BigDecimal("600000").compareTo(tx.getBalanceAfterVnd()));

        verify(notificationEvents)
                .notifyUser(
                        eq(115L),
                        eq("Đã tạo lệnh giải ngân " + response.code()),
                        eq("Quản trị viên đã tạo lệnh giải ngân chờ chuyển khoản."),
                        eq(NotificationType.PAYMENT),
                        eq("PAYOUT"),
                        eq(502L));
        verify(audit)
                .record(
                        1L,
                        "admin",
                        AuditAction.UPDATE,
                        "PROVIDER_PAYOUT_CREATE",
                        "502",
                        "PENDING");
    }

    @Test
    void createPayoutRejectsDuplicateUncWith409() {
        ProviderProfile provider = provider(18L, "Delta UAV", ProviderVerificationStatus.VERIFIED);
        ProviderWallet wallet =
                wallet(
                        provider,
                        new BigDecimal("1000000"),
                        BigDecimal.ZERO,
                        BigDecimal.ZERO,
                        new BigDecimal("1000000"),
                        BigDecimal.ZERO);

        when(providers.findById(18L)).thenReturn(Optional.of(provider));
        when(wallets.findByProviderIdForUpdate(18L)).thenReturn(Optional.of(wallet));
        when(payouts.existsByBankTransferRefIgnoreCaseAndStatusAndIdNot(
                        "UNC-DUP", PayoutStatus.PAID, -1L))
                .thenReturn(true);

        AdminPayoutCreateRequest req =
                new AdminPayoutCreateRequest(18L, new BigDecimal("500000"), "UNC-DUP", null);

        SystemException ex =
                assertThrows(SystemException.class, () -> service.createPayout(req, "admin"));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        assertEquals("DUPLICATE_BANK_TRANSFER_REF", ex.getCode());
        assertEquals("bankTransferRef", ex.getField());
        verify(wallets, never()).save(any());
        verify(payouts, never()).save(any());
        verify(ledger, never()).save(any());
    }

    @Test
    void createPayoutRejectsInsufficientOrNonPositiveAmountWith400() {
        ProviderProfile provider = provider(21L, "Echo UAV", ProviderVerificationStatus.VERIFIED);
        ProviderWallet wallet =
                wallet(
                        provider,
                        new BigDecimal("500000"),
                        BigDecimal.ZERO,
                        BigDecimal.ZERO,
                        new BigDecimal("500000"),
                        BigDecimal.ZERO);

        when(providers.findById(21L)).thenReturn(Optional.of(provider));
        when(wallets.findByProviderIdForUpdate(21L)).thenReturn(Optional.of(wallet));

        for (BigDecimal badAmount :
                new BigDecimal[] {
                    new BigDecimal("500001"), BigDecimal.ZERO, new BigDecimal("-1000"), null
                }) {
            AdminPayoutCreateRequest req = new AdminPayoutCreateRequest(21L, badAmount, null, null);
            SystemException ex =
                    assertThrows(SystemException.class, () -> service.createPayout(req, "admin"));
            assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
            assertEquals("INSUFFICIENT_BALANCE", ex.getCode());
            assertEquals("amountVnd", ex.getField());
        }
    }

    @Test
    void createPayoutRejectsMissingProviderBankInfoOrWallet() {
        when(providers.findById(404L)).thenReturn(Optional.empty());
        SystemException missingProvider =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.createPayout(
                                        new AdminPayoutCreateRequest(
                                                404L, new BigDecimal("10000"), null, null),
                                        "admin"));
        assertEquals(HttpStatus.NOT_FOUND, missingProvider.getStatus());
        assertEquals("PROVIDER_NOT_FOUND", missingProvider.getCode());

        ProviderProfile noBank = provider(22L, "NoBank UAV", ProviderVerificationStatus.VERIFIED);
        noBank.setBankAccountNumber(null);
        when(providers.findById(22L)).thenReturn(Optional.of(noBank));
        SystemException missingBank =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.createPayout(
                                        new AdminPayoutCreateRequest(
                                                22L, new BigDecimal("10000"), null, null),
                                        "admin"));
        assertEquals(HttpStatus.BAD_REQUEST, missingBank.getStatus());
        assertEquals("BANK_INFO_REQUIRED", missingBank.getCode());

        ProviderProfile noWallet =
                provider(23L, "NoWallet UAV", ProviderVerificationStatus.VERIFIED);
        when(providers.findById(23L)).thenReturn(Optional.of(noWallet));
        when(wallets.findByProviderIdForUpdate(23L)).thenReturn(Optional.empty());
        SystemException missingWallet =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.createPayout(
                                        new AdminPayoutCreateRequest(
                                                23L, new BigDecimal("10000"), null, null),
                                        "admin"));
        assertEquals(HttpStatus.NOT_FOUND, missingWallet.getStatus());
        assertEquals("WALLET_NOT_FOUND", missingWallet.getCode());
    }

    private static ProviderProfile provider(
            Long id, String displayName, ProviderVerificationStatus status) {
        AppUser user = new AppUser();
        user.setId(100L + id);
        user.setUsername("provider_" + id);

        ProviderProfile p = new ProviderProfile();
        p.setId(id);
        p.setUser(user);
        p.setDisplayName(displayName);
        p.setVerificationStatus(status);
        p.setBankName("Vietcombank");
        p.setBankAccountNumber("001100999" + id);
        p.setBankAccountHolder(displayName.toUpperCase());
        return p;
    }

    private static ProviderWallet wallet(
            ProviderProfile provider,
            BigDecimal available,
            BigDecimal escrow,
            BigDecimal pending,
            BigDecimal earned,
            BigDecimal withdrawn) {
        ProviderWallet w = new ProviderWallet();
        w.setProvider(provider);
        w.setAvailableBalanceVnd(available);
        w.setEscrowHeldVnd(escrow);
        w.setPendingPayoutVnd(pending);
        w.setTotalEarnedVnd(earned);
        w.setTotalWithdrawnVnd(withdrawn);
        return w;
    }
}
