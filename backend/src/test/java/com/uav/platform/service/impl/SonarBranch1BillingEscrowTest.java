package com.uav.platform.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.uav.platform.dao.IFinancialOutboxDao;
import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMarketplaceListingDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionReviewDao;
import com.uav.platform.dao.IPaymentTransactionDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IProviderWalletDao;
import com.uav.platform.dao.IWalletTransactionDao;
import com.uav.platform.dto.record.PaymentAccountSettings;
import com.uav.platform.dto.request.PayInvoiceRequest;
import com.uav.platform.dto.request.PaymentIpnRequest;
import com.uav.platform.dto.request.SepayWebhookRequest;
import com.uav.platform.dto.response.InvoiceResponse;
import com.uav.platform.dto.response.PaymentIpnResponse;
import com.uav.platform.dto.response.PaymentResponse;
import com.uav.platform.dto.response.SepayWebhookResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.FinancialOutboxEvent;
import com.uav.platform.entity.Invoice;
import com.uav.platform.entity.MarketplaceListing;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionReview;
import com.uav.platform.entity.PaymentTransaction;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.ProviderWallet;
import com.uav.platform.entity.ServicePlan;
import com.uav.platform.enums.EscrowStatus;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.enums.PaymentMethod;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.BillingMapper;
import com.uav.platform.service.FinancialOutboxService;
import com.uav.platform.service.InvoiceMailService;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.NotificationService;
import com.uav.platform.service.PaymentSettingsService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.QuotaService;
import com.uav.platform.service.SystemConfigService;
import com.uav.platform.service.WebhookEventQueue;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;

class SonarBranch1BillingEscrowTest {

    private static final String SECRET_32 = "0123456789abcdef0123456789abcdef";

    @AfterEach
    void cleanupSync() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    private static PlatformTransactionManager simpleTxManager() {
        return new PlatformTransactionManager() {
            @Override
            public TransactionStatus getTransaction(TransactionDefinition definition) {
                return new SimpleTransactionStatus();
            }

            @Override
            public void commit(TransactionStatus status) {}

            @Override
            public void rollback(TransactionStatus status) {}
        };
    }

    private static AppUser user(Long id, String username) {
        AppUser u = new AppUser();
        u.setId(id);
        u.setUsername(username);
        return u;
    }

    private static Invoice invoice(Long id, String code, AppUser user, BigDecimal amount) {
        Invoice inv =
                new Invoice(
                        code, user, null, null, amount, LocalDateTime.now().plusDays(7), "note");
        inv.setId(id);
        return inv;
    }

    // ==================== FinancialOutboxServiceImpl ====================

    @Test
    void financialOutboxService_coversRecordRetryProcessFailureAndMailBranches() throws Exception {
        IFinancialOutboxDao events = mock(IFinancialOutboxDao.class);
        NotificationService notifications = mock(NotificationService.class);
        WebhookEventQueue webhooks = mock(WebhookEventQueue.class);
        InvoiceMailService mail = mock(InvoiceMailService.class);

        FinancialOutboxServiceImpl svc =
                new FinancialOutboxServiceImpl(events, notifications, webhooks, simpleTxManager());
        ReflectionTestUtils.setField(svc, "workerEnabled", true);
        ReflectionTestUtils.setField(svc, "asyncAfterCommit", false);
        svc.setInvoiceMailService(mail);

        assertThat(svc.handlesPaymentNotification()).isTrue();

        AppUser u = user(5L, "cust");
        Invoice inv = invoice(10L, "INV-10", u, new BigDecimal("500000"));

        // recordInvoiceIssued when synchronization is active -> registers afterCommit
        when(events.existsById("INVOICE_ISSUED:10")).thenReturn(false);
        TransactionSynchronizationManager.initSynchronization();
        svc.recordInvoiceIssued(inv);
        List<TransactionSynchronization> syncs =
                TransactionSynchronizationManager.getSynchronizations();
        assertThat(syncs).hasSize(1);
        when(events.findByIdForUpdate("INVOICE_ISSUED:10")).thenReturn(Optional.empty());
        syncs.get(0).afterCommit();
        TransactionSynchronizationManager.clearSynchronization();

        // recordPaymentCompleted when already exists -> skips save; no tx sync active
        when(events.existsById("PAYMENT_COMPLETED:10")).thenReturn(true);
        svc.recordPaymentCompleted(inv);

        // invoice with null id
        Invoice noIdInv = invoice(null, "INV-NULL", u, BigDecimal.TEN);
        when(events.existsById("INVOICE_ISSUED:null")).thenReturn(true);
        svc.recordInvoiceIssued(noIdInv);
        when(events.existsById("PAYMENT_COMPLETED:null")).thenReturn(true);
        svc.recordPaymentCompleted(noIdInv);

        // workerEnabled == false -> retryDue & scheduleAfterCommit skip
        ReflectionTestUtils.setField(svc, "workerEnabled", false);
        svc.retryDue();
        verify(events, never()).dueIds(any(), any());

        ReflectionTestUtils.setField(svc, "workerEnabled", true);
        when(events.dueIds(any(), any())).thenReturn(List.of("E1"));
        when(events.findByIdForUpdate("E1")).thenReturn(Optional.empty());
        svc.retryDue();

        // process: already LOCAL_COMPLETED
        FinancialOutboxEvent done =
                new FinancialOutboxEvent(
                        "E-DONE",
                        "INVOICE_ISSUED",
                        10L,
                        5L,
                        "{\"invoiceId\":10,\"invoiceCode\":\"INV-10\",\"amount\":100}");
        done.setStatus("LOCAL_COMPLETED");
        when(events.findByIdForUpdate("E-DONE")).thenReturn(Optional.of(done));
        svc.process("E-DONE");
        verify(notifications, never()).sendNotification(any());

        // process: normal INVOICE_ISSUED, notificationCreated=false -> sends notification & mail
        FinancialOutboxEvent issued =
                new FinancialOutboxEvent(
                        "E-ISSUED",
                        "INVOICE_ISSUED",
                        10L,
                        5L,
                        "{\"invoiceId\":10,\"invoiceCode\":\"INV-10\",\"amount\":100}");
        when(events.findByIdForUpdate("E-ISSUED")).thenReturn(Optional.of(issued));
        svc.process("E-ISSUED");
        assertThat(issued.getStatus()).isEqualTo("LOCAL_COMPLETED");
        assertThat(issued.isNotificationCreated()).isTrue();
        verify(mail).sendForOutboxEvent(10L, "INVOICE_ISSUED");

        // process: PAYMENT_COMPLETED with notificationCreated=true, mail throws RuntimeException
        FinancialOutboxEvent paid =
                new FinancialOutboxEvent(
                        "E-PAID",
                        "PAYMENT_COMPLETED",
                        11L,
                        5L,
                        "{\"invoiceId\":11,\"invoiceCode\":\"INV-11\",\"amount\":100}");
        paid.setNotificationCreated(true);
        when(events.findByIdForUpdate("E-PAID")).thenReturn(Optional.of(paid));
        doThrow(new RuntimeException("smtp down"))
                .when(mail)
                .sendForOutboxEvent(11L, "PAYMENT_COMPLETED");
        svc.process("E-PAID");
        assertThat(paid.getStatus()).isEqualTo("LOCAL_COMPLETED");

        // process: PAYMENT_COMPLETED with notificationCreated=false, asyncAfterCommit=true
        ReflectionTestUtils.setField(svc, "asyncAfterCommit", true);
        FinancialOutboxEvent paidAsync =
                new FinancialOutboxEvent(
                        "E-ASYNC",
                        "PAYMENT_COMPLETED",
                        12L,
                        5L,
                        "{\"invoiceId\":12,\"invoiceCode\":\"INV-12\",\"amount\":100}");
        when(events.findByIdForUpdate("E-ASYNC")).thenReturn(Optional.of(paidAsync));
        svc.process("E-ASYNC");
        assertThat(paidAsync.getStatus()).isEqualTo("LOCAL_COMPLETED");

        // process: mailService null & invoiceId null
        svc.setInvoiceMailService(null);
        FinancialOutboxEvent noMail =
                new FinancialOutboxEvent(
                        "E-NOMAIL",
                        "INVOICE_ISSUED",
                        null,
                        5L,
                        "{\"invoiceId\":12,\"invoiceCode\":\"INV-12\",\"amount\":100}");
        when(events.findByIdForUpdate("E-NOMAIL")).thenReturn(Optional.of(noMail));
        svc.process("E-NOMAIL");

        // process: invalid JSON -> catch block increments attempts (< MAX_ATTEMPTS)
        FinancialOutboxEvent badJson =
                new FinancialOutboxEvent("E-BAD", "INVOICE_ISSUED", 13L, 5L, "{bad-json");
        badJson.setAttempts(1);
        when(events.findByIdForUpdate("E-BAD")).thenReturn(Optional.of(badJson));
        svc.process("E-BAD");
        assertThat(badJson.getAttempts()).isEqualTo(2);
        assertThat(badJson.getStatus()).isNotEqualTo("FAILED");
        assertThat(badJson.getLastError()).isEqualTo("LOCAL_EVENT_PROCESSING_FAILED");

        // process: reaches MAX_ATTEMPTS -> status = FAILED
        badJson.setAttempts(FinancialOutboxServiceImpl.MAX_ATTEMPTS - 1);
        svc.process("E-BAD");
        assertThat(badJson.getStatus()).isEqualTo("FAILED");

        // process: catch block when second findByIdForUpdate returns empty or LOCAL_COMPLETED
        FinancialOutboxEvent vanish =
                new FinancialOutboxEvent("E-VANISH", "INVOICE_ISSUED", 14L, 5L, "{bad");
        when(events.findByIdForUpdate("E-VANISH"))
                .thenReturn(Optional.of(vanish), Optional.empty());
        svc.process("E-VANISH");

        FinancialOutboxEvent raced =
                new FinancialOutboxEvent("E-RACE", "INVOICE_ISSUED", 15L, 5L, "{bad");
        FinancialOutboxEvent racedDone =
                new FinancialOutboxEvent("E-RACE", "INVOICE_ISSUED", 15L, 5L, "{bad");
        racedDone.setStatus("LOCAL_COMPLETED");
        when(events.findByIdForUpdate("E-RACE"))
                .thenReturn(Optional.of(raced), Optional.of(racedDone));
        svc.process("E-RACE");

        // JsonProcessingException during record()
        ObjectMapper brokenMapper = mock(ObjectMapper.class);
        when(brokenMapper.writeValueAsString(any()))
                .thenThrow(new JsonProcessingException("boom") {});
        ReflectionTestUtils.setField(svc, "json", brokenMapper);
        when(events.existsById("INVOICE_ISSUED:99")).thenReturn(false);
        Invoice inv99 = invoice(99L, "INV-99", u, BigDecimal.TEN);
        assertThatThrownBy(() -> svc.recordInvoiceIssued(inv99))
                .isInstanceOf(IllegalStateException.class);

        svc.shutdownAfterCommitExecutor();
    }

