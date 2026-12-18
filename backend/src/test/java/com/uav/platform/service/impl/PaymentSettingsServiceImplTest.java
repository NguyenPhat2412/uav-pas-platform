package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

import com.uav.platform.service.PaymentSettingsService;
import com.uav.platform.service.SystemConfigService;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Map;

class PaymentSettingsServiceImplTest {

    private PaymentSettingsServiceImpl service(Map<String, String> db) {
        var config = mock(SystemConfigService.class);
        when(config.valueOrDefault(anyString(), anyString()))
                .thenAnswer(i -> db.getOrDefault(i.getArgument(0), i.getArgument(1)));
        return new PaymentSettingsServiceImpl(
                config, "970415", "Env Bank", "123456789", "ENV HOLDER", new BigDecimal("0.08"));
    }

    @Test
    void emptyDatabaseValuesFallBackToEnvironment() {
        var s =
                service(
                                Map.of(
                                        PaymentSettingsService.BANK_BIN, "",
                                        PaymentSettingsService.BANK_NAME, "   ",
                                        PaymentSettingsService.VAT_RATE, ""))
                        .current();
        assertEquals("970415", s.bankBin());
        assertEquals("Env Bank", s.bankName());
        assertEquals("123456789", s.accountNumber());
        assertEquals("ENV HOLDER", s.accountName());
        assertEquals(new BigDecimal("0.08"), s.vatRate());
        assertTrue(s.configured());
    }

    @Test
    void nonEmptyDatabaseValuesOverrideEnvironmentPerKey() {
        var s =
                service(
                                Map.of(
                                        PaymentSettingsService.BANK_BIN, " 970436 ",
                                        PaymentSettingsService.BANK_ACCOUNT_NAME, "DB HOLDER",
                                        PaymentSettingsService.VAT_RATE, "0.05"))
                        .current();
        assertEquals("970436", s.bankBin());
        assertEquals("DB HOLDER", s.accountName());
        assertEquals("123456789", s.accountNumber());
        assertEquals(new BigDecimal("0.05"), s.vatRate());
    }

    @Test
    void invalidVatInDatabaseIsIgnored() {
        for (String bad : new String[] {"10", "-0.1", "abc", "1.5"})
            assertEquals(
                    new BigDecimal("0.08"),
                    PaymentSettingsServiceImpl.resolveVat(bad, new BigDecimal("0.08")),
                    bad);
        assertEquals(BigDecimal.ONE, PaymentSettingsServiceImpl.resolveVat("1", null));
        assertEquals(BigDecimal.ZERO, PaymentSettingsServiceImpl.resolveVat("0", null));
        assertEquals(
                new BigDecimal("0.10"),
                PaymentSettingsServiceImpl.resolveVat("", new BigDecimal("7")));
    }

    @Test
    void unreadableSettingsStoreKeepsEnvironmentValues() {
        var config = mock(SystemConfigService.class);
        when(config.valueOrDefault(anyString(), anyString()))
                .thenThrow(new IllegalStateException());
        var s = new PaymentSettingsServiceImpl(config, "970415", "B", "1234", "H", null).current();
        assertEquals("970415", s.bankBin());
        assertEquals(new BigDecimal("0.10"), s.vatRate());
    }

    @Test
    void incompleteAccountIsNotConfigured() {
        var config = mock(SystemConfigService.class);
        when(config.valueOrDefault(anyString(), anyString())).thenAnswer(i -> i.getArgument(1));
        var s = new PaymentSettingsServiceImpl(config, "", "", "", "", null).current();
        assertFalse(s.configured());
    }

    @Test
    void ipnRawCallbackRedactsCredentialLikeFields() {
        String raw = "PaymentIpnRequest[invoiceCode=INV-1, signature=abc123, token: xyz, amount=5]";
        String out = BillingAdminServiceImpl.redact(raw);
        assertFalse(out.contains("abc123"));
        assertFalse(out.contains("xyz"));
        assertTrue(out.contains("invoiceCode=INV-1"));
        assertTrue(out.contains("amount=5"));
        assertNull(BillingAdminServiceImpl.redact(null));
    }

    @Test
    void providerEnabledOverrideAndIpnSecretOverrideCoverAllBranches() {
        assertEquals(
                java.util.Optional.of(Boolean.TRUE),
                service(Map.of(PaymentSettingsService.PROVIDER_ENABLED, " TRUE "))
                        .providerEnabledOverride());
        assertEquals(
                java.util.Optional.of(Boolean.FALSE),
                service(Map.of(PaymentSettingsService.PROVIDER_ENABLED, "false"))
                        .providerEnabledOverride());
        assertEquals(
                java.util.Optional.empty(),
                service(Map.of(PaymentSettingsService.PROVIDER_ENABLED, "maybe"))
                        .providerEnabledOverride());
        assertEquals(
                java.util.Optional.empty(),
                service(Map.of(PaymentSettingsService.PROVIDER_ENABLED, "   "))
                        .providerEnabledOverride());

        var nullConfig = mock(SystemConfigService.class);
        when(nullConfig.valueOrDefault(anyString(), anyString())).thenReturn(null);
        var nullService = new PaymentSettingsServiceImpl(nullConfig, null, null, null, null, null);
        assertEquals(java.util.Optional.empty(), nullService.providerEnabledOverride());
        assertNull(nullService.ipnSecretOverride());
        assertEquals("", nullService.current().bankBin());

        assertEquals(
                "secret-xyz",
                service(Map.of(PaymentSettingsService.IPN_SECRET, "  secret-xyz  "))
                        .ipnSecretOverride());
        assertNull(service(Map.of(PaymentSettingsService.IPN_SECRET, "   ")).ipnSecretOverride());
        assertEquals("", PaymentSettingsServiceImpl.resolve(null, null));
        assertEquals("env", PaymentSettingsServiceImpl.resolve(" ", " env "));
    }
}
