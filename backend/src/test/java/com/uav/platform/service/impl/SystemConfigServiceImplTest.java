package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.ISystemConfigurationDao;
import com.uav.platform.dao.ISystemConfigurationHistoryDao;
import com.uav.platform.dto.request.UpdateConfigurationRequest;
import com.uav.platform.dto.response.PublicSiteInfoResponse;
import com.uav.platform.dto.response.SystemConfigurationHistoryResponse;
import com.uav.platform.dto.response.SystemConfigurationResponse;
import com.uav.platform.entity.SystemConfiguration;
import com.uav.platform.entity.SystemConfigurationHistory;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.SettingValueType;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.SystemConfigMapper;
import com.uav.platform.service.AuditLogService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.authentication.TestingAuthenticationToken;

import java.util.List;
import java.util.Optional;

class SystemConfigServiceImplTest {

    private ISystemConfigurationDao configDao;
    private ISystemConfigurationHistoryDao historyDao;
    private AuditLogService auditLogService;
    private SystemConfigMapper mapper;
    private SystemConfigServiceImpl service;

    @BeforeEach
    void setUp() {
        configDao = mock(ISystemConfigurationDao.class);
        historyDao = mock(ISystemConfigurationHistoryDao.class);
        auditLogService = mock(AuditLogService.class);
        mapper = Mappers.getMapper(SystemConfigMapper.class);
        service = new SystemConfigServiceImpl(configDao, mapper, historyDao, auditLogService);
    }

    private static SystemConfiguration cfg(
            String key, String value, SettingValueType type, boolean publicSetting) {
        SystemConfiguration c = new SystemConfiguration();
        c.setConfigKey(key);
        c.setConfigValue(value);
        c.setValueType(type);
        c.setPublicSetting(publicSetting);
        return c;
    }

    @Test
    void listAllGetByKeyAndProtectedKeyDetection() {
        SystemConfiguration z = cfg("z.key", "1", SettingValueType.STRING, false);
        SystemConfiguration a = cfg("a.key", "2", SettingValueType.STRING, false);
        SystemConfiguration oauth =
                cfg("storage.google_oauth_token", "tok", SettingValueType.STRING, false);
        SystemConfiguration secret =
                cfg("billing.ipn_secret", "sec", SettingValueType.STRING, false);
        SystemConfiguration enc = cfg("mail.password_enc", "enc", SettingValueType.STRING, false);
        SystemConfiguration dotSecret =
                cfg("app.jwt.secret", "jwt", SettingValueType.STRING, false);

        when(configDao.findAll()).thenReturn(List.of(z, oauth, secret, enc, dotSecret, a));
        List<SystemConfigurationResponse> all = service.listAll();
        assertEquals(
                List.of("a.key", "z.key"),
                all.stream().map(SystemConfigurationResponse::configKey).toList());

        when(configDao.findByConfigKey("a.key")).thenReturn(Optional.of(a));
        assertEquals("2", service.getByKey("a.key").configValue());

        when(configDao.findByConfigKey("missing")).thenReturn(Optional.empty());
        assertThrows(SystemException.class, () -> service.getByKey("missing"));

        assertFalse(SystemConfigServiceImpl.isProtectedSecretKey(null));
        assertTrue(SystemConfigServiceImpl.isProtectedSecretKey("storage.google_oauth_client"));
        assertTrue(SystemConfigServiceImpl.isProtectedSecretKey("payment_secret_key"));
        assertTrue(SystemConfigServiceImpl.isProtectedSecretKey("smtp_pass_enc"));
        assertTrue(SystemConfigServiceImpl.isProtectedSecretKey("api.secret"));
        assertThrows(SystemException.class, () -> service.getByKey("billing.ipn_secret"));
    }

    @Test
    void valueOrDefaultHandlesNullCacheHitAndMiss() {
        assertEquals("fb", service.valueOrDefault(null, "fb"));

        SystemConfiguration c = cfg("app.mode", "LIVE", SettingValueType.STRING, false);
        when(configDao.findByConfigKey("app.mode")).thenReturn(Optional.of(c));
        assertEquals("LIVE", service.valueOrDefault("app.mode", "DEFAULT"));
        // Second call hits cache without hitting DAO again
        assertEquals("LIVE", service.valueOrDefault("app.mode", "DEFAULT"));
        verify(configDao, times(1)).findByConfigKey("app.mode");

        when(configDao.findByConfigKey("absent")).thenReturn(Optional.empty());
        assertEquals("FALLBACK", service.valueOrDefault("absent", "FALLBACK"));
    }

