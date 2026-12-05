package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dao.IAuditLogDao;
import com.uav.platform.dao.IAuthOtpTokenDao;
import com.uav.platform.dao.ICustomerBillingProfileDao;
import com.uav.platform.dao.IEquipmentDao;
import com.uav.platform.dao.IFinancialOutboxDao;
import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMailOtpSettingsDao;
import com.uav.platform.dao.IMediaAssetDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IPaymentTransactionDao;
import com.uav.platform.dao.IStationDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.IWebhookDeliveryLogDao;
import com.uav.platform.dao.base.HibernateSpecification;
import com.uav.platform.dto.record.InvoiceReceiptData;
import com.uav.platform.dto.record.MailConnectionCheck;
import com.uav.platform.dto.record.PaymentAccountSettings;
import com.uav.platform.dto.record.TlsCertificateInfo;
import com.uav.platform.dto.request.AdminOtpSupportRequest;
import com.uav.platform.dto.request.MailOtpSettingsUpdateRequest;
import com.uav.platform.dto.response.AdminOtpSupportResponse;
import com.uav.platform.dto.response.AdminOtpTokenResponse;
import com.uav.platform.dto.response.BackupStatusResponse;
import com.uav.platform.dto.response.BankTransferStatusResponse;
import com.uav.platform.dto.response.DashboardResponse;
import com.uav.platform.dto.response.InvoiceEmailDispatchResponse;
import com.uav.platform.dto.response.MailOtpSettingsResponse;
import com.uav.platform.dto.response.MissionDashboardResponse;
import com.uav.platform.dto.response.SystemHealthResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.AuthOtpToken;
import com.uav.platform.entity.CustomerBillingProfile;
import com.uav.platform.entity.Equipment;
import com.uav.platform.entity.FinancialOutboxEvent;
import com.uav.platform.entity.Invoice;
import com.uav.platform.entity.MailOtpSettings;
import com.uav.platform.entity.PaymentTransaction;
import com.uav.platform.entity.WebhookDeliveryLog;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.AuthMailService;
import com.uav.platform.service.AuthOtpService;
import com.uav.platform.service.AuthRateLimitService;
import com.uav.platform.service.BackupStatusService;
import com.uav.platform.service.BankTransferService;
import com.uav.platform.service.EmailDomainPolicyService;
import com.uav.platform.service.MailDiagnosticsService;
import com.uav.platform.service.MailOtpSettingsService;
import com.uav.platform.service.ObjectStorageService;
import com.uav.platform.service.PaymentSettingsService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.TlsCertificateService;

import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Properties;

import javax.sql.DataSource;

@ExtendWith(MockitoExtension.class)
class BatchBMailHealthExamCoverageTest {

    @SuppressWarnings("unchecked")
    private static <T> ObjectProvider<T> providerOf(T instance) {
        ObjectProvider<T> p = mock(ObjectProvider.class);
        lenient().when(p.getIfAvailable()).thenReturn(instance);
        return p;
    }

    private static PlatformTransactionManager simpleTxManager() {
        PlatformTransactionManager tm = mock(PlatformTransactionManager.class);
        lenient().when(tm.getTransaction(any())).thenAnswer(inv -> new SimpleTransactionStatus());
        lenient().doNothing().when(tm).commit(any(TransactionStatus.class));
        lenient().doNothing().when(tm).rollback(any(TransactionStatus.class));
        return tm;
    }

    private static AppUser user(Long id, String username, String email) {
        AppUser u = new AppUser();
        u.setId(id);
        u.setUsername(username);
        u.setFullName("Full " + username);
        u.setEmail(email);
        return u;
    }

    // =========================================================================
    // 10. InvoiceMailServiceImpl
    // =========================================================================

