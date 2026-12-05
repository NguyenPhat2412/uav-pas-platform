package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dao.IFinancialOutboxDao;
import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IPaymentTransactionDao;
import com.uav.platform.dao.ISystemConfigurationDao;
import com.uav.platform.dao.base.HibernateSpecification;
import com.uav.platform.dto.record.PaymentAccountSettings;
import com.uav.platform.dto.request.PaymentGatewayConfigUpdateRequest;
import com.uav.platform.dto.request.PaymentIpnRequest;
import com.uav.platform.dto.request.SepayWebhookRequest;
import com.uav.platform.dto.response.FinancialOutboxEventResponse;
import com.uav.platform.dto.response.PaymentGatewayConfigResponse;
import com.uav.platform.dto.response.PaymentIpnResponse;
import com.uav.platform.dto.response.PaymentResponse;
import com.uav.platform.dto.response.PaymentTransactionAdminResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.FinancialOutboxEvent;
import com.uav.platform.entity.Invoice;
import com.uav.platform.entity.PaymentTransaction;
import com.uav.platform.entity.ServicePlan;
import com.uav.platform.entity.SystemConfiguration;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.enums.PaymentMethod;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.PaymentSettingsService;
import com.uav.platform.service.SystemConfigService;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@ExtendWith(MockitoExtension.class)
class BatchBBillingExamCoverageTest {

    private static AppUser customer(Long id) {
        AppUser u = new AppUser();
        u.setId(id);
        u.setUsername("cust" + id);
        u.setFullName("Customer " + id);
        u.setEmail("cust" + id + "@uav.local");
        return u;
    }

    private static Invoice invoice(Long id, String code, AppUser user) {
        Invoice inv =
                new Invoice(
                        code,
                        user,
                        null,
                        null,
                        new BigDecimal("150000"),
                        LocalDateTime.now().plusDays(7),
                        "notes");
        inv.setId(id);
        return inv;
    }

    // =========================================================================
    // 6. BillingAdminServiceImpl
    // =========================================================================