    @Test
    void updateValidatesBillingRulesRecordsHistoryAndHandlesNoopChanges() {
        var auth = new TestingAuthenticationToken("admin1", "pw");

        // Protected key rejected
        assertThrows(
                SystemException.class,
                () ->
                        service.update(
                                "billing.ipn_secret",
                                new UpdateConfigurationRequest("x", null),
                                auth));

        // billing.auto_generate_invoice invalid boolean (null and bad value)
        SystemConfiguration autoCfg =
                cfg("billing.auto_generate_invoice", "false", SettingValueType.BOOLEAN, false);
        when(configDao.findByConfigKey("billing.auto_generate_invoice"))
                .thenReturn(Optional.of(autoCfg));
        assertThrows(
                SystemException.class,
                () ->
                        service.update(
                                "billing.auto_generate_invoice",
                                new UpdateConfigurationRequest(null, null),
                                auth));
        assertThrows(
                SystemException.class,
                () ->
                        service.update(
                                "billing.auto_generate_invoice",
                                new UpdateConfigurationRequest("yes", null),
                                auth));

        // Enabling auto_generate_invoice requires valid positive integer hourly_rate_vnd
        when(configDao.findByConfigKey("billing.hourly_rate_vnd")).thenReturn(Optional.empty());
        assertThrows(
                SystemException.class,
                () ->
                        service.update(
                                "billing.auto_generate_invoice",
                                new UpdateConfigurationRequest("true", null),
                                auth));

        // billing.hourly_rate_vnd validation edge cases
        SystemConfiguration rateCfg =
                cfg("billing.hourly_rate_vnd", "100000", SettingValueType.DECIMAL, false);
        when(configDao.findByConfigKey("billing.hourly_rate_vnd")).thenReturn(Optional.of(rateCfg));
        when(configDao.save(any())).thenAnswer(i -> i.getArgument(0));

        for (String badRate : new String[] {null, "0", "-500", "100.5", "999999999999"}) {
            assertThrows(
                    SystemException.class,
                    () ->
                            service.update(
                                    "billing.hourly_rate_vnd",
                                    new UpdateConfigurationRequest(badRate, null),
                                    auth),
                    String.valueOf(badRate));
        }

        // Valid hourly rate update with description & auth
        SystemConfigurationResponse savedRate =
                service.update(
                        "billing.hourly_rate_vnd",
                        new UpdateConfigurationRequest("250000", "Updated rate"),
                        auth);
        assertEquals("250000", savedRate.configValue());
        assertEquals("Updated rate", savedRate.description());
        verify(historyDao, times(1)).save(any(SystemConfigurationHistory.class));
        verify(auditLogService, times(1))
                .record(
                        isNull(),
                        eq("admin1"),
                        eq(AuditAction.UPDATE),
                        eq("SYSTEM_CONFIGURATION"),
                        eq("billing.hourly_rate_vnd"),
                        eq("SETTING_CHANGED"));

        // Now enabling auto_generate_invoice succeeds with null auth (actor = ADMIN)
        SystemConfigurationResponse autoRes =
                service.update(
                        "billing.auto_generate_invoice",
                        new UpdateConfigurationRequest("true", "Enable auto"),
                        null);
        assertEquals("true", autoRes.configValue());
        assertEquals("ADMIN", autoRes.updatedBy());

        // Unchanged update skips history & audit
        reset(historyDao, auditLogService);
        service.update(
                "billing.auto_generate_invoice",
                new UpdateConfigurationRequest("true", null),
                auth);
        verifyNoInteractions(historyDao, auditLogService);
    }