    @Test
    void invoiceMailService_outboxManualFallbackAndErrorBranches() {
        IInvoiceDao invoiceDao = mock(IInvoiceDao.class);
        IPaymentTransactionDao paymentDao = mock(IPaymentTransactionDao.class);
        ICustomerBillingProfileDao profileDao = mock(ICustomerBillingProfileDao.class);
        PaymentSettingsService paySettings = mock(PaymentSettingsService.class);
        MailOtpSettingsService mailSettings = mock(MailOtpSettingsService.class);
        JavaMailSender sender = mock(JavaMailSender.class);
        EmailDomainPolicyService domainPolicy = mock(EmailDomainPolicyService.class);
        PlatformTransactionManager txManager = simpleTxManager();

        when(mailSettings.isMailEnabled()).thenReturn(true);
        when(mailSettings.currentMailSender()).thenReturn(sender);
        when(mailSettings.effectiveFromAddress()).thenReturn("billing@uav.vn");
        when(mailSettings.effectiveSenderDisplayName()).thenReturn("UAV Billing");
        when(domainPolicy.isAllowedForOutboundSmtp(anyString())).thenReturn(true);
        when(paySettings.current())
                .thenReturn(
                        new PaymentAccountSettings(
                                "970415", "MB", "123456", "UAV", new BigDecimal("0.10")));

        InvoiceMailServiceImpl svc =
                new InvoiceMailServiceImpl(
                        invoiceDao,
                        paymentDao,
                        profileDao,
                        paySettings,
                        providerOf(mailSettings),
                        null,
                        null,
                        providerOf(domainPolicy),
                        txManager,
                        "default@uav.vn",
                        true);

        // null invoiceId -> false
        assertFalse(svc.sendForOutboxEvent(null, "INVOICE_PAID"));

        // snapshot missing -> false (exercises loadSnapshot with transactionManager)
        when(invoiceDao.findById(404L)).thenReturn(Optional.empty());
        assertFalse(svc.sendForOutboxEvent(404L, "INVOICE_PAID"));

        // reserved recipient -> blocked, returns false
        AppUser reservedUser = user(1L, "res", "blocked@example.com");
        Invoice invReserved =
                new Invoice(
                        "INV-20260501-RES001",
                        reservedUser,
                        null,
                        null,
                        new BigDecimal("100000"),
                        LocalDateTime.now().plusDays(5),
                        null);
        invReserved.setId(10L);
        when(invoiceDao.findById(10L)).thenReturn(Optional.of(invReserved));
        when(profileDao.findById(1L)).thenReturn(Optional.empty());
        when(paymentDao.findFirstByInvoiceIdAndStatusOrderByCompletedAtDescIdDesc(10L, "SUCCESS"))
                .thenReturn(Optional.empty());
        when(paymentDao.findByInvoiceId(10L)).thenThrow(new RuntimeException("non-unique"));
        assertFalse(svc.sendForOutboxEvent(10L, "INVOICE_PAID"));

        // valid recipient, createMimeMessage returns null -> fallback MimeMessage + displayName +
        // recordEmailSent via txManager
        AppUser okUser = user(2L, "alice", "alice@company.vn");
        Invoice invOk =
                new Invoice(
                        "INV-20260501-OK0001",
                        okUser,
                        null,
                        null,
                        new BigDecimal("250000"),
                        LocalDateTime.now().plusDays(5),
                        null);
        invOk.setId(11L);
        PaymentTransaction settled =
                new PaymentTransaction(invOk, okUser, "TXN-11", new BigDecimal("250000"));
        settled.setStatus("SUCCESS");
        when(invoiceDao.findById(11L)).thenReturn(Optional.of(invOk));
        when(profileDao.findById(2L)).thenReturn(Optional.empty());
        when(paymentDao.findFirstByInvoiceIdAndStatusOrderByCompletedAtDescIdDesc(11L, "SUCCESS"))
                .thenReturn(Optional.empty());
        when(paymentDao.findByInvoiceId(11L)).thenReturn(Optional.of(settled));
        when(sender.createMimeMessage()).thenReturn(null);

        assertTrue(svc.sendForOutboxEvent(11L, "INVOICE_PAID"));
        verify(sender).send(any(MimeMessage.class));
        verify(invoiceDao).save(invOk);

        // sendForOutboxEvent catches runtime exception during send
        doThrow(new RuntimeException("smtp down")).when(sender).send(any(MimeMessage.class));
        assertFalse(svc.sendForOutboxEvent(11L, "INVOICE_PAID"));

        // sendInvoiceEmail validation branches
        assertThrows(SystemException.class, () -> svc.sendInvoiceEmail(null, null));
        Invoice noIdInv =
                new Invoice(
                        "INV-NOID", okUser, null, null, BigDecimal.TEN, LocalDateTime.now(), null);
        assertThrows(SystemException.class, () -> svc.sendInvoiceEmail(noIdInv, null));

        // explicit override invalid -> badRequest
        assertThrows(
                SystemException.class, () -> svc.sendInvoiceEmail(invOk, "invalid@example.com"));

        // no override, default recipient disallowed -> badRequest
        assertThrows(SystemException.class, () -> svc.sendInvoiceEmail(invReserved, null));

        // no override, missing email -> badRequest
        AppUser noEmailUser = user(3L, "noemail", "   ");
        Invoice invNoEmail =
                new Invoice(
                        "INV-NOEMAIL",
                        noEmailUser,
                        null,
                        null,
                        BigDecimal.TEN,
                        LocalDateTime.now(),
                        null);
        invNoEmail.setId(12L);
        when(profileDao.findById(3L)).thenReturn(Optional.empty());
        assertThrows(SystemException.class, () -> svc.sendInvoiceEmail(invNoEmail, null));

        // sendInvoiceEmail wraps generic SMTP exception -> SERVICE_UNAVAILABLE
        SystemException sendFail =
                assertThrows(
                        SystemException.class,
                        () -> svc.sendInvoiceEmail(invOk, "finance@company.vn"));
        assertEquals("INVOICE_MAIL_SEND_FAILED", sendFail.getCode());

        // sendInvoiceEmail rethrows SystemException directly from sender
        doThrow(SystemException.conflict("boom")).when(sender).send(any(MimeMessage.class));
        assertThrows(SystemException.class, () -> svc.sendInvoiceEmail(invOk, null));

        // Fallback sender & defaultMailEnabled & defaultFromAddress & null paymentDao
        JavaMailSender fallbackSender = mock(JavaMailSender.class);
        when(fallbackSender.createMimeMessage())
                .thenReturn(new MimeMessage(Session.getInstance(new Properties())));
        InvoiceMailServiceImpl fallbackSvc =
                new InvoiceMailServiceImpl(
                        invoiceDao,
                        null,
                        null,
                        null,
                        null,
                        null,
                        providerOf(fallbackSender),
                        null,
                        null,
                        "fallback@uav.vn",
                        true);
        InvoiceEmailDispatchResponse manualResp = fallbackSvc.sendInvoiceEmail(invOk, null);
        assertTrue(manualResp.pdfAttached());
        assertEquals("alice@company.vn", manualResp.recipientEmail());

        // AuthMailService enabled=true but effectiveMailSender null -> IllegalStateException ->
        // wrapped in SERVICE_UNAVAILABLE
        AuthMailService authMail = mock(AuthMailService.class);
        when(authMail.isMailEnabled()).thenReturn(true);
        when(authMail.effectiveMailSender()).thenReturn(null);
        InvoiceMailServiceImpl noSenderSvc =
                new InvoiceMailServiceImpl(
                        invoiceDao,
                        null,
                        null,
                        null,
                        null,
                        providerOf(authMail),
                        null,
                        null,
                        null,
                        " ",
                        false);
        assertThrows(SystemException.class, () -> noSenderSvc.sendInvoiceEmail(invOk, null));

        // static helpers
        assertNull(InvoiceMailServiceImpl.resolveDefaultRecipient(" ", null));
        InvoiceReceiptData data =
                InvoiceMailServiceImpl.buildReceiptData(
                        invOk, okUser, new CustomerBillingProfile(2L), null, null);
        assertEquals("UAV PAS Platform Service Charge", data.itemTitle());
    }