    // ==================== BillingPaymentProcessingOperations ====================

    @Test
    void billingPaymentProcessing_coversResolvePayIpnAndCompletePaymentBranches() {
        IInvoiceDao invoiceDao = mock(IInvoiceDao.class);
        IPaymentTransactionDao paymentDao = mock(IPaymentTransactionDao.class);
        IMissionDao missionDao = mock(IMissionDao.class);
        QuotaService quotaService = mock(QuotaService.class);
        FinancialOutboxService outbox = mock(FinancialOutboxService.class);
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        PaymentSettingsService settingsSvc = mock(PaymentSettingsService.class);
        MarketplaceEscrowService escrow = mock(MarketplaceEscrowService.class);

        BillingPaymentProcessingOperations ops =
                new BillingPaymentProcessingOperations(
                        invoiceDao,
                        paymentDao,
                        missionDao,
                        quotaService,
                        outbox,
                        jdbc,
                        settingsSvc,
                        escrow,
                        SECRET_32,
                        true);

        // resolveSettledTransaction
        BillingPaymentProcessingOperations noDaoOps =
                new BillingPaymentProcessingOperations(
                        invoiceDao, null, null, null, null, jdbc, null, null, SECRET_32, true);
        assertThat(noDaoOps.resolveSettledTransaction(1L)).isNull();
        assertThat(ops.resolveSettledTransaction(null)).isNull();

        PaymentTransaction settledTx = new PaymentTransaction();
        settledTx.setId(50L);
        settledTx.setTransactionCode("TX-50");
        settledTx.setStatus("SUCCESS");
        when(paymentDao.findFirstByInvoiceIdAndStatusOrderByCompletedAtDescIdDesc(1L, "SUCCESS"))
                .thenReturn(Optional.of(settledTx));
        assertThat(ops.resolveSettledTransaction(1L)).isSameAs(settledTx);

        // fallback to findByInvoiceId: SUCCESS, non-SUCCESS, null, RuntimeException
        when(paymentDao.findFirstByInvoiceIdAndStatusOrderByCompletedAtDescIdDesc(2L, "SUCCESS"))
                .thenReturn(Optional.empty());
        when(paymentDao.findByInvoiceId(2L)).thenReturn(Optional.of(settledTx));
        assertThat(ops.resolveSettledTransaction(2L)).isSameAs(settledTx);

        PaymentTransaction pendingTx = new PaymentTransaction();
        pendingTx.setStatus("PENDING");
        when(paymentDao.findFirstByInvoiceIdAndStatusOrderByCompletedAtDescIdDesc(3L, "SUCCESS"))
                .thenReturn(Optional.empty());
        when(paymentDao.findByInvoiceId(3L)).thenReturn(Optional.of(pendingTx));
        assertThat(ops.resolveSettledTransaction(3L)).isNull();

        when(paymentDao.findFirstByInvoiceIdAndStatusOrderByCompletedAtDescIdDesc(4L, "SUCCESS"))
                .thenReturn(Optional.empty());
        when(paymentDao.findByInvoiceId(4L)).thenReturn(Optional.empty());
        assertThat(ops.resolveSettledTransaction(4L)).isNull();

        when(paymentDao.findFirstByInvoiceIdAndStatusOrderByCompletedAtDescIdDesc(5L, "SUCCESS"))
                .thenReturn(Optional.empty());
        when(paymentDao.findByInvoiceId(5L)).thenThrow(new RuntimeException("non-unique"));
        assertThat(ops.resolveSettledTransaction(5L)).isNull();

        // payInvoice: unconfigured settings / null service
        AppUser u = user(1L, "cust");
        Invoice pendingInv = invoice(1L, "INV-1", u, new BigDecimal("100000"));
        pendingInv.setStatus(InvoiceStatus.PENDING);

        assertThatThrownBy(() -> noDaoOps.payInvoice(pendingInv, null))
                .isInstanceOf(SystemException.class);
        when(settingsSvc.current()).thenReturn(null);
        assertThatThrownBy(() -> ops.payInvoice(pendingInv, null))
                .isInstanceOf(SystemException.class);
        when(settingsSvc.current())
                .thenReturn(new PaymentAccountSettings("bad", "MB", "1", "", BigDecimal.ZERO));
        assertThatThrownBy(() -> ops.payInvoice(pendingInv, null))
                .isInstanceOf(SystemException.class);

        PaymentAccountSettings validSettings =
                new PaymentAccountSettings(
                        "970422", "MBBank", "0123456789", "UAV PAS", BigDecimal.ZERO);
        when(settingsSvc.current()).thenReturn(validSettings);

        assertThatThrownBy(
                        () ->
                                ops.payInvoice(
                                        pendingInv, new PayInvoiceRequest(PaymentMethod.VNPAY)))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(
                        () -> ops.payInvoice(pendingInv, new PayInvoiceRequest(PaymentMethod.MOMO)))
                .isInstanceOf(SystemException.class);

        // payInvoice: PAID invoice
        Invoice paidInv = invoice(1L, "INV-PAID", u, new BigDecimal("100000"));
        paidInv.setStatus(InvoiceStatus.PAID);
        PaymentResponse paidResp = ops.payInvoice(paidInv, new PayInvoiceRequest(null));
        assertThat(paidResp.invoiceStatus()).isEqualTo(InvoiceStatus.PAID);

        // payInvoice: CANCELLED invoice
        Invoice cancelledInv = invoice(9L, "INV-CAN", u, BigDecimal.TEN);
        cancelledInv.setStatus(InvoiceStatus.CANCELLED);
        assertThatThrownBy(() -> ops.payInvoice(cancelledInv, null))
                .isInstanceOf(SystemException.class);

        // payInvoice: PENDING with null amount
        Invoice zeroAmtInv = invoice(10L, "INV-ZERO", u, null);
        zeroAmtInv.setStatus(InvoiceStatus.PENDING);
        PaymentResponse pendingResp =
                ops.payInvoice(zeroAmtInv, new PayInvoiceRequest(PaymentMethod.BANK_TRANSFER));
        assertThat(pendingResp.invoiceStatus()).isEqualTo(InvoiceStatus.PENDING);

        // processPaymentIpn: null request, disabled provider, short secret, invalid sig
        AtomicInteger rejectedCount = new AtomicInteger();
        AtomicInteger notifiedCount = new AtomicInteger();
        AtomicInteger publishedCount = new AtomicInteger();
        BillingPaymentProcessingOperations.RejectedPaymentRecorder rej =
                (i, r, s) -> rejectedCount.incrementAndGet();

        assertThatThrownBy(() -> ops.processPaymentIpn(null, "sig", rej, i -> {}, i -> {}))
                .isInstanceOf(SystemException.class);

        BillingPaymentProcessingOperations disabledOps =
                new BillingPaymentProcessingOperations(
                        invoiceDao,
                        paymentDao,
                        missionDao,
                        quotaService,
                        outbox,
                        jdbc,
                        settingsSvc,
                        escrow,
                        SECRET_32,
                        false);
        PaymentIpnRequest ipnReq =
                new PaymentIpnRequest("INV-1", 1L, "TX-100", new BigDecimal("100000"), "SUCCESS");
        assertThatThrownBy(
                        () -> disabledOps.processPaymentIpn(ipnReq, "sig", rej, i -> {}, i -> {}))
                .isInstanceOf(SystemException.class);

        BillingPaymentProcessingOperations shortSecretOps =
                new BillingPaymentProcessingOperations(
                        invoiceDao,
                        paymentDao,
                        missionDao,
                        quotaService,
                        outbox,
                        jdbc,
                        settingsSvc,
                        escrow,
                        "short",
                        true);
        assertThatThrownBy(
                        () ->
                                shortSecretOps.processPaymentIpn(
                                        ipnReq, "sig", rej, i -> {}, i -> {}))
                .isInstanceOf(SystemException.class);

        assertThatThrownBy(() -> ops.processPaymentIpn(ipnReq, "wrong-sig", rej, i -> {}, i -> {}))
                .isInstanceOf(SystemException.class);

        // Valid signature, lookup by code empty & invoiceId null -> INVOICE_NOT_FOUND
        PaymentIpnRequest missingReq =
                new PaymentIpnRequest("  ", null, "TX-MISS", new BigDecimal("100000"), "SUCCESS");
        String missingSig = BillingPaymentOperations.computeIpnSignature(SECRET_32, missingReq);
        assertThatThrownBy(
                        () -> ops.processPaymentIpn(missingReq, missingSig, rej, i -> {}, i -> {}))
                .isInstanceOf(SystemException.class);

        // Lookup by code not found, fallback to invoiceId found -> duplicate existing txn
        PaymentIpnRequest byIdReq =
                new PaymentIpnRequest(null, 1L, "TX-DUP", new BigDecimal("100000"), "SUCCESS");
        String byIdSig = BillingPaymentOperations.computeIpnSignature(SECRET_32, byIdReq);
        PaymentTransaction dupTx =
                new PaymentTransaction(pendingInv, u, "TX-DUP", new BigDecimal("100000"));
        dupTx.setStatus("SUCCESS");
        when(invoiceDao.findById(1L)).thenReturn(Optional.of(pendingInv));
        when(paymentDao.findByTransactionCode("TX-DUP")).thenReturn(Optional.of(dupTx));
        PaymentIpnResponse dupResp = ops.processPaymentIpn(byIdReq, byIdSig, rej, i -> {}, i -> {});
        assertThat(dupResp.transactionCode()).isEqualTo("TX-DUP");

        // Non-pending invoice -> UNMATCHED
        PaymentIpnRequest nonPendingReq =
                new PaymentIpnRequest(
                        "INV-PAID", null, "TX-NP", new BigDecimal("100000"), "SUCCESS");
        String nonPendingSig =
                BillingPaymentOperations.computeIpnSignature(SECRET_32, nonPendingReq);
        when(invoiceDao.findByCode("INV-PAID")).thenReturn(Optional.of(paidInv));
        when(paymentDao.findByTransactionCode("TX-NP")).thenReturn(Optional.empty());
        assertThatThrownBy(
                        () ->
                                ops.processPaymentIpn(
                                        nonPendingReq, nonPendingSig, rej, i -> {}, i -> {}))
                .isInstanceOf(SystemException.class);
        assertThat(rejectedCount.get()).isEqualTo(1);

        // Amount mismatch: null amount, <= 0, wrong amount (and invoice.amount == null)
        PaymentIpnRequest nullAmtReq =
                new PaymentIpnRequest("INV-ZERO", null, "TX-NULLAMT", null, "SUCCESS");
        String nullAmtSig = BillingPaymentOperations.computeIpnSignature(SECRET_32, nullAmtReq);
        when(invoiceDao.findByCode("INV-ZERO")).thenReturn(Optional.of(zeroAmtInv));
        when(paymentDao.findByTransactionCode("TX-NULLAMT")).thenReturn(Optional.empty());
        assertThatThrownBy(
                        () -> ops.processPaymentIpn(nullAmtReq, nullAmtSig, rej, i -> {}, i -> {}))
                .isInstanceOf(SystemException.class);

        PaymentIpnRequest negAmtReq =
                new PaymentIpnRequest("INV-1", null, "TX-NEG", new BigDecimal("-1"), "SUCCESS");
        String negAmtSig = BillingPaymentOperations.computeIpnSignature(SECRET_32, negAmtReq);
        when(invoiceDao.findByCode("INV-1")).thenReturn(Optional.of(pendingInv));
        when(paymentDao.findByTransactionCode("TX-NEG")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> ops.processPaymentIpn(negAmtReq, negAmtSig, rej, i -> {}, i -> {}))
                .isInstanceOf(SystemException.class);

        PaymentIpnRequest wrongAmtReq =
                new PaymentIpnRequest(
                        "INV-1", null, "TX-WRONG", new BigDecimal("50000"), "SUCCESS");
        String wrongAmtSig = BillingPaymentOperations.computeIpnSignature(SECRET_32, wrongAmtReq);
        when(paymentDao.findByTransactionCode("TX-WRONG")).thenReturn(Optional.empty());
        assertThatThrownBy(
                        () ->
                                ops.processPaymentIpn(
                                        wrongAmtReq, wrongAmtSig, rej, i -> {}, i -> {}))
                .isInstanceOf(SystemException.class);

        // Happy path IPN with mission & financialEvents.handlesPaymentNotification() == true
        Mission m = new Mission();
        m.setId(77L);
        pendingInv.setMission(m);
        when(paymentDao.findByTransactionCode("TX-100")).thenReturn(Optional.empty());
        when(outbox.handlesPaymentNotification()).thenReturn(true);
        String okSig = BillingPaymentOperations.computeIpnSignature(SECRET_32, ipnReq);
        PaymentIpnResponse okResp =
                ops.processPaymentIpn(
                        ipnReq,
                        okSig,
                        rej,
                        i -> notifiedCount.incrementAndGet(),
                        i -> publishedCount.incrementAndGet());
        assertThat(okResp.transactionCode()).isEqualTo("TX-100");
        assertThat(m.getBillingStatus()).isEqualTo("PAID");
        verify(escrow).onInvoicePaid(1L);
        verify(missionDao).save(m);
        assertThat(notifiedCount.get()).isEqualTo(0);
        assertThat(publishedCount.get()).isEqualTo(1);

        // completePayment branches: plan invoice + handlesPaymentNotification=false + null id
        ServicePlan plan = new ServicePlan();
        plan.setCode("PRO");
        Invoice planInv =
                new Invoice(
                        "INV-PLAN",
                        u,
                        null,
                        plan,
                        new BigDecimal("200000"),
                        LocalDateTime.now().plusDays(5),
                        "");
        planInv.setId(null); // escrow skipped
        when(outbox.handlesPaymentNotification()).thenReturn(false);
        ops.completePayment(
                planInv,
                "TX-PLAN",
                new BigDecimal("200000"),
                "GW",
                null,
                "raw",
                i -> notifiedCount.incrementAndGet(),
                i -> publishedCount.incrementAndGet());
        verify(quotaService).applyPaidPlan(1L, plan);
        assertThat(notifiedCount.get()).isEqualTo(1);

        // completePayment with null missionDao, null quotaService, null financialEvents, null
        // escrow
        BillingPaymentProcessingOperations minimalOps =
                new BillingPaymentProcessingOperations(
                        invoiceDao,
                        paymentDao,
                        null,
                        null,
                        null,
                        jdbc,
                        settingsSvc,
                        null,
                        SECRET_32,
                        true);
        Invoice missionNoDaoInv = invoice(20L, "INV-M2", u, new BigDecimal("10000"));
        missionNoDaoInv.setMission(new Mission());
        minimalOps.completePayment(
                missionNoDaoInv,
                "TX-M2",
                new BigDecimal("10000"),
                "GW",
                null,
                "raw",
                i -> notifiedCount.incrementAndGet(),
                i -> publishedCount.incrementAndGet());
        Invoice planNoQuotaInv =
                new Invoice(
                        "INV-P2",
                        u,
                        null,
                        plan,
                        new BigDecimal("10000"),
                        LocalDateTime.now().plusDays(1),
                        "");
        minimalOps.completePayment(
                planNoQuotaInv,
                "TX-P2",
                new BigDecimal("10000"),
                "GW",
                null,
                "raw",
                i -> notifiedCount.incrementAndGet(),
                i -> publishedCount.incrementAndGet());
        Invoice bareInv = invoice(21L, "INV-BARE", u, new BigDecimal("10000"));
        minimalOps.completePayment(
                bareInv,
                "TX-BARE",
                new BigDecimal("10000"),
                "GW",
                null,
                "raw",
                i -> notifiedCount.incrementAndGet(),
                i -> publishedCount.incrementAndGet());
        assertThat(notifiedCount.get()).isEqualTo(4);
    }