    @Test
    @SuppressWarnings("unchecked")
    void billingAdminService_listConfigUpdateAndRefund() {
        IPaymentTransactionDao payments = mock(IPaymentTransactionDao.class);
        PaymentSettingsService settingsSvc = mock(PaymentSettingsService.class);
        SystemConfigService sysCfgSvc = mock(SystemConfigService.class);
        ISystemConfigurationDao cfgDao = mock(ISystemConfigurationDao.class);
        AuditLogService audit = mock(AuditLogService.class);

        String secret32 = "0123456789abcdef0123456789abcdef";
        BillingAdminServiceImpl minimal = new BillingAdminServiceImpl(payments);
        BillingAdminServiceImpl service =
                new BillingAdminServiceImpl(
                        payments, settingsSvc, sysCfgSvc, cfgDao, true, secret32);
        ReflectionTestUtils.setField(service, "audit", audit);

        // listTransactions invalid range
        LocalDate d1 = LocalDate.of(2026, 5, 10);
        LocalDate d2 = LocalDate.of(2026, 5, 1);
        assertThrows(
                SystemException.class,
                () ->
                        service.listTransactions(
                                null, null, d1, d2, null, null, PageRequest.of(0, 10)));

        // listTransactions valid range (with & without dates)
        AppUser user = customer(1L);
        Invoice inv = invoice(2L, "INV-20260501-AAA111", user);
        PaymentTransaction txn =
                new PaymentTransaction(inv, user, "TXN-1", new BigDecimal("150000"));
        txn.setId(9L);
        txn.setStatus("MISMATCH");
        txn.setRawIpnCallback("signature=abcdef12345, token: secretval");

        when(payments.findAll(any(HibernateSpecification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(txn)));
        PageResponse<PaymentTransactionAdminResponse> page1 =
                service.listTransactions(
                        "MISMATCH", "SEPAY", d2, d1, 2L, "TXN", PageRequest.of(0, 10));
        assertEquals(1, page1.content().size());
        assertTrue(page1.content().get(0).rawCallback().contains("****"));

        PageResponse<PaymentTransactionAdminResponse> page2 =
                service.listTransactions(null, null, null, null, null, null, PageRequest.of(0, 5));
        assertEquals(1, page2.content().size());
        assertNull(BillingAdminServiceImpl.redact(null));

        // getPaymentGatewayConfig: minimal (unconfigured) vs configured
        PaymentGatewayConfigResponse uncfg = minimal.getPaymentGatewayConfig();
        assertFalse(uncfg.bankTransferConfigured());
        assertNull(uncfg.sampleQrPayload());

        PaymentAccountSettings acct =
                new PaymentAccountSettings(
                        "970415", "VietinBank", "1234567890", "UAV CO", new BigDecimal("0.10"));
        when(settingsSvc.current()).thenReturn(acct);
        PaymentGatewayConfigResponse cfg = service.getPaymentGatewayConfig();
        assertTrue(cfg.bankTransferConfigured());
        assertTrue(cfg.webhookAutoReconcileReady());
        assertNotNull(cfg.sampleQrPayload());

        // updatePaymentGatewayConfig: systemConfigService == null -> SERVICE_UNAVAILABLE
        Authentication auth = new TestingAuthenticationToken("admin", "n/a");
        PaymentGatewayConfigUpdateRequest updReq =
                new PaymentGatewayConfigUpdateRequest(
                        "970415", "VietinBank", "1234567890", "UAV CO", new BigDecimal("0.08"));
        assertThrows(SystemException.class, () -> minimal.updatePaymentGatewayConfig(updReq, auth));

        // updatePaymentGatewayConfig: mix of existing & missing config rows
        when(cfgDao.findByConfigKey(PaymentSettingsService.BANK_BIN))
                .thenReturn(Optional.of(new SystemConfiguration()));
        when(cfgDao.findByConfigKey(PaymentSettingsService.BANK_NAME)).thenReturn(Optional.empty());
        when(cfgDao.findByConfigKey(PaymentSettingsService.BANK_ACCOUNT_NUMBER))
                .thenReturn(Optional.empty());
        when(cfgDao.findByConfigKey(PaymentSettingsService.BANK_ACCOUNT_NAME))
                .thenReturn(Optional.empty());
        when(cfgDao.findByConfigKey(PaymentSettingsService.VAT_RATE)).thenReturn(Optional.empty());
        service.updatePaymentGatewayConfig(updReq, auth);
        verify(cfgDao, times(4)).save(any(SystemConfiguration.class));
        verify(sysCfgSvc, times(5)).update(anyString(), any(), eq(auth));

        // updatePaymentGatewayConfig with null vatRate & null strings
        service.updatePaymentGatewayConfig(
                new PaymentGatewayConfigUpdateRequest(null, null, null, null, null), auth);

        // refundTransaction: not found, non-refundable, success with audit, already resolved
        when(payments.findById(404L)).thenReturn(Optional.empty());
        assertThrows(
                SystemException.class, () -> service.refundTransaction(404L, "REF", "note", auth));

        PaymentTransaction paidTxn =
                new PaymentTransaction(inv, user, "TXN-2", new BigDecimal("150000"));
        paidTxn.setId(10L);
        paidTxn.setStatus("SUCCESS");
        when(payments.findById(10L)).thenReturn(Optional.of(paidTxn));
        assertThrows(
                SystemException.class, () -> service.refundTransaction(10L, "REF", "note", auth));

        when(payments.findById(9L)).thenReturn(Optional.of(txn));
        PaymentTransactionAdminResponse refunded =
                service.refundTransaction(9L, " BANK-REF-1 ", "x".repeat(520), auth);
        assertEquals("REFUNDED", refunded.resolution());
        assertEquals(500, refunded.resolutionNote().length());
        verify(audit)
                .record(
                        eq(null),
                        eq("admin"),
                        eq(AuditAction.UPDATE),
                        eq("PAYMENT_TRANSACTION"),
                        eq("9"),
                        contains("BANK-REF-1"));

        // already resolved
        assertThrows(
                SystemException.class, () -> service.refundTransaction(9L, "REF2", null, auth));

        // refund with null auth & blank note
        PaymentTransaction unmatched =
                new PaymentTransaction(null, null, "TXN-3", new BigDecimal("50000"));
        unmatched.setId(11L);
        unmatched.setStatus("UNMATCHED");
        when(payments.findById(11L)).thenReturn(Optional.of(unmatched));
        PaymentTransactionAdminResponse refunded2 =
                service.refundTransaction(11L, "REF-3", "   ", null);
        assertEquals("REF-3", refunded2.resolutionNote());
        assertNull(refunded2.resolvedBy());
    }

    // =========================================================================
    // 7. BillingPaymentOperations
    // =========================================================================

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void billingPaymentOperations_allHelpersAndValidationBranches() {
        // invoiceFilter predicate evaluation with ownerId, status, overdue=true
        Root<Invoice> root = mock(Root.class);
        CriteriaQuery<?> cq = mock(CriteriaQuery.class);
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        Path userPath = mock(Path.class);
        Path idPath = mock(Path.class);
        Path statusPath = mock(Path.class);
        Path duePath = mock(Path.class);
        Predicate p = mock(Predicate.class);

        when(root.get("user")).thenReturn(userPath);
        when(userPath.get("id")).thenReturn(idPath);
        when(root.get("status")).thenReturn(statusPath);
        when(root.get("dueDate")).thenReturn(duePath);
        when(cb.equal(any(), any(Object.class))).thenReturn(p);
        when(cb.lessThan(any(), any(LocalDateTime.class))).thenReturn(p);
        when(cb.and(any(Predicate[].class))).thenReturn(p);

        HibernateSpecification<Invoice> specAll =
                BillingPaymentOperations.invoiceFilter(
                        5L, InvoiceStatus.PENDING, true, LocalDateTime.now());
        assertNotNull(specAll.toPredicate(root, cq, cb));

        HibernateSpecification<Invoice> specEmpty =
                BillingPaymentOperations.invoiceFilter(null, null, false, LocalDateTime.now());
        assertNotNull(specEmpty.toPredicate(root, cq, cb));

        // wholeDong & buildPlanInvoice
        assertNull(BillingPaymentOperations.wholeDong(null));
        assertEquals(
                new BigDecimal("100"), BillingPaymentOperations.wholeDong(new BigDecimal("99.6")));

        AppUser user = customer(1L);
        ServicePlan plan = new ServicePlan();
        plan.setCode("PRO");
        plan.setPrice(new BigDecimal("199999.6"));
        Invoice planInv = BillingPaymentOperations.buildPlanInvoice(user, plan, 7);
        planInv.setId(55L);
        planInv.setPaidAt(LocalDateTime.now());
        assertEquals(new BigDecimal("200000"), planInv.getAmount());

        // paidPaymentResponse (settled != null and settled == null)
        PaymentTransaction settled =
                new PaymentTransaction(planInv, user, "TXN-OK", planInv.getAmount());
        settled.setId(77L);
        PaymentResponse paid1 =
                BillingPaymentOperations.paidPaymentResponse(
                        planInv, settled, PaymentMethod.BANK_TRANSFER);
        assertEquals(77L, paid1.transactionId());
        assertEquals("TXN-OK", paid1.transactionCode());

        PaymentResponse paid2 =
                BillingPaymentOperations.paidPaymentResponse(
                        planInv, null, PaymentMethod.BANK_TRANSFER);
        assertNull(paid2.transactionId());
        assertNull(paid2.transactionCode());

        // pendingTransferResponse
        PaymentResponse pending =
                BillingPaymentOperations.pendingTransferResponse(
                        planInv,
                        new BigDecimal("220000"),
                        PaymentMethod.BANK_TRANSFER,
                        "MEMO",
                        "QR");
        assertEquals("AWAITING_TRANSFER", pending.status());

        // validateIpnSuccessPayload
        assertDoesNotThrow(
                () ->
                        BillingPaymentOperations.validateIpnSuccessPayload(
                                new PaymentIpnRequest(
                                        planInv.getCode(),
                                        55L,
                                        "TXN-1",
                                        planInv.getAmount(),
                                        "SUCCESS")));
        assertThrows(
                SystemException.class,
                () ->
                        BillingPaymentOperations.validateIpnSuccessPayload(
                                new PaymentIpnRequest("C", 1L, "TXN-1", BigDecimal.TEN, "FAILED")));
        assertThrows(
                SystemException.class,
                () ->
                        BillingPaymentOperations.validateIpnSuccessPayload(
                                new PaymentIpnRequest("C", 1L, " ", BigDecimal.TEN, "SUCCESS")));
        assertThrows(
                SystemException.class,
                () ->
                        BillingPaymentOperations.validateIpnSuccessPayload(
                                new PaymentIpnRequest(
                                        "C", 1L, "X".repeat(101), BigDecimal.TEN, "SUCCESS")));

        // validateIpnInvoiceIdentifiers
        assertThrows(
                SystemException.class,
                () ->
                        BillingPaymentOperations.validateIpnInvoiceIdentifiers(
                                planInv,
                                new PaymentIpnRequest(
                                        "WRONG-CODE", 55L, "TXN-1", BigDecimal.TEN, "SUCCESS")));
        assertThrows(
                SystemException.class,
                () ->
                        BillingPaymentOperations.validateIpnInvoiceIdentifiers(
                                planInv,
                                new PaymentIpnRequest(
                                        planInv.getCode(),
                                        999L,
                                        "TXN-1",
                                        BigDecimal.TEN,
                                        "SUCCESS")));
        assertDoesNotThrow(
                () ->
                        BillingPaymentOperations.validateIpnInvoiceIdentifiers(
                                planInv,
                                new PaymentIpnRequest(
                                        planInv.getCode(),
                                        55L,
                                        "TXN-1",
                                        BigDecimal.TEN,
                                        "SUCCESS")));

        // validateDuplicateIpnTransaction
        settled.setStatus("SUCCESS");
        assertDoesNotThrow(
                () ->
                        BillingPaymentOperations.validateDuplicateIpnTransaction(
                                settled,
                                planInv,
                                new PaymentIpnRequest(
                                        planInv.getCode(),
                                        55L,
                                        "TXN-OK",
                                        planInv.getAmount(),
                                        "SUCCESS")));
        assertThrows(
                SystemException.class,
                () ->
                        BillingPaymentOperations.validateDuplicateIpnTransaction(
                                settled,
                                planInv,
                                new PaymentIpnRequest(
                                        planInv.getCode(),
                                        55L,
                                        "TXN-OK",
                                        BigDecimal.ONE,
                                        "SUCCESS")));
        assertThrows(
                SystemException.class,
                () ->
                        BillingPaymentOperations.validateDuplicateIpnTransaction(
                                settled,
                                planInv,
                                new PaymentIpnRequest(
                                        planInv.getCode(), 55L, "TXN-OK", null, "SUCCESS")));
        settled.setStatus("FAILED");
        assertThrows(
                SystemException.class,
                () ->
                        BillingPaymentOperations.validateDuplicateIpnTransaction(
                                settled,
                                planInv,
                                new PaymentIpnRequest(
                                        planInv.getCode(),
                                        55L,
                                        "TXN-OK",
                                        planInv.getAmount(),
                                        "SUCCESS")));

        // buildTransaction
        PaymentTransaction built =
                BillingPaymentOperations.buildTransaction(
                        planInv,
                        "TXN-B",
                        null,
                        "SEPAY",
                        "1".repeat(60),
                        "SUCCESS",
                        "raw",
                        LocalDateTime.now());
        assertEquals(BigDecimal.ZERO, built.getAmount());
        assertEquals(50, built.getBankAccountNumber().length());

        // validateCancelReason & applyCloseStatus
        assertNull(BillingPaymentOperations.validateCancelReason("   "));
        assertEquals("ok", BillingPaymentOperations.validateCancelReason(" ok "));
        assertThrows(
                SystemException.class,
                () -> BillingPaymentOperations.validateCancelReason("a".repeat(201)));

        planInv.setNotes(null);
        BillingPaymentOperations.applyCloseStatus(
                planInv, InvoiceStatus.CANCELLED, "n".repeat(520));
        assertEquals(500, planInv.getNotes().length());

        // paymentResult & IPN signatures
        PaymentIpnResponse res = BillingPaymentOperations.paymentResult(planInv, "TXN-OK");
        assertEquals("00", res.status());
        PaymentIpnRequest ipnReq =
                new PaymentIpnRequest(
                        planInv.getCode(), 55L, "TXN-OK", planInv.getAmount(), "SUCCESS");
        String sig = BillingPaymentOperations.computeIpnSignature("secret", ipnReq);
        assertTrue(BillingPaymentOperations.isValidIpnSignature("secret", ipnReq, sig));
        assertFalse(BillingPaymentOperations.isValidIpnSignature("secret", ipnReq, " "));
        assertFalse(BillingPaymentOperations.isValidIpnSignature("secret", ipnReq, null));
        assertFalse(BillingPaymentOperations.isValidIpnSignature("secret", ipnReq, "bad-sig"));
    }

    // =========================================================================
    // 8. SepayReconciliationOperations
    // =========================================================================

    @Test
    void sepayReconciliationOperations_allBranches() {
        // isValidWebhookSecret
        assertFalse(SepayReconciliationOperations.isValidWebhookSecret(null, "Apikey s", null));
        assertFalse(SepayReconciliationOperations.isValidWebhookSecret("", "Apikey s", null));
        assertFalse(SepayReconciliationOperations.isValidWebhookSecret("sec", null, null));
        assertTrue(SepayReconciliationOperations.isValidWebhookSecret("sec", "Apikey sec", null));
        assertTrue(SepayReconciliationOperations.isValidWebhookSecret("sec", "Bearer sec", null));
        assertTrue(SepayReconciliationOperations.isValidWebhookSecret("sec", "  ", " sec "));
        assertFalse(
                SepayReconciliationOperations.isValidWebhookSecret("sec", "Apikey wrong", null));

        // matchesReceivingAccount
        SepayWebhookRequest reqWithAcct =
                new SepayWebhookRequest(
                        1L,
                        "MB",
                        "2026-01-01",
                        "111-222",
                        null,
                        null,
                        "in",
                        BigDecimal.TEN,
                        null,
                        "999888",
                        "REF1",
                        null);
        assertTrue(SepayReconciliationOperations.matchesReceivingAccount(null, reqWithAcct));
        assertTrue(
                SepayReconciliationOperations.matchesReceivingAccount(
                        new PaymentAccountSettings("9704", "MB", "   ", "A", BigDecimal.ZERO),
                        reqWithAcct));
        assertTrue(
                SepayReconciliationOperations.matchesReceivingAccount(
                        new PaymentAccountSettings("9704", "MB", "---", "A", BigDecimal.ZERO),
                        reqWithAcct));
        assertTrue(
                SepayReconciliationOperations.matchesReceivingAccount(
                        new PaymentAccountSettings("9704", "MB", "111222", "A", BigDecimal.ZERO),
                        null));
        assertTrue(
                SepayReconciliationOperations.matchesReceivingAccount(
                        new PaymentAccountSettings("9704", "MB", "111222", "A", BigDecimal.ZERO),
                        reqWithAcct));
        assertTrue(
                SepayReconciliationOperations.matchesReceivingAccount(
                        new PaymentAccountSettings("9704", "MB", "999888", "A", BigDecimal.ZERO),
                        reqWithAcct));
        assertFalse(
                SepayReconciliationOperations.matchesReceivingAccount(
                        new PaymentAccountSettings("9704", "MB", "555555", "A", BigDecimal.ZERO),
                        reqWithAcct));

        // deriveTransactionCode
        assertEquals("SEPAY-1", SepayReconciliationOperations.deriveTransactionCode(reqWithAcct));
        SepayWebhookRequest refOnly =
                new SepayWebhookRequest(
                        null,
                        "MB",
                        null,
                        null,
                        null,
                        null,
                        "in",
                        BigDecimal.TEN,
                        null,
                        null,
                        " FT12345 ",
                        null);
        assertEquals("FT12345", SepayReconciliationOperations.deriveTransactionCode(refOnly));

        SepayWebhookRequest longRef =
                new SepayWebhookRequest(
                        null,
                        "MB",
                        null,
                        null,
                        null,
                        null,
                        "in",
                        BigDecimal.TEN,
                        null,
                        null,
                        "R".repeat(101),
                        null);
        assertThrows(
                SystemException.class,
                () -> SepayReconciliationOperations.deriveTransactionCode(longRef));

        SepayWebhookRequest noIdOrRef =
                new SepayWebhookRequest(
                        null,
                        "MB",
                        null,
                        null,
                        null,
                        null,
                        "in",
                        BigDecimal.TEN,
                        null,
                        null,
                        "   ",
                        null);
        assertThrows(
                SystemException.class,
                () -> SepayReconciliationOperations.deriveTransactionCode(noIdOrRef));
        assertThrows(
                SystemException.class,
                () -> SepayReconciliationOperations.deriveTransactionCode(null));

        // resolveInvoice
        IInvoiceDao invoiceDao = mock(IInvoiceDao.class);
        Invoice inv = invoice(1L, "INV-20260501-ABC123", customer(1L));
        assertTrue(SepayReconciliationOperations.resolveInvoice(null, invoiceDao).isEmpty());
        assertTrue(SepayReconciliationOperations.resolveInvoice(reqWithAcct, null).isEmpty());

        // 1a. Hyphenated exact match
        SepayWebhookRequest hypReq =
                new SepayWebhookRequest(
                        1L,
                        "MB",
                        null,
                        null,
                        "INV-20260501-ABC123",
                        null,
                        "in",
                        BigDecimal.TEN,
                        null,
                        null,
                        null,
                        null);
        when(invoiceDao.findByCode("INV-20260501-ABC123")).thenReturn(Optional.of(inv));
        assertTrue(SepayReconciliationOperations.resolveInvoice(hypReq, invoiceDao).isPresent());

        // 1b. Hyphenated normalized match fallback
        reset(invoiceDao);
        when(invoiceDao.findByCode("INV-20260501-ABC123")).thenReturn(Optional.empty());
        when(invoiceDao.findByNormalizedCode("INV20260501ABC123")).thenReturn(Optional.of(inv));
        assertTrue(SepayReconciliationOperations.resolveInvoice(hypReq, invoiceDao).isPresent());

        // 1c. Hyphenated miss falls through
        reset(invoiceDao);
        when(invoiceDao.findByCode(anyString())).thenReturn(Optional.empty());
        when(invoiceDao.findByNormalizedCode(anyString())).thenReturn(Optional.empty());
        assertTrue(SepayReconciliationOperations.resolveInvoice(hypReq, invoiceDao).isEmpty());

        // 2a. UAV INV memo with hyphen found by exact code
        reset(invoiceDao);
        SepayWebhookRequest memoHyphen =
                new SepayWebhookRequest(
                        1L,
                        "MB",
                        null,
                        null,
                        null,
                        "UAV INV 2026-ABC123",
                        "in",
                        BigDecimal.TEN,
                        null,
                        null,
                        null,
                        null);
        when(invoiceDao.findByCode("2026-ABC123")).thenReturn(Optional.of(inv));
        assertTrue(
                SepayReconciliationOperations.resolveInvoice(memoHyphen, invoiceDao).isPresent());

        // 2b. UAV INV memo without INV prefix found by "INV" + normalized
        reset(invoiceDao);
        SepayWebhookRequest memoNoPrefix =
                new SepayWebhookRequest(
                        1L,
                        "MB",
                        null,
                        null,
                        null,
                        "UAV INV 20260501ABC123",
                        "in",
                        BigDecimal.TEN,
                        null,
                        null,
                        null,
                        null);
        when(invoiceDao.findByNormalizedCode("20260501ABC123")).thenReturn(Optional.empty());
        when(invoiceDao.findByNormalizedCode("INV20260501ABC123")).thenReturn(Optional.of(inv));
        assertTrue(
                SepayReconciliationOperations.resolveInvoice(memoNoPrefix, invoiceDao).isPresent());

        // 2c. UAV INV memo complete miss
        reset(invoiceDao);
        when(invoiceDao.findByNormalizedCode(anyString())).thenReturn(Optional.empty());
        assertTrue(
                SepayReconciliationOperations.resolveInvoice(memoNoPrefix, invoiceDao).isEmpty());

        // 3a. Compact INV token match
        reset(invoiceDao);
        SepayWebhookRequest compactReq =
                new SepayWebhookRequest(
                        1L,
                        "MB",
                        null,
                        null,
                        null,
                        null,
                        "in",
                        BigDecimal.TEN,
                        null,
                        null,
                        null,
                        "Payment INV20260501ABC123 done");
        when(invoiceDao.findByNormalizedCode("INV20260501ABC123")).thenReturn(Optional.of(inv));
        assertTrue(
                SepayReconciliationOperations.resolveInvoice(compactReq, invoiceDao).isPresent());

        // 3b. Compact INV token miss
        reset(invoiceDao);
        when(invoiceDao.findByNormalizedCode("INV20260501ABC123")).thenReturn(Optional.empty());
        assertTrue(SepayReconciliationOperations.resolveInvoice(compactReq, invoiceDao).isEmpty());

        // summarizePayload
        assertEquals("", SepayReconciliationOperations.summarizePayload(null));
        String summary =
                SepayReconciliationOperations.summarizePayload(
                        new SepayWebhookRequest(
                                10L,
                                "MB\n",
                                "2026",
                                "123",
                                "C",
                                "hello\r\nworld",
                                "in",
                                BigDecimal.ONE,
                                null,
                                null,
                                "R",
                                "desc"));
        assertTrue(summary.contains("SepayWebhook{id=10"));
        assertFalse(summary.contains("\n"));
    }

    // =========================================================================
    // 9. FinancialOutboxAdminServiceImpl
    // =========================================================================

    @Test
    @SuppressWarnings("unchecked")
    void financialOutboxAdminService_listAndRetryBranches() {
        IFinancialOutboxDao events = mock(IFinancialOutboxDao.class);
        AuditLogService audit = mock(AuditLogService.class);
        FinancialOutboxAdminServiceImpl service =
                new FinancialOutboxAdminServiceImpl(events, audit);

        FinancialOutboxEvent failedEvt =
                new FinancialOutboxEvent("evt-1", "INVOICE_PAID", 10L, 2L, "{}");
        failedEvt.setStatus("FAILED");
        failedEvt.setAttempts(3);
        failedEvt.setLastError("timeout");

        when(events.findAll(any(HibernateSpecification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(failedEvt)));
        PageResponse<FinancialOutboxEventResponse> listed =
                service.list("FAILED", PageRequest.of(0, 20));
        assertEquals(1, listed.content().size());
        assertTrue(listed.content().get(0).retryable());

        // retry: not found
        Authentication auth = new TestingAuthenticationToken("admin", "n/a");
        when(events.findByIdForUpdate("missing")).thenReturn(Optional.empty());
        assertThrows(SystemException.class, () -> service.retry("missing", auth));

        // retry: not retryable (LOCAL_COMPLETED, PENDING without error, unknown status, null)
        FinancialOutboxEvent completed =
                new FinancialOutboxEvent("evt-2", "INVOICE_PAID", 10L, 2L, "{}");
        completed.setStatus("LOCAL_COMPLETED");
        when(events.findByIdForUpdate("evt-2")).thenReturn(Optional.of(completed));
        assertThrows(SystemException.class, () -> service.retry("evt-2", auth));

        FinancialOutboxEvent freshPending =
                new FinancialOutboxEvent("evt-3", "INVOICE_PAID", 10L, 2L, "{}");
        freshPending.setStatus("PENDING");
        assertFalse(FinancialOutboxAdminServiceImpl.retryable(freshPending));
        freshPending.setLastError("err");
        assertTrue(FinancialOutboxAdminServiceImpl.retryable(freshPending));
        freshPending.setStatus("WAITING_SUBSCRIBERS");
        assertTrue(FinancialOutboxAdminServiceImpl.retryable(freshPending));
        freshPending.setStatus("UNKNOWN");
        assertFalse(FinancialOutboxAdminServiceImpl.retryable(freshPending));
        freshPending.setStatus(null);
        assertFalse(FinancialOutboxAdminServiceImpl.retryable(freshPending));

        // retry: success
        when(events.findByIdForUpdate("evt-1")).thenReturn(Optional.of(failedEvt));
        FinancialOutboxEventResponse retried = service.retry("evt-1", auth);
        assertEquals("PENDING", retried.status());
        verify(audit)
                .record(
                        eq(null),
                        eq("admin"),
                        eq(AuditAction.STATUS_CHANGE),
                        eq("FINANCIAL_OUTBOX_EVENT"),
                        eq("evt-1"),
                        contains("FAILED -> PENDING"));
    }
}