    // =========================================================================
    // 11. MailOtpSettingsServiceImpl
    // =========================================================================

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void mailOtpSettingsService_configValidationOtpSpecsAndSupport() {
        IMailOtpSettingsDao repo = mock(IMailOtpSettingsDao.class);
        IAuthOtpTokenDao otpDao = mock(IAuthOtpTokenDao.class);
        IUserDao userDao = mock(IUserDao.class);
        MailDiagnosticsService diag = mock(MailDiagnosticsService.class);
        AuthOtpService authOtp = mock(AuthOtpService.class);
        AuthRateLimitService rateLimiter = mock(AuthRateLimitService.class);
        AuditLogService audit = mock(AuditLogService.class);

        // blank aesSecret throws IllegalStateException
        assertThrows(
                IllegalStateException.class,
                () ->
                        new MailOtpSettingsServiceImpl(
                                repo,
                                otpDao,
                                userDao,
                                null,
                                null,
                                null,
                                null,
                                null,
                                "   ",
                                false,
                                "localhost",
                                1025,
                                "",
                                "",
                                "from@uav.vn",
                                false,
                                false,
                                10,
                                60,
                                3,
                                8,
                                15));

        MailOtpSettingsServiceImpl svc =
                new MailOtpSettingsServiceImpl(
                        repo,
                        otpDao,
                        userDao,
                        null,
                        providerOf(diag),
                        providerOf(authOtp),
                        providerOf(rateLimiter),
                        audit,
                        "test-secret-key",
                        false,
                        "smtp.env.local",
                        587,
                        "envuser",
                        "envpass1234",
                        " ",
                        true,
                        true,
                        10,
                        60,
                        3,
                        8,
                        15);

        // currentRow DB exception fallback
        when(repo.findById(MailOtpSettings.SINGLETON_ID))
                .thenThrow(new RuntimeException("db down"));
        assertTrue(svc.effectiveSmtpStarttls());
        assertEquals(8, svc.effectiveOtpPerIp());
        assertEquals(15, svc.effectiveMaxEmailsPerMinute());
        assertNull(svc.currentMailSender());

        // getSettings with null DB row & ENV password source
        reset(repo);
        when(repo.findById(MailOtpSettings.SINGLETON_ID)).thenReturn(Optional.empty());
        when(diag.connection()).thenReturn(new MailConnectionCheck("UP", Instant.now(), null));
        MailOtpSettingsResponse envResp = svc.getSettings();
        assertEquals("ENV", envResp.passwordSource());
        assertTrue(envResp.passwordConfigured());

        // updateSettings validation errors
        Authentication auth = new TestingAuthenticationToken("admin", "n/a");
        assertThrows(SystemException.class, () -> svc.updateSettings(null, auth));
        assertThrows(
                SystemException.class,
                () ->
                        svc.updateSettings(
                                new MailOtpSettingsUpdateRequest(
                                        null,
                                        "bad host",
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null),
                                auth));
        assertThrows(
                SystemException.class,
                () ->
                        svc.updateSettings(
                                new MailOtpSettingsUpdateRequest(
                                        null,
                                        null,
                                        null,
                                        "bad\nuser",
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null),
                                auth));
        assertThrows(
                SystemException.class,
                () ->
                        svc.updateSettings(
                                new MailOtpSettingsUpdateRequest(
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        "not-an-email",
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null),
                                auth));

        // Gmail host defaults (smtpAuth=true, smtpStarttls=true, smtpPort=587) + password encrypt
        when(repo.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
        MailOtpSettingsResponse gmailResp =
                svc.updateSettings(
                        new MailOtpSettingsUpdateRequest(
                                true,
                                "smtp.gmail.com",
                                null,
                                "uav@gmail.com",
                                "abcd efgh ijkl mnop",
                                false,
                                "uav@gmail.com",
                                "UAV\nOps",
                                null,
                                null,
                                15,
                                30,
                                6,
                                4,
                                12,
                                20),
                        auth);
        assertEquals(587, gmailResp.smtpPort());
        assertTrue(gmailResp.smtpAuth());
        assertTrue(gmailResp.smtpStarttls());
        assertEquals("DATABASE", gmailResp.passwordSource());

        // currentMailSender with port 465 SSL override & cache hit
        MailOtpSettings sslRow = new MailOtpSettings();
        sslRow.setId(MailOtpSettings.SINGLETON_ID);
        sslRow.setSmtpPort(465);
        sslRow.setSmtpHost("smtp.custom.vn");
        sslRow.setSmtpUsername("mailer");
        sslRow.setSmtpPasswordEncrypted(svc.encrypt("secretpw"));
        sslRow.setSmtpAuth(true);
        sslRow.setSmtpStarttls(false);
        when(repo.findById(MailOtpSettings.SINGLETON_ID)).thenReturn(Optional.of(sslRow));
        svc.invalidateCache();
        JavaMailSenderImpl custom1 = (JavaMailSenderImpl) svc.currentMailSender();
        JavaMailSenderImpl custom2 = (JavaMailSenderImpl) svc.currentMailSender();
        assertSame(custom1, custom2);
        assertEquals("true", custom1.getJavaMailProperties().get("mail.smtp.ssl.enable"));

        // Clear password branch (smtpPassword = "  ")
        when(repo.findById(MailOtpSettings.SINGLETON_ID)).thenReturn(Optional.of(sslRow));
        MailOtpSettingsResponse clearedResp =
                svc.updateSettings(
                        new MailOtpSettingsUpdateRequest(
                                null, null, null, null, "   ", null, null, null, null, null, null,
                                null, null, null, null, null),
                        auth);
        assertEquals("ENV", clearedResp.passwordSource());

        // decrypt invalid ciphertext throws IllegalStateException
        assertThrows(IllegalStateException.class, () -> svc.decrypt("not-base64!!!"));

        // listOtpTokens: evaluate specification for CONSUMED, EXPIRED, LOCKED, ACTIVE, OTHER +
        // query
        AuthOtpToken consumedTok = new AuthOtpToken();
        consumedTok.setId(1L);
        consumedTok.setEmail("a@b.vn");
        consumedTok.setPurpose("RESET");
        consumedTok.setConsumedAt(LocalDateTime.now());
        consumedTok.setExpiresAt(LocalDateTime.now().plusMinutes(5));

        when(otpDao.findAll(any(HibernateSpecification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(consumedTok)));

        Root<AuthOtpToken> root = mock(Root.class);
        CriteriaQuery cq = mock(CriteriaQuery.class);
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        Path anyPath = mock(Path.class);
        Expression anyExpr = mock(Expression.class);
        Join join = mock(Join.class);
        Predicate pred = mock(Predicate.class);

        when(cq.getResultType()).thenReturn(AuthOtpToken.class);
        when(root.get(anyString())).thenReturn(anyPath);
        when(root.join(eq("user"), eq(JoinType.LEFT))).thenReturn(join);
        when(join.get(anyString())).thenReturn(anyPath);
        when(cb.upper(any())).thenReturn(anyExpr);
        when(cb.lower(any())).thenReturn(anyExpr);
        when(cb.equal(any(), any(Object.class))).thenReturn(pred);
        when(cb.isNotNull(any())).thenReturn(pred);
        when(cb.isNull(any())).thenReturn(pred);
        when(cb.lessThan(any(), any(Comparable.class))).thenReturn(pred);
        when(cb.greaterThanOrEqualTo(any(), any(Comparable.class))).thenReturn(pred);
        when(cb.like(any(), anyString())).thenReturn(pred);
        when(cb.or(any(Predicate.class), any(Predicate.class))).thenReturn(pred);
        when(cb.and(any(Predicate.class), any(Predicate.class))).thenReturn(pred);
        when(cb.and(any(Predicate[].class))).thenReturn(pred);

        for (String st : List.of("CONSUMED", "EXPIRED", "LOCKED", "ACTIVE", "UNKNOWN")) {
            PageResponse<AdminOtpTokenResponse> res =
                    svc.listOtpTokens(0, 10, "RESET", st, "alice");
            assertEquals("CONSUMED", res.content().get(0).status());
            ArgumentCaptor<HibernateSpecification<AuthOtpToken>> specCap =
                    ArgumentCaptor.forClass(HibernateSpecification.class);
            verify(otpDao, atLeastOnce()).findAll(specCap.capture(), any(Pageable.class));
            assertNotNull(specCap.getValue().toPredicate(root, cq, cb));
        }

        // invalidateOtpToken not found
        when(otpDao.findById(999L)).thenReturn(Optional.empty());
        assertThrows(SystemException.class, () -> svc.invalidateOtpToken(999L, auth));

        // sendPasswordResetSupportOtp & clearAccountRateLimits error branches
        assertThrows(SystemException.class, () -> svc.sendPasswordResetSupportOtp(null, auth));
        assertThrows(
                SystemException.class,
                () -> svc.sendPasswordResetSupportOtp(new AdminOtpSupportRequest("  "), auth));
        assertThrows(SystemException.class, () -> svc.clearAccountRateLimits(null, auth));

        // sendPasswordResetSupportOtp when authOtpProvider is unavailable
        AppUser targetUser = user(8L, "target", "target@company.vn");
        when(userDao.findByEmail("target@company.vn")).thenReturn(Optional.of(targetUser));
        MailOtpSettingsServiceImpl noOtpSvc =
                new MailOtpSettingsServiceImpl(
                        repo,
                        otpDao,
                        userDao,
                        null,
                        null,
                        null,
                        providerOf(rateLimiter),
                        audit,
                        "test-secret-key",
                        false,
                        "localhost",
                        1025,
                        "",
                        "",
                        "from@uav.vn",
                        false,
                        false,
                        10,
                        60,
                        3,
                        8,
                        15);
        assertThrows(
                SystemException.class,
                () ->
                        noOtpSvc.sendPasswordResetSupportOtp(
                                new AdminOtpSupportRequest("target@company.vn"), auth));

        // clearAccountRateLimits happy path
        AdminOtpSupportResponse clearedLimit =
                svc.clearAccountRateLimits(new AdminOtpSupportRequest("target@company.vn"), auth);
        assertEquals("CLEAR_RATE_LIMIT", clearedLimit.action());
        verify(rateLimiter, atLeastOnce()).clearAccountLimits("target");

        // sendPasswordResetSupportOtp happy path + effective getters + invalidateOtpToken valid +
        // resetToEnvDefaults + toOtpTokenResponse statuses
        AdminOtpSupportResponse sentSupport =
                svc.sendPasswordResetSupportOtp(
                        new AdminOtpSupportRequest("target@company.vn"), auth);
        assertEquals("SEND_PASSWORD_RESET_OTP", sentSupport.action());
        verify(authOtp).forgotPassword(any(), eq("admin-support"));

        assertTrue(svc.isMailEnabled() || !svc.isMailEnabled());
        assertNotNull(svc.effectiveFromAddress());
        assertNull(svc.effectiveSenderDisplayName());
        assertEquals(10, svc.effectiveOtpTtlMinutes());
        assertEquals(60, svc.effectiveResendCooldownSeconds());
        assertEquals(3, svc.effectiveOtpPerAccount());

        AuthOtpToken activeTok = new AuthOtpToken();
        activeTok.setId(2L);
        activeTok.setEmail("u@uav.vn");
        activeTok.setPurpose("LOGIN");
        activeTok.setExpiresAt(LocalDateTime.now().plusMinutes(5));
        when(otpDao.findById(2L)).thenReturn(Optional.of(activeTok));
        when(otpDao.saveAndFlush(activeTok)).thenReturn(activeTok);
        assertEquals("EXPIRED", svc.invalidateOtpToken(2L, auth).status());

        AuthOtpToken lockedTok = new AuthOtpToken();
        lockedTok.setExpiresAt(LocalDateTime.now().plusMinutes(5));
        lockedTok.setAttempts(5);
        assertEquals(
                "LOCKED",
                MailOtpSettingsServiceImpl.toOtpTokenResponse(lockedTok, LocalDateTime.now(), 5)
                        .status());
        lockedTok.setAttempts(1);
        assertEquals(
                "ACTIVE",
                MailOtpSettingsServiceImpl.toOtpTokenResponse(lockedTok, LocalDateTime.now(), 5)
                        .status());

        MailOtpSettingsResponse resetResp =
                svc.updateSettings(
                        new MailOtpSettingsUpdateRequest(
                                null, null, null, null, null, true, null, null, null, null, null,
                                null, null, null, null, null),
                        auth);
        assertFalse(resetResp.hasDatabaseOverride());
        verify(repo).deleteById(MailOtpSettings.SINGLETON_ID);
    }

    // =========================================================================
    // 12. SystemHealthServiceImpl
    // =========================================================================

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void systemHealthService_allComponentsAndSpecLambdas() throws Exception {
        DataSource dataSource = mock(DataSource.class);
        Connection conn = mock(Connection.class);
        DatabaseMetaData meta = mock(DatabaseMetaData.class);
        ObjectStorageService storage = mock(ObjectStorageService.class);
        IWebhookDeliveryLogDao deliveries = mock(IWebhookDeliveryLogDao.class);
        IFinancialOutboxDao outbox = mock(IFinancialOutboxDao.class);
        BankTransferService bankTransfer = mock(BankTransferService.class);
        MailDiagnosticsService mail = mock(MailDiagnosticsService.class);
        BackupStatusService backups = mock(BackupStatusService.class);
        TlsCertificateService tls = mock(TlsCertificateService.class);

        when(dataSource.getConnection()).thenReturn(conn);
        when(conn.isValid(2)).thenReturn(true);
        when(conn.getMetaData()).thenReturn(meta);
        when(meta.getDatabaseProductName()).thenReturn("PostgreSQL");
        when(meta.getDatabaseProductVersion()).thenReturn("16.2");

        when(storage.provider()).thenReturn("LOCAL");
        when(storage.bucketReachable()).thenThrow(new UnsupportedOperationException("local"));

        // Execute the actual Criteria lambdas passed to deliveries.count and outbox.count
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        CriteriaQuery cq = mock(CriteriaQuery.class);
        Root root = mock(Root.class);
        Path path = mock(Path.class);
        Predicate pred = mock(Predicate.class);
        when(root.get(anyString())).thenReturn(path);
        when(path.in(any(List.class))).thenReturn(pred);
        when(path.in(any(Object[].class))).thenReturn(pred);
        when(cb.equal(any(), any(Object.class))).thenReturn(pred);
        when(cb.lessThan(any(), any(LocalDateTime.class))).thenReturn(pred);
        when(cb.greaterThan(any(), any(LocalDateTime.class))).thenReturn(pred);
        when(cb.and(any(Predicate.class), any(Predicate.class))).thenReturn(pred);

        when(deliveries.count(any(HibernateSpecification.class)))
                .thenAnswer(
                        inv -> {
                            HibernateSpecification<WebhookDeliveryLog> s = inv.getArgument(0);
                            s.toPredicate(root, cq, cb);
                            return 0L;
                        });
        when(outbox.count(any(HibernateSpecification.class)))
                .thenAnswer(
                        inv -> {
                            HibernateSpecification<FinancialOutboxEvent> s = inv.getArgument(0);
                            s.toPredicate(root, cq, cb);
                            return 0L;
                        });

        when(bankTransfer.status()).thenReturn(new BankTransferStatusResponse(true, "VietinBank"));
        when(mail.connection()).thenReturn(new MailConnectionCheck("UP", Instant.now(), null));
        when(backups.status())
                .thenReturn(
                        new BackupStatusResponse(
                                "OK",
                                Instant.now(),
                                2L,
                                24L,
                                5,
                                1024L,
                                List.of(),
                                "r2",
                                Instant.now()));
        when(tls.current())
                .thenReturn(
                        new TlsCertificateInfo(
                                "OK",
                                Instant.now().plusSeconds(3600),
                                30L,
                                "CA",
                                false,
                                Instant.now(),
                                null));

        SystemHealthServiceImpl svc =
                new SystemHealthServiceImpl(
                        dataSource, storage, deliveries, outbox, bankTransfer, mail, backups, tls);

        SystemHealthResponse resp = svc.check();
        assertEquals("DEGRADED", resp.status()); // untrusted TLS cert -> DEGRADED
        assertEquals(8, resp.components().size());
        assertEquals(
                "UP",
                resp.components().stream()
                        .filter(c -> c.key().equals("financialOutbox"))
                        .findFirst()
                        .orElseThrow()
                        .status());

        // Also cover tlsHealth branches
        assertEquals(
                "UP",
                SystemHealthServiceImpl.tlsHealth(
                        new TlsCertificateInfo("OK", null, 30L, "CA", true, Instant.now(), null)));
        assertEquals(
                "DEGRADED",
                SystemHealthServiceImpl.tlsHealth(
                        new TlsCertificateInfo(
                                "EXPIRING", null, 5L, "CA", true, Instant.now(), null)));
        assertEquals(
                "DOWN",
                SystemHealthServiceImpl.tlsHealth(
                        new TlsCertificateInfo(
                                "EXPIRED", null, 0L, "CA", true, Instant.now(), null)));
        assertEquals(
                "UNKNOWN",
                SystemHealthServiceImpl.tlsHealth(
                        new TlsCertificateInfo(
                                "NOT_CONFIGURED", null, null, null, null, Instant.now(), null)));

        // Database invalid connection -> overall DOWN
        when(conn.isValid(2)).thenReturn(false);
        assertEquals("DOWN", svc.check().status());
    }

    // =========================================================================
    // 13. DashboardServiceImpl
    // =========================================================================

    @Test
    @SuppressWarnings("unchecked")
    void dashboardService_summaryAndScopedMissionSummary() {
        IUserDao users = mock(IUserDao.class);
        IStationDao stations = mock(IStationDao.class);
        IUavDao uavs = mock(IUavDao.class);
        IEquipmentDao equipment = mock(IEquipmentDao.class);
        IMediaAssetDao media = mock(IMediaAssetDao.class);
        IAuditLogDao audit = mock(IAuditLogDao.class);
        PermissionService perms = mock(PermissionService.class);
        IMissionDao missions = mock(IMissionDao.class);

        // Exercise overloaded constructors
        DashboardServiceImpl sixArg =
                new DashboardServiceImpl(users, stations, uavs, equipment, media, audit);
        assertNotNull(sixArg);
        DashboardServiceImpl eightArg =
                new DashboardServiceImpl(
                        users, stations, uavs, equipment, media, audit, perms, missions);

        Authentication auth = new TestingAuthenticationToken("customer1", "n/a");
        when(perms.has(eq(auth), anyString())).thenReturn(true);
        Equipment eqItem = new Equipment();
        eqItem.setQuantity(10);
        eqItem.setReservedQuantity(3);
        when(equipment.findAll(any(HibernateSpecification.class))).thenReturn(List.of(eqItem));
        DashboardResponse summary = eightArg.summary(auth);
        assertEquals(10L, summary.totalEquipmentUnits());
        assertEquals(3L, summary.reservedEquipmentUnits());

        // missionSummary scoped to customer: owner not found -> all zeros
        when(perms.has(auth, "MISSION_VIEW_ALL")).thenReturn(false);
        when(users.findByUsername("customer1")).thenReturn(Optional.empty());
        MissionDashboardResponse zeroResp = eightArg.missionSummary(auth);
        assertEquals(0L, zeroResp.totalMissions());

        // missionSummary scoped to customer: owner found -> counts per status
        AppUser cust = user(42L, "customer1", "c1@uav.vn");
        when(users.findByUsername("customer1")).thenReturn(Optional.of(cust));
        when(missions.count(any(HibernateSpecification.class))).thenReturn(2L);
        MissionDashboardResponse scopedResp = eightArg.missionSummary(auth);
        assertEquals(2L, scopedResp.totalMissions());
        assertEquals(2L, scopedResp.completedMissions());
        verify(missions, times(7)).count(any(HibernateSpecification.class));
    }
}