    // ==================== SepayWebhookOperations ====================

    @Test
    void sepayWebhookOperations_coversWebhookConfirmAndRejectedTransferBranches() {
        IInvoiceDao invoiceDao = mock(IInvoiceDao.class);
        IPaymentTransactionDao paymentDao = mock(IPaymentTransactionDao.class);
        PermissionService permissions = mock(PermissionService.class);
        BillingMapper mapper = mock(BillingMapper.class);
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        SepayWebhookOperations ops =
                new SepayWebhookOperations(invoiceDao, paymentDao, permissions, mapper);

        PaymentAccountSettings acct =
                new PaymentAccountSettings("970422", "MB", "0999888777", "UAV", BigDecimal.ZERO);
        SepayWebhookOperations.PaymentSettler settler =
                mock(SepayWebhookOperations.PaymentSettler.class);

        // providerEnabled=false, short secret, invalid secret, null request
        assertThatThrownBy(
                        () ->
                                ops.processSepayWebhook(
                                        null,
                                        "Apikey " + SECRET_32,
                                        null,
                                        false,
                                        SECRET_32,
                                        () -> acct,
                                        jdbc,
                                        null,
                                        settler))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(
                        () ->
                                ops.processSepayWebhook(
                                        null,
                                        "Apikey short",
                                        null,
                                        true,
                                        "short",
                                        () -> acct,
                                        jdbc,
                                        null,
                                        settler))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(
                        () ->
                                ops.processSepayWebhook(
                                        null,
                                        "Apikey wrong",
                                        null,
                                        true,
                                        SECRET_32,
                                        () -> acct,
                                        jdbc,
                                        null,
                                        settler))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(
                        () ->
                                ops.processSepayWebhook(
                                        null,
                                        "Apikey " + SECRET_32,
                                        null,
                                        true,
                                        SECRET_32,
                                        () -> acct,
                                        jdbc,
                                        null,
                                        settler))
                .isInstanceOf(SystemException.class);

        // transferType null and "out"
        SepayWebhookRequest nullType =
                new SepayWebhookRequest(
                        1L,
                        "MB",
                        null,
                        "0999888777",
                        null,
                        null,
                        null,
                        BigDecimal.TEN,
                        null,
                        null,
                        null,
                        null);
        assertThat(
                        ops.processSepayWebhook(
                                        nullType,
                                        "Apikey " + SECRET_32,
                                        null,
                                        true,
                                        SECRET_32,
                                        () -> acct,
                                        jdbc,
                                        null,
                                        settler)
                                .status())
                .isEqualTo("IGNORED_OUTGOING");

        SepayWebhookRequest outType =
                new SepayWebhookRequest(
                        2L,
                        "MB",
                        null,
                        "0999888777",
                        null,
                        null,
                        "out",
                        BigDecimal.TEN,
                        null,
                        null,
                        null,
                        null);
        assertThat(
                        ops.processSepayWebhook(
                                        outType,
                                        "Apikey " + SECRET_32,
                                        null,
                                        true,
                                        SECRET_32,
                                        () -> acct,
                                        jdbc,
                                        null,
                                        settler)
                                .status())
                .isEqualTo("IGNORED_OUTGOING");

        // mismatching receiving account
        SepayWebhookRequest wrongAcct =
                new SepayWebhookRequest(
                        3L,
                        "MB",
                        null,
                        "1111222233",
                        null,
                        "INV-2026-AAA",
                        "in",
                        BigDecimal.TEN,
                        null,
                        null,
                        null,
                        null);
        assertThat(
                        ops.processSepayWebhook(
                                        wrongAcct,
                                        "Apikey " + SECRET_32,
                                        null,
                                        true,
                                        SECRET_32,
                                        () -> acct,
                                        jdbc,
                                        null,
                                        settler)
                                .status())
                .isEqualTo("IGNORED_ACCOUNT");

        // Duplicate transaction (with invoice null & non-null) and jdbc null
        SepayWebhookRequest dupReq =
                new SepayWebhookRequest(
                        4L,
                        "MB",
                        null,
                        "0999888777",
                        null,
                        "INV-2026-AAA",
                        "in",
                        BigDecimal.TEN,
                        null,
                        null,
                        null,
                        null);
        PaymentTransaction existingNoInv = new PaymentTransaction();
        when(paymentDao.findByTransactionCode("SEPAY-4")).thenReturn(Optional.of(existingNoInv));
        assertThat(
                        ops.processSepayWebhook(
                                        dupReq,
                                        "Apikey " + SECRET_32,
                                        null,
                                        true,
                                        SECRET_32,
                                        null,
                                        null,
                                        null,
                                        settler)
                                .status())
                .isEqualTo("DUPLICATE_IGNORED");

        AppUser u = user(1L, "cust");
        Invoice inv = invoice(50L, "INV-2026-AAA", u, new BigDecimal("100000"));
        PaymentTransaction existingWithInv =
                new PaymentTransaction(inv, u, "SEPAY-4", new BigDecimal("100000"));
        when(paymentDao.findByTransactionCode("SEPAY-4")).thenReturn(Optional.of(existingWithInv));
        assertThat(
                        ops.processSepayWebhook(
                                        dupReq,
                                        "Apikey " + SECRET_32,
                                        null,
                                        true,
                                        SECRET_32,
                                        () -> acct,
                                        jdbc,
                                        null,
                                        settler)
                                .invoiceCode())
                .isEqualTo("INV-2026-AAA");

        // Unmatched memo
        SepayWebhookRequest unmatchedReq =
                new SepayWebhookRequest(
                        5L,
                        "MB",
                        null,
                        "0999888777",
                        null,
                        "random text",
                        "in",
                        BigDecimal.TEN,
                        null,
                        null,
                        null,
                        null);
        when(paymentDao.findByTransactionCode("SEPAY-5")).thenReturn(Optional.empty());
        assertThat(
                        ops.processSepayWebhook(
                                        unmatchedReq,
                                        "Apikey " + SECRET_32,
                                        null,
                                        true,
                                        SECRET_32,
                                        () -> acct,
                                        jdbc,
                                        null,
                                        settler)
                                .status())
                .isEqualTo("UNMATCHED_MEMO");

        // Invoice not pending -> records rejected transfer via TransactionTemplate!
        inv.setStatus(InvoiceStatus.PAID);
        SepayWebhookRequest nonPendingReq =
                new SepayWebhookRequest(
                        6L,
                        "MB",
                        null,
                        "0999888777",
                        "INV-2026-AAA",
                        null,
                        "in",
                        null,
                        null,
                        null,
                        null,
                        null);
        when(paymentDao.findByTransactionCode("SEPAY-6")).thenReturn(Optional.empty());
        when(invoiceDao.findByCode("INV-2026-AAA")).thenReturn(Optional.of(inv));
        SepayWebhookResponse npResp =
                ops.processSepayWebhook(
                        nonPendingReq,
                        "Apikey " + SECRET_32,
                        null,
                        true,
                        SECRET_32,
                        () -> acct,
                        jdbc,
                        simpleTxManager(),
                        settler);
        assertThat(npResp.status()).isEqualTo("INVOICE_NOT_PENDING");
        verify(paymentDao).save(any(PaymentTransaction.class));

        // Amount mismatch: transferAmount null, <= 0, wrong amount (and invoice.amount == null)
        inv.setStatus(InvoiceStatus.PENDING);
        inv.setAmount(null);
        SepayWebhookRequest nullAmt =
                new SepayWebhookRequest(
                        7L,
                        "MB",
                        null,
                        "0999888777",
                        "INV-2026-AAA",
                        null,
                        "in",
                        null,
                        null,
                        null,
                        null,
                        null);
        when(paymentDao.findByTransactionCode("SEPAY-7")).thenReturn(Optional.empty());
        assertThat(
                        ops.processSepayWebhook(
                                        nullAmt,
                                        "Apikey " + SECRET_32,
                                        null,
                                        true,
                                        SECRET_32,
                                        () -> acct,
                                        jdbc,
                                        null,
                                        settler)
                                .status())
                .isEqualTo("AMOUNT_MISMATCH");

        inv.setAmount(new BigDecimal("100000"));
        SepayWebhookRequest zeroAmt =
                new SepayWebhookRequest(
                        8L,
                        "MB",
                        null,
                        "0999888777",
                        "INV-2026-AAA",
                        null,
                        "in",
                        BigDecimal.ZERO,
                        null,
                        null,
                        null,
                        null);
        when(paymentDao.findByTransactionCode("SEPAY-8")).thenReturn(Optional.empty());
        assertThat(
                        ops.processSepayWebhook(
                                        zeroAmt,
                                        "Apikey " + SECRET_32,
                                        null,
                                        true,
                                        SECRET_32,
                                        () -> acct,
                                        jdbc,
                                        null,
                                        settler)
                                .status())
                .isEqualTo("AMOUNT_MISMATCH");

        SepayWebhookRequest wrongAmt =
                new SepayWebhookRequest(
                        9L,
                        "MB",
                        null,
                        "0999888777",
                        "INV-2026-AAA",
                        null,
                        "in",
                        new BigDecimal("50000"),
                        null,
                        null,
                        null,
                        null);
        when(paymentDao.findByTransactionCode("SEPAY-9")).thenReturn(Optional.empty());
        assertThat(
                        ops.processSepayWebhook(
                                        wrongAmt,
                                        "Apikey " + SECRET_32,
                                        null,
                                        true,
                                        SECRET_32,
                                        () -> acct,
                                        jdbc,
                                        null,
                                        settler)
                                .status())
                .isEqualTo("AMOUNT_MISMATCH");

        // Happy path PAID
        SepayWebhookRequest okReq =
                new SepayWebhookRequest(
                        10L,
                        "MB",
                        null,
                        "0999888777",
                        "INV-2026-AAA",
                        null,
                        "in",
                        new BigDecimal("100000"),
                        null,
                        null,
                        null,
                        null);
        when(paymentDao.findByTransactionCode("SEPAY-10")).thenReturn(Optional.empty());
        SepayWebhookResponse okResp =
                ops.processSepayWebhook(
                        okReq,
                        "Apikey " + SECRET_32,
                        null,
                        true,
                        SECRET_32,
                        () -> acct,
                        jdbc,
                        null,
                        settler);
        assertThat(okResp.status()).isEqualTo("PAID");
        verify(settler)
                .settle(
                        eq(inv),
                        eq("SEPAY-10"),
                        eq(new BigDecimal("100000")),
                        eq("VIETQR_SEPAY_AUTO"),
                        eq("0999888777"),
                        anyString());

        // recordRejectedTransfer: already exists & txManager throwing RuntimeException
        when(paymentDao.findByTransactionCode("DUP-REJ")).thenReturn(Optional.of(existingNoInv));
        ops.recordRejectedTransfer(
                null, inv, "DUP-REJ", BigDecimal.TEN, "GW", null, "raw", "MISMATCH");

        PlatformTransactionManager brokenTx = mock(PlatformTransactionManager.class);
        when(brokenTx.getTransaction(any())).thenThrow(new RuntimeException("db down"));
        ops.recordRejectedTransfer(
                brokenTx, inv, "ERR-REJ", BigDecimal.TEN, "GW", null, "raw", "MISMATCH");

        // confirmBankTransfer: forbidden, notFound, notPending, duplicate ref, happy path
        Authentication auth = new TestingAuthenticationToken("admin", "pw");
        when(permissions.has(auth, "USER_MANAGE")).thenReturn(false);
        assertThatThrownBy(() -> ops.confirmBankTransfer(50L, "REF-1", auth, u, jdbc, settler))
                .isInstanceOf(SystemException.class);

        when(permissions.has(auth, "USER_MANAGE")).thenReturn(true);
        when(invoiceDao.findById(999L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> ops.confirmBankTransfer(999L, "REF-1", auth, u, jdbc, settler))
                .isInstanceOf(SystemException.class);

        Invoice paidInv = invoice(51L, "INV-51", u, BigDecimal.TEN);
        paidInv.setStatus(InvoiceStatus.PAID);
        when(invoiceDao.findById(51L)).thenReturn(Optional.of(paidInv));
        assertThatThrownBy(() -> ops.confirmBankTransfer(51L, "REF-1", auth, u, jdbc, settler))
                .isInstanceOf(SystemException.class);

        when(invoiceDao.findById(50L)).thenReturn(Optional.of(inv));
        when(paymentDao.findByTransactionCode("REF-DUP")).thenReturn(Optional.of(existingNoInv));
        assertThatThrownBy(() -> ops.confirmBankTransfer(50L, " REF-DUP ", auth, u, jdbc, settler))
                .isInstanceOf(SystemException.class);

        when(paymentDao.findByTransactionCode("REF-OK")).thenReturn(Optional.empty());
        InvoiceResponse expectedResp = mock(InvoiceResponse.class);
        when(mapper.toInvoiceResponse(inv)).thenReturn(expectedResp);
        assertThat(ops.confirmBankTransfer(50L, " REF-OK ", auth, u, jdbc, settler))
                .isSameAs(expectedResp);
    }

    // ==================== MarketplaceEscrowServiceImpl ====================

    @Test
    @SuppressWarnings("unchecked")
    void marketplaceEscrowService_coversFeeIssuePayReviewCancelAndRatingsBranches() {
        IProviderProfileDao providers = mock(IProviderProfileDao.class);
        IMarketplaceListingDao listings = mock(IMarketplaceListingDao.class);
        IProviderWalletDao wallets = mock(IProviderWalletDao.class);
        IWalletTransactionDao ledger = mock(IWalletTransactionDao.class);
        IInvoiceDao invoices = mock(IInvoiceDao.class);
        IMissionDao missions = mock(IMissionDao.class);
        IMissionReviewDao reviews = mock(IMissionReviewDao.class);
        SystemConfigService sysConfig = mock(SystemConfigService.class);
        ObjectProvider<NotificationService> notifProvider = mock(ObjectProvider.class);
        NotificationService notifSvc = mock(NotificationService.class);
        FinancialOutboxService outbox = mock(FinancialOutboxService.class);

        MarketplaceEscrowServiceImpl svc =
                new MarketplaceEscrowServiceImpl(
                        providers, listings, wallets, ledger, invoices, missions, reviews,
                        sysConfig);
        ReflectionTestUtils.setField(svc, "notifications", notifProvider);
        ReflectionTestUtils.setField(svc, "financialEvents", outbox);
        ReflectionTestUtils.setField(
                svc, "refunds", mock(com.uav.platform.service.CustomerRefundService.class));

        // effectivePlatformFeeRate branches
        ProviderProfile provOverride = new ProviderProfile();
        provOverride.setId(1L);
        provOverride.setCommissionRateOverride(new BigDecimal("0.15"));
        when(providers.findById(1L)).thenReturn(Optional.of(provOverride));
        assertThat(svc.effectivePlatformFeeRate(1L)).isEqualByComparingTo("0.15");

        ProviderProfile provNeg = new ProviderProfile();
        provNeg.setId(2L);
        provNeg.setCommissionRateOverride(new BigDecimal("-0.05"));
        when(providers.findById(2L)).thenReturn(Optional.of(provNeg));
        when(sysConfig.valueOrDefault(MarketplaceEscrowServiceImpl.PLATFORM_FEE_RATE_KEY, "0.10"))
                .thenReturn("0.12");
        assertThat(svc.effectivePlatformFeeRate(2L)).isEqualByComparingTo("0.12");

        // config out of range (> 0.50, < 0, invalid number) and null systemConfig
        when(sysConfig.valueOrDefault(MarketplaceEscrowServiceImpl.PLATFORM_FEE_RATE_KEY, "0.10"))
                .thenReturn("0.80");
        assertThat(svc.effectivePlatformFeeRate(null)).isEqualByComparingTo("0.10");

        when(sysConfig.valueOrDefault(MarketplaceEscrowServiceImpl.PLATFORM_FEE_RATE_KEY, "0.10"))
                .thenReturn("-0.1");
        assertThat(svc.effectivePlatformFeeRate(null)).isEqualByComparingTo("0.10");

        when(sysConfig.valueOrDefault(MarketplaceEscrowServiceImpl.PLATFORM_FEE_RATE_KEY, "0.10"))
                .thenReturn("not-a-number");
        assertThat(svc.effectivePlatformFeeRate(null)).isEqualByComparingTo("0.10");

        MarketplaceEscrowServiceImpl noCfgSvc =
                new MarketplaceEscrowServiceImpl(
                        providers, listings, wallets, ledger, invoices, missions, reviews, null);
        assertThat(noCfgSvc.effectivePlatformFeeRate(null)).isEqualByComparingTo("0.10");

        // issueOrSyncEscrowInvoiceForMission branches
        when(missions.findById(99L)).thenReturn(Optional.empty());
        svc.issueOrSyncEscrowInvoiceForMission(99L);

        Mission mNoQuote = new Mission();
        mNoQuote.setId(100L);
        when(missions.findById(100L)).thenReturn(Optional.of(mNoQuote));
        svc.issueOrSyncEscrowInvoiceForMission(100L);

        Mission mZero = new Mission();
        mZero.setId(101L);
        mZero.setQuotedSubtotalVnd(BigDecimal.ZERO);
        when(missions.findById(101L)).thenReturn(Optional.of(mZero));
        svc.issueOrSyncEscrowInvoiceForMission(101L);

        AppUser cust = user(10L, "cust");
        AppUser provUser = user(20L, "prov");
        ProviderProfile prov = new ProviderProfile();
        prov.setId(5L);
        prov.setUser(provUser);
        MarketplaceListing listing = new MarketplaceListing();
        listing.setId(7L);
        listing.setTitle("A".repeat(480));

        // existing PENDING or PAID -> early return
        Mission mExisting = new Mission();
        mExisting.setId(102L);
        mExisting.setQuotedSubtotalVnd(new BigDecimal("1000000"));
        Invoice existingPending = invoice(1L, "INV-E1", cust, new BigDecimal("1000000"));
        existingPending.setStatus(InvoiceStatus.PENDING);
        when(missions.findById(102L)).thenReturn(Optional.of(mExisting));
        when(invoices.findByMissionIdOrderByIdDesc(102L)).thenReturn(List.of(existingPending));
        svc.issueOrSyncEscrowInvoiceForMission(102L);

        Invoice existingPaid = invoice(2L, "INV-E2", cust, new BigDecimal("1000000"));
        existingPaid.setStatus(InvoiceStatus.PAID);
        when(invoices.findByMissionIdOrderByIdDesc(102L)).thenReturn(List.of(existingPaid));
        svc.issueOrSyncEscrowInvoiceForMission(102L);
        verify(invoices, never()).save(any());

        // existing CANCELLED + long listing title + positive security deposit + provider present ->
        // truncated note & -R1
        Mission mWithProv = new Mission();
        mWithProv.setId(103L);
        mWithProv.setCode("MSN-103");
        mWithProv.setCustomer(cust);
        mWithProv.setProvider(prov);
        mWithProv.setListing(listing);
        mWithProv.setQuotedSubtotalVnd(new BigDecimal("1000000"));
        mWithProv.setSecurityDepositVnd(new BigDecimal("200000"));
        Invoice cancelledOld = invoice(3L, "INV-OLD", cust, new BigDecimal("1000000"));
        cancelledOld.setStatus(InvoiceStatus.CANCELLED);
        when(missions.findById(103L)).thenReturn(Optional.of(mWithProv));
        when(invoices.findByMissionIdOrderByIdDesc(103L)).thenReturn(List.of(cancelledOld));
        when(providers.findById(5L)).thenReturn(Optional.of(prov));
        when(sysConfig.valueOrDefault(MarketplaceEscrowServiceImpl.PLATFORM_FEE_RATE_KEY, "0.10"))
                .thenReturn("0.10");
        when(sysConfig.valueOrDefault("billing.invoice_due_days", "7")).thenReturn("7");
        when(invoices.save(any(Invoice.class))).thenAnswer(inv -> inv.getArgument(0));
        svc.issueOrSyncEscrowInvoiceForMission(103L);
        verify(outbox).recordInvoiceIssued(any(Invoice.class));

        // mission without provider, without listing, deposit == 0, no financialEvents
        Mission mNoProv = new Mission();
        mNoProv.setId(104L);
        mNoProv.setCode("MSN-104");
        mNoProv.setCustomer(cust);
        mNoProv.setQuotedSubtotalVnd(new BigDecimal("500000"));
        mNoProv.setSecurityDepositVnd(BigDecimal.ZERO);
        when(missions.findById(104L)).thenReturn(Optional.of(mNoProv));
        when(invoices.findByMissionIdOrderByIdDesc(104L)).thenReturn(List.of());
        noCfgSvc.issueOrSyncEscrowInvoiceForMission(104L);

        // onInvoicePaid guard returns: null, not PAID, provider null, already
        // HELD/DISPUTED/RELEASED/REFUNDED
        when(invoices.findByIdForUpdate(1000L)).thenReturn(Optional.empty());
        svc.onInvoicePaid(1000L);

        Invoice notPaid = invoice(1001L, "INV-NP", cust, new BigDecimal("100000"));
        notPaid.setStatus(InvoiceStatus.PENDING);
        notPaid.setProvider(prov);
        when(invoices.findByIdForUpdate(1001L)).thenReturn(Optional.of(notPaid));
        svc.onInvoicePaid(1001L);

        Invoice noProvInv = invoice(1002L, "INV-NOPROV", cust, new BigDecimal("100000"));
        noProvInv.setStatus(InvoiceStatus.PAID);
        when(invoices.findByIdForUpdate(1002L)).thenReturn(Optional.of(noProvInv));
        svc.onInvoicePaid(1002L);

        for (EscrowStatus terminal :
                List.of(
                        EscrowStatus.HELD,
                        EscrowStatus.DISPUTED,
                        EscrowStatus.RELEASED,
                        EscrowStatus.REFUNDED)) {
            Invoice skipInv = invoice(1003L, "INV-SKIP", cust, new BigDecimal("100000"));
            skipInv.setStatus(InvoiceStatus.PAID);
            skipInv.setProvider(prov);
            skipInv.setEscrowStatus(terminal);
            when(invoices.findByIdForUpdate(1003L)).thenReturn(Optional.of(skipInv));
            svc.onInvoicePaid(1003L);
        }

        // onInvoicePaid: creates wallet if missing (lines 405-407), recalculates null fee/net,
        // notification throws RuntimeException (line 73), review accepted -> auto release!
        ProviderWallet wallet = new ProviderWallet();
        wallet.setProvider(prov);
        wallet.setEscrowHeldVnd(BigDecimal.ZERO);
        wallet.setAvailableBalanceVnd(BigDecimal.ZERO);
        wallet.setTotalEarnedVnd(BigDecimal.ZERO);

        Invoice payAndRelease = invoice(2001L, "INV-2001", cust, new BigDecimal("1000000"));
        payAndRelease.setStatus(InvoiceStatus.PAID);
        payAndRelease.setProvider(prov);
        payAndRelease.setMission(mWithProv);
        payAndRelease.setEscrowStatus(EscrowStatus.UNFUNDED);

        MissionReview acceptedReview = new MissionReview();
        acceptedReview.setDeliverablesAccepted(true);
        acceptedReview.setOverallRating(5);

        when(invoices.findByIdForUpdate(2001L)).thenReturn(Optional.of(payAndRelease));
        when(wallets.findByProviderId(5L)).thenReturn(Optional.empty());
        when(wallets.findByProviderIdForUpdate(5L)).thenReturn(Optional.of(wallet));
        when(notifProvider.getIfAvailable()).thenReturn(notifSvc);
        doThrow(new RuntimeException("ws err")).when(notifSvc).sendNotification(any());
        when(reviews.findByMissionId(103L)).thenReturn(Optional.of(acceptedReview));

        svc.onInvoicePaid(2001L);
        verify(wallets).saveAndFlush(any(ProviderWallet.class));
        assertThat(payAndRelease.getEscrowStatus()).isEqualTo(EscrowStatus.RELEASED);
        assertThat(wallet.getAvailableBalanceVnd()).isEqualByComparingTo("900000");

        // onInvoicePaid: pre-populated fee/net, review NOT accepted -> DISPUTED; notifProvider
        // returns null
        Invoice payAndDispute = invoice(2002L, "INV-2002", cust, new BigDecimal("500000"));
        payAndDispute.setStatus(InvoiceStatus.PAID);
        payAndDispute.setProvider(prov);
        payAndDispute.setMission(mWithProv);
        payAndDispute.setEscrowStatus(EscrowStatus.UNFUNDED);
        payAndDispute.setPlatformFeeRate(new BigDecimal("0.10"));
        payAndDispute.setPlatformFeeVnd(new BigDecimal("50000"));
        payAndDispute.setProviderNetVnd(new BigDecimal("450000"));

        MissionReview disputedReview = new MissionReview();
        disputedReview.setDeliverablesAccepted(false);

        when(invoices.findByIdForUpdate(2002L)).thenReturn(Optional.of(payAndDispute));
        when(wallets.findByProviderId(5L)).thenReturn(Optional.of(wallet));
        when(notifProvider.getIfAvailable()).thenReturn(null);
        when(reviews.findByMissionId(103L)).thenReturn(Optional.of(disputedReview));

        svc.onInvoicePaid(2002L);
        assertThat(payAndDispute.getEscrowStatus()).isEqualTo(EscrowStatus.DISPUTED);

        // onInvoicePaid: mission == null and notifyProvider with null user / null userId / null
        // notifications
        ProviderProfile provNoUser = new ProviderProfile();
        provNoUser.setId(6L);
        Invoice noMissionInv = invoice(2003L, "INV-2003", cust, new BigDecimal("100000"));
        noMissionInv.setStatus(InvoiceStatus.PAID);
        noMissionInv.setProvider(provNoUser);
        noMissionInv.setEscrowStatus(EscrowStatus.UNFUNDED);
        ProviderWallet wallet6 = new ProviderWallet();
        wallet6.setProvider(provNoUser);
        when(invoices.findByIdForUpdate(2003L)).thenReturn(Optional.of(noMissionInv));
        when(providers.findById(6L)).thenReturn(Optional.of(provNoUser));
        when(wallets.findByProviderId(6L)).thenReturn(Optional.of(wallet6));
        when(wallets.findByProviderIdForUpdate(6L)).thenReturn(Optional.of(wallet6));
        svc.onInvoicePaid(2003L);
        assertThat(noMissionInv.getEscrowStatus()).isEqualTo(EscrowStatus.HELD);

        // onMissionReviewed: mission null, review null, empty ratings (0), rated + null ratings
        when(missions.findById(888L)).thenReturn(Optional.empty());
        svc.onMissionReviewed(888L);

        when(missions.findById(103L)).thenReturn(Optional.of(mWithProv));
        when(reviews.findByMissionListingId(7L)).thenReturn(List.of());
        when(reviews.findByMissionProviderId(5L)).thenReturn(List.of());
        when(reviews.findByMissionId(103L)).thenReturn(Optional.empty());
        svc.onMissionReviewed(103L);
        assertThat(listing.getRatingAvg()).isEqualByComparingTo("0");
        assertThat(prov.getRatingAvg()).isEqualByComparingTo("0");

        // onMissionReviewed with accepted=true: HELD, DISPUTED, RELEASED, null locked, null
        // provider;
        // plus wallet escrowHeld < net (clamped to 0) and null net/fee and mission==null
        MissionReview rNullRating = new MissionReview();
        rNullRating.setOverallRating(null);
        when(reviews.findByMissionListingId(7L)).thenReturn(List.of(acceptedReview, rNullRating));
        when(reviews.findByMissionProviderId(5L)).thenReturn(List.of(acceptedReview, rNullRating));
        when(reviews.findByMissionId(103L)).thenReturn(Optional.of(acceptedReview));

        Invoice invDisputed = invoice(3001L, "INV-3001", cust, new BigDecimal("200000"));
        invDisputed.setStatus(InvoiceStatus.PAID);
        invDisputed.setProvider(prov);
        invDisputed.setEscrowStatus(EscrowStatus.DISPUTED);
        invDisputed.setProviderNetVnd(null);
        invDisputed.setPlatformFeeVnd(null);
        wallet.setEscrowHeldVnd(new BigDecimal("10"));

        Invoice invHeld = invoice(3002L, "INV-3002", cust, new BigDecimal("200000"));
        invHeld.setStatus(InvoiceStatus.PAID);
        invHeld.setProvider(prov);
        invHeld.setEscrowStatus(EscrowStatus.HELD);
        invHeld.setProviderNetVnd(new BigDecimal("180000"));
        invHeld.setPlatformFeeVnd(new BigDecimal("20000"));

        Invoice invAlreadyRel = invoice(3003L, "INV-3003", cust, new BigDecimal("100000"));
        invAlreadyRel.setStatus(InvoiceStatus.PAID);
        invAlreadyRel.setProvider(prov);
        invAlreadyRel.setEscrowStatus(EscrowStatus.RELEASED);

        Invoice invNoProv = invoice(3004L, "INV-3004", cust, new BigDecimal("100000"));
        Invoice invGone = invoice(3005L, "INV-3005", cust, new BigDecimal("100000"));

        when(invoices.findByMissionIdAndStatus(103L, InvoiceStatus.PAID))
                .thenReturn(List.of(invDisputed, invHeld, invAlreadyRel, invNoProv, invGone));
        when(invoices.findByIdForUpdate(3001L)).thenReturn(Optional.of(invDisputed));
        when(invoices.findByIdForUpdate(3002L)).thenReturn(Optional.of(invHeld));
        when(invoices.findByIdForUpdate(3003L)).thenReturn(Optional.of(invAlreadyRel));
        when(invoices.findByIdForUpdate(3004L)).thenReturn(Optional.of(invNoProv));
        when(invoices.findByIdForUpdate(3005L)).thenReturn(Optional.empty());

        svc.onMissionReviewed(103L);
        assertThat(invDisputed.getEscrowStatus()).isEqualTo(EscrowStatus.RELEASED);
        assertThat(invHeld.getEscrowStatus()).isEqualTo(EscrowStatus.RELEASED);

        // onMissionReviewed with accepted=false: HELD -> DISPUTED, DISPUTED -> unchanged
        invHeld.setEscrowStatus(EscrowStatus.HELD);
        invDisputed.setEscrowStatus(EscrowStatus.DISPUTED);
        when(reviews.findByMissionId(103L)).thenReturn(Optional.of(disputedReview));
        when(invoices.findByMissionIdAndStatus(103L, InvoiceStatus.PAID))
                .thenReturn(List.of(invHeld, invDisputed));
        svc.onMissionReviewed(103L);
        assertThat(invHeld.getEscrowStatus()).isEqualTo(EscrowStatus.DISPUTED);

        // onMissionReviewed: mission with null listing & null provider
        when(missions.findById(104L)).thenReturn(Optional.of(mNoProv));
        svc.onMissionReviewed(104L);

        // onMissionCancelledOrFailed: null missionId, blank reason, PENDING & PAID loops
        svc.onMissionCancelledOrFailed(null, "x");

        Invoice openPending = invoice(4001L, "INV-4001", cust, new BigDecimal("100000"));
        openPending.setStatus(InvoiceStatus.PENDING);
        openPending.setNotes("N".repeat(495));
        Invoice openAlreadyPaid = invoice(4002L, "INV-4002", cust, new BigDecimal("100000"));
        openAlreadyPaid.setStatus(InvoiceStatus.PAID);
        Invoice openMissing = invoice(4003L, "INV-4003", cust, new BigDecimal("100000"));

        Invoice paidHeld = invoice(4004L, "INV-4004", cust, new BigDecimal("100000"));
        paidHeld.setStatus(InvoiceStatus.PAID);
        paidHeld.setProvider(prov);
        paidHeld.setEscrowStatus(EscrowStatus.HELD);
        paidHeld.setProviderNetVnd(new BigDecimal("90000"));
        paidHeld.setNotes("   ");

        Invoice paidDisputed = invoice(4005L, "INV-4005", cust, new BigDecimal("100000"));
        paidDisputed.setStatus(InvoiceStatus.PAID);
        paidDisputed.setProvider(prov);
        paidDisputed.setEscrowStatus(EscrowStatus.DISPUTED);
        paidDisputed.setProviderNetVnd(null);

        Invoice paidReleased = invoice(4006L, "INV-4006", cust, new BigDecimal("100000"));
        paidReleased.setStatus(InvoiceStatus.PAID);
        paidReleased.setProvider(prov);
        paidReleased.setEscrowStatus(EscrowStatus.RELEASED);

        Invoice paidNoProv = invoice(4007L, "INV-4007", cust, new BigDecimal("100000"));
        Invoice paidGone = invoice(4008L, "INV-4008", cust, new BigDecimal("100000"));

        when(missions.findById(103L)).thenReturn(Optional.of(mWithProv));
        when(invoices.findByMissionIdAndStatus(103L, InvoiceStatus.PENDING))
                .thenReturn(List.of(openPending, openAlreadyPaid, openMissing));
        when(invoices.findByMissionIdAndStatus(103L, InvoiceStatus.PAID))
                .thenReturn(List.of(paidHeld, paidDisputed, paidReleased, paidNoProv, paidGone));
        when(invoices.findByIdForUpdate(4001L)).thenReturn(Optional.of(openPending));
        when(invoices.findByIdForUpdate(4002L)).thenReturn(Optional.of(openAlreadyPaid));
        when(invoices.findByIdForUpdate(4003L)).thenReturn(Optional.empty());
        when(invoices.findByIdForUpdate(4004L)).thenReturn(Optional.of(paidHeld));
        when(invoices.findByIdForUpdate(4005L)).thenReturn(Optional.of(paidDisputed));
        when(invoices.findByIdForUpdate(4006L)).thenReturn(Optional.of(paidReleased));
        when(invoices.findByIdForUpdate(4007L)).thenReturn(Optional.of(paidNoProv));
        when(invoices.findByIdForUpdate(4008L)).thenReturn(Optional.empty());

        wallet.setEscrowHeldVnd(new BigDecimal("50000")); // < 90000 -> clamps to ZERO
        svc.onMissionCancelledOrFailed(103L, "  ");
        assertThat(openPending.getStatus()).isEqualTo(InvoiceStatus.CANCELLED);
        assertThat(openPending.getNotes()).hasSize(500);
        assertThat(paidHeld.getEscrowStatus()).isEqualTo(EscrowStatus.REFUNDED);
        assertThat(paidDisputed.getEscrowStatus()).isEqualTo(EscrowStatus.REFUNDED);
        assertThat(wallet.getEscrowHeldVnd()).isEqualByComparingTo("0");

        // onMissionCancelledOrFailed when mission is null and reason is non-blank
        openPending.setStatus(InvoiceStatus.PENDING);
        paidHeld.setEscrowStatus(EscrowStatus.HELD);
        wallet.setEscrowHeldVnd(new BigDecimal("200000"));
        when(missions.findById(500L)).thenReturn(Optional.empty());
        when(invoices.findByMissionIdAndStatus(500L, InvoiceStatus.PENDING))
                .thenReturn(List.of(openPending));
        when(invoices.findByMissionIdAndStatus(500L, InvoiceStatus.PAID))
                .thenReturn(List.of(paidHeld));
        svc.onMissionCancelledOrFailed(500L, "Weather cancel");
        assertThat(paidHeld.getEscrowStatus()).isEqualTo(EscrowStatus.REFUNDED);

        // hasReleasedEscrow
        assertThat(svc.hasReleasedEscrow(null)).isFalse();
        when(invoices.findByMissionIdAndStatus(103L, InvoiceStatus.PAID))
                .thenReturn(List.of(paidReleased));
        assertThat(svc.hasReleasedEscrow(103L)).isTrue();
        when(invoices.findByMissionIdAndStatus(103L, InvoiceStatus.PAID))
                .thenReturn(List.of(paidHeld));
        assertThat(svc.hasReleasedEscrow(103L)).isFalse();
    }
}