    @Test
    void updateProtectedHistoryAndPublicSiteInfoCoverAllBranches() {
        var auth = new TestingAuthenticationToken("sec-admin", "pw");
        SystemConfiguration secretCfg =
                cfg("billing.ipn_secret", "old", SettingValueType.STRING, false);
        when(configDao.findByConfigKey("billing.ipn_secret")).thenReturn(Optional.of(secretCfg));
        when(configDao.save(any())).thenAnswer(i -> i.getArgument(0));

        // Changed value + non-null description + auth -> updates & audits
        service.updateProtected("billing.ipn_secret", " new-secret ", "Rotated", auth);
        assertEquals("new-secret", secretCfg.getConfigValue());
        assertEquals("Rotated", secretCfg.getDescription());
        assertEquals("sec-admin", secretCfg.getUpdatedBy());
        verify(auditLogService)
                .record(
                        isNull(),
                        eq("sec-admin"),
                        eq(AuditAction.UPDATE),
                        eq("SYSTEM_CONFIGURATION"),
                        eq("billing.ipn_secret"),
                        eq("PROTECTED_SETTING_CHANGED"));

        // Unchanged value skips audit
        reset(auditLogService);
        service.updateProtected("billing.ipn_secret", "new-secret", null, null);
        assertEquals("ADMIN", secretCfg.getUpdatedBy());
        verifyNoInteractions(auditLogService);

        // Null value normalizes to empty string
        service.updateProtected("billing.ipn_secret", null, null, null);
        assertEquals("", secretCfg.getConfigValue());
        verify(auditLogService, times(1))
                .record(
                        isNull(),
                        eq("ADMIN"),
                        eq(AuditAction.UPDATE),
                        eq("SYSTEM_CONFIGURATION"),
                        eq("billing.ipn_secret"),
                        eq("PROTECTED_SETTING_CHANGED"));

        // History with historyDao present (clamping limit < 1 and > 200)
        SystemConfiguration normalCfg =
                cfg("contact.email", "a@b.com", SettingValueType.STRING, true);
        when(configDao.findByConfigKey("contact.email")).thenReturn(Optional.of(normalCfg));
        SystemConfigurationHistory h = new SystemConfigurationHistory();
        h.setConfigKey("contact.email");
        h.setOldValue("old@b.com");
        h.setNewValue("a@b.com");
        h.setChangedBy("admin1");
        when(historyDao.findByConfigKeyOrderByChangedAtDescIdDesc(
                        "contact.email", PageRequest.of(0, 1)))
                .thenReturn(List.of(h));
        List<SystemConfigurationHistoryResponse> hist = service.history("contact.email", 0);
        assertEquals(1, hist.size());
        assertEquals("a@b.com", hist.get(0).newValue());

        when(historyDao.findByConfigKeyOrderByChangedAtDescIdDesc(
                        "contact.email", PageRequest.of(0, 200)))
                .thenReturn(List.of());
        assertTrue(service.history("contact.email", 999).isEmpty());

        // Single-arg constructor has null historyDao & auditLogService
        SystemConfigServiceImpl simple = new SystemConfigServiceImpl(configDao);
        assertTrue(simple.history("contact.email", 10).isEmpty());
        assertDoesNotThrow(
                () -> simple.updateProtected("billing.ipn_secret", "changed-again", null, null));

        // publicSiteInfo filters out non-public, protected, null, and blank values
        SystemConfiguration hotline =
                cfg("contact.dispatch_hotline", "19001234", SettingValueType.STRING, true);
        SystemConfiguration zalo =
                cfg("contact.zalo_phone", "0901234567", SettingValueType.STRING, true);
        SystemConfiguration blankEmail = cfg("contact.email", "   ", SettingValueType.STRING, true);
        SystemConfiguration nullAddr = cfg("contact.address", null, SettingValueType.STRING, true);
        SystemConfiguration nonPublic = cfg("internal.flag", "1", SettingValueType.STRING, false);
        SystemConfiguration leakedSecret =
                cfg("contact.api_secret", "topsecret", SettingValueType.STRING, true);

        when(configDao.findByPublicSettingTrueOrderByConfigKeyAsc())
                .thenReturn(List.of(hotline, zalo, blankEmail, nullAddr, nonPublic, leakedSecret));
        PublicSiteInfoResponse info = service.publicSiteInfo();
        assertEquals("19001234", info.dispatchHotline());
        assertEquals("0901234567", info.zaloPhone());
        assertNull(info.email());
        assertNull(info.address());
        assertFalse(info.settings().containsKey("contact.api_secret"));
        assertFalse(info.settings().containsKey("internal.flag"));
    }
}
