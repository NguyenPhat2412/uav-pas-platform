package com.uav.platform.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.uav.platform.common.util.Hashing;
import com.uav.platform.dao.ICustomerBillingProfileDao;
import com.uav.platform.dao.IDeviceApiKeyDao;
import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IPaymentTransactionDao;
import com.uav.platform.dao.IServicePlanDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.record.AppleIdentity;
import com.uav.platform.dto.record.ChatImage;
import com.uav.platform.dto.record.PaymentAccountSettings;
import com.uav.platform.dto.request.AssistantAttachmentRequest;
import com.uav.platform.dto.request.CreateInvoiceRequest;
import com.uav.platform.dto.request.PaymentIpnRequest;
import com.uav.platform.dto.request.SepayWebhookRequest;
import com.uav.platform.dto.response.AlertCenterResponse;
import com.uav.platform.dto.response.InvoiceEmailDispatchResponse;
import com.uav.platform.dto.response.InvoiceResponse;
import com.uav.platform.dto.response.ServicePlanResponse;
import com.uav.platform.dto.response.SystemHealthResponse;
import com.uav.platform.dto.response.WeatherAssessmentResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.CustomerBillingProfile;
import com.uav.platform.entity.DeviceApiKey;
import com.uav.platform.entity.Invoice;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.ServicePlan;
import com.uav.platform.entity.SystemConfiguration;
import com.uav.platform.enums.FlightClearanceLevel;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.enums.MissionEventType;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.SettingValueType;
import com.uav.platform.enums.UserStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.BillingMapper;
import com.uav.platform.service.FinancialOutboxService;
import com.uav.platform.service.InvoiceMailService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.NotificationService;
import com.uav.platform.service.PaymentSettingsService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.QuotaService;
import com.uav.platform.service.SystemConfigService;
import com.uav.platform.service.SystemHealthService;
import com.uav.platform.service.WeatherService;
import com.uav.platform.transport.RealtimeEventBroadcaster;

import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.sql.Date;
import java.sql.ResultSet;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

class SonarBranch2AuthAlertBillingTest {

    // ==================== AssistantAttachmentOperations ====================

    @Test
    void assistantAttachments_allBranchesAndSniffSignatures() {
        assertThat(AssistantAttachmentOperations.validate(null)).isEmpty();
        assertThat(AssistantAttachmentOperations.validate(List.of())).isEmpty();

        // > MAX_IMAGES
        List<AssistantAttachmentRequest> tooMany = new ArrayList<>();
        for (int i = 0; i < 9; i++) {
            tooMany.add(new AssistantAttachmentRequest("IMAGE", "a", "AA=="));
        }
        assertThatThrownBy(() -> AssistantAttachmentOperations.validate(tooMany))
                .isInstanceOf(SystemException.class);

        // Invalid base64
        assertThatThrownBy(
                        () ->
                                AssistantAttachmentOperations.validate(
                                        List.of(
                                                new AssistantAttachmentRequest(
                                                        "IMAGE", "x", "%%%"))))
                .isInstanceOf(SystemException.class);

        // Single image > MAX_IMAGE_BYTES
        byte[] huge = new byte[AssistantAttachmentOperations.MAX_IMAGE_BYTES + 1];
        huge[0] = (byte) 0xFF;
        huge[1] = (byte) 0xD8;
        huge[2] = (byte) 0xFF;
        String hugeB64 = Base64.getEncoder().encodeToString(huge);
        assertThatThrownBy(
                        () ->
                                AssistantAttachmentOperations.validate(
                                        List.of(
                                                new AssistantAttachmentRequest(
                                                        "IMAGE", "big.jpg", hugeB64))))
                .isInstanceOf(SystemException.class);

        // Total > MAX_TOTAL_BYTES (6 images of 1_400_000 = 8_400_000 > 8_000_000)
        byte[] medium = new byte[1_400_000];
        medium[0] = (byte) 0xFF;
        medium[1] = (byte) 0xD8;
        medium[2] = (byte) 0xFF;
        String medB64 = Base64.getEncoder().encodeToString(medium);
        List<AssistantAttachmentRequest> overTotal = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            overTotal.add(new AssistantAttachmentRequest("IMAGE", "m" + i, medB64));
        }
        assertThatThrownBy(() -> AssistantAttachmentOperations.validate(overTotal))
                .isInstanceOf(SystemException.class);

        // Valid JPEG with blank/control name -> normalized to null, PNG, WebP
        byte[] jpeg = new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x00};
        byte[] png = new byte[] {(byte) 0x89, 'P', 'N', 'G', 0, 0, 0, 0};
        byte[] webp = new byte[] {'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'P'};
        List<ChatImage> valid =
                AssistantAttachmentOperations.validate(
                        List.of(
                                new AssistantAttachmentRequest(
                                        "IMAGE", "\t\n", Base64.getEncoder().encodeToString(jpeg)),
                                new AssistantAttachmentRequest(
                                        "IMAGE", null, Base64.getEncoder().encodeToString(png)),
                                new AssistantAttachmentRequest(
                                        "VIDEO_FRAME",
                                        " frame.webp ",
                                        Base64.getEncoder().encodeToString(webp))));
        assertThat(valid).hasSize(3);
        assertThat(valid.get(0).name()).isNull();
        assertThat(valid.get(1).name()).isNull();
        assertThat(valid.get(2).name()).isEqualTo("frame.webp");
        assertThat(AssistantAttachmentOperations.dataUrl("image/jpeg", jpeg))
                .startsWith("data:image/jpeg;base64,");

        // Sniff partial-match negative branches (JPEG, PNG, WebP)
        assertThat(AssistantAttachmentOperations.sniff(new byte[] {(byte) 0xFF, (byte) 0xD8}))
                .isNull();
        assertThat(AssistantAttachmentOperations.sniff(new byte[] {(byte) 0xFF, 0x00, (byte) 0xFF}))
                .isNull();
        assertThat(AssistantAttachmentOperations.sniff(new byte[] {(byte) 0xFF, (byte) 0xD8, 0x00}))
                .isNull();

        assertThat(AssistantAttachmentOperations.sniff(new byte[] {(byte) 0x89, 'P', 'N', 'G'}))
                .isNull();
        assertThat(
                        AssistantAttachmentOperations.sniff(
                                new byte[] {(byte) 0x89, 'X', 'N', 'G', 0, 0, 0, 0}))
                .isNull();
        assertThat(
                        AssistantAttachmentOperations.sniff(
                                new byte[] {(byte) 0x89, 'P', 'X', 'G', 0, 0, 0, 0}))
                .isNull();
        assertThat(
                        AssistantAttachmentOperations.sniff(
                                new byte[] {(byte) 0x89, 'P', 'N', 'X', 0, 0, 0, 0}))
                .isNull();

        assertThat(AssistantAttachmentOperations.sniff(new byte[] {'R', 'I', 'F', 'F'})).isNull();
        byte[][] badWebps = {
            {'R', 'X', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'P'},
            {'R', 'I', 'X', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'P'},
            {'R', 'I', 'F', 'X', 0, 0, 0, 0, 'W', 'E', 'B', 'P'},
            {'R', 'I', 'F', 'F', 0, 0, 0, 0, 'X', 'E', 'B', 'P'},
            {'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'X', 'B', 'P'},
            {'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'X', 'P'},
            {'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'X'}
        };
        for (byte[] bw : badWebps) {
            assertThat(AssistantAttachmentOperations.sniff(bw)).isNull();
        }
    }

    // ==================== MissionEventServiceImpl ====================

    @Test
    void missionEventService_allBranchesIncludingNullsAndRuntimeFailure() {
        IMissionEventDao events = mock(IMissionEventDao.class);
        NotificationService notifications = mock(NotificationService.class);
        MissionAccessService access = mock(MissionAccessService.class);

        // Notifications == null
        MissionEventServiceImpl noNotif = new MissionEventServiceImpl(events, null, access);
        assertThat(noNotif.deliversNotifications()).isFalse();
        Mission m0 = new Mission();
        m0.setId(1L);
        noNotif.record(m0, MissionEventType.CREATED, null, null, MissionStatus.DRAFT, "init");
        verify(events).save(any());

        // With notifications
        MissionEventServiceImpl svc = new MissionEventServiceImpl(events, notifications, access);
        assertThat(svc.deliversNotifications()).isTrue();

        AppUser cust = new AppUser();
        cust.setId(10L);
        cust.setUsername("cust");
        AppUser op = new AppUser();
        op.setId(20L);
        op.setUsername("op");
        AppUser staff = new AppUser();
        staff.setId(30L);
        staff.setUsername("disp");
        AppUser noIdUser = new AppUser();
        noIdUser.setUsername("noid");

        Mission m = new Mission();
        m.setId(100L);
        m.setCode(null); // triggers mission.getId() fallback in title
        m.setCustomer(cust);
        m.setOperator(op);

        Authentication auth = mock(Authentication.class);
        when(auth.getName()).thenReturn("cust");
        when(access.user("cust")).thenReturn(cust);
        when(access.dispatchers()).thenReturn(List.of(cust, op, staff));

        // Simulate notification failure to hit catch block (lines 96-100)
        doThrow(new RuntimeException("mail down")).when(notifications).sendNotification(any());
        svc.record(
                m,
                MissionEventType.SUBMITTED,
                auth,
                MissionStatus.DRAFT,
                MissionStatus.CONFIRMED,
                "  ");
        verify(notifications, org.mockito.Mockito.times(2)).sendNotification(any());

        // Same customer & operator, null customer + operator, OPERATOR_REPLACED, null recipient /
        // null id
        Mission same = new Mission();
        same.setId(101L);
        same.setCode("MSN-101");
        same.setCustomer(cust);
        same.setOperator(cust);
        svc.notifyParties(same, null, MissionEventType.OPERATOR_REPLACED, "desc");

        Mission noCust = new Mission();
        noCust.setId(102L);
        noCust.setOperator(op);
        when(access.dispatchers()).thenReturn(List.of(op, staff));
        svc.notifyParties(noCust, null, MissionEventType.SUBMITTED, null);

        svc.notifyUser(null, "a", m, MissionEventType.OPERATOR_ASSIGNED, "x");
        svc.notifyUser(noIdUser, "a", m, MissionEventType.OPERATOR_ASSIGNED, "x");
    }

    // ==================== SystemConfigurationOperations ====================

    @Test
    void systemConfigurationOperations_allTypesValidationAndDefaults() {
        // createTyped with null type and null category
        SystemConfiguration typedNull =
                SystemConfigurationOperations.createTyped(
                        "custom.key", "v", null, null, null, null, null, true);
        assertThat(typedNull.getValueType()).isEqualTo(SettingValueType.STRING);
        assertThat(typedNull.getCategory()).isEqualTo("OPERATIONS");

        // typeOf with null valueType & known key vs non-null valueType vs typed row
        SystemConfiguration knownNullType = new SystemConfiguration();
        knownNullType.setConfigKey("billing.vat_rate");
        knownNullType.setValueType(null);
        assertThat(SystemConfigurationOperations.typeOf(knownNullType))
                .isEqualTo(SettingValueType.DECIMAL);
        assertThat(SystemConfigurationOperations.minOf(knownNullType)).isEqualTo(BigDecimal.ZERO);
        assertThat(SystemConfigurationOperations.maxOf(knownNullType)).isEqualTo(BigDecimal.ONE);

        SystemConfiguration unknownNullType = new SystemConfiguration();
        unknownNullType.setConfigKey("unknown.key");
        unknownNullType.setValueType(null);
        assertThat(SystemConfigurationOperations.typeOf(unknownNullType))
                .isEqualTo(SettingValueType.STRING);

        // untyped() branches: maxValue != null, valuePattern non-blank, allowedValues non-blank
        SystemConfiguration withMax = new SystemConfiguration();
        withMax.setConfigKey("billing.vat_rate");
        withMax.setMaxValue(BigDecimal.TEN);
        assertThat(SystemConfigurationOperations.maxOf(withMax)).isEqualTo(BigDecimal.TEN);

        SystemConfiguration withPattern = new SystemConfiguration();
        withPattern.setConfigKey("billing.bank_bin");
        withPattern.setValuePattern("[A-Z]+");
        assertThat(SystemConfigurationOperations.patternOf(withPattern)).isEqualTo("[A-Z]+");

        SystemConfiguration withBlankPattern = new SystemConfiguration();
        withBlankPattern.setConfigKey("billing.bank_bin");
        withBlankPattern.setValuePattern("  ");
        withBlankPattern.setAllowedValues("  ");
        assertThat(SystemConfigurationOperations.patternOf(withBlankPattern)).isEqualTo("[0-9]{6}");

        SystemConfiguration withAllowed = new SystemConfiguration();
        withAllowed.setConfigKey("billing.vat_rate");
        withAllowed.setAllowedValues("A, , B");
        assertThat(SystemConfigurationOperations.allowedValues(withAllowed))
                .containsExactly("A", "B");
        assertThat(SystemConfigurationOperations.allowedValues(unknownNullType)).isEmpty();
        assertThat(SystemConfigurationOperations.allowedValues(withBlankPattern)).isEmpty();

        // emptyAllowed branches
        SystemConfiguration nullKey = new SystemConfiguration();
        nullKey.setConfigKey(null);
        nullKey.setValueType(SettingValueType.INTEGER);
        assertThat(SystemConfigurationOperations.emptyAllowed(nullKey)).isFalse();

        SystemConfiguration enumCfg =
                SystemConfigurationOperations.createTyped(
                        "billing.mode", "A", "B", SettingValueType.ENUM, null, null, "A,B", false);
        assertThat(SystemConfigurationOperations.emptyAllowed(enumCfg)).isFalse();

        SystemConfiguration boolCfg =
                SystemConfigurationOperations.createTyped(
                        "billing.flag",
                        "true",
                        "B",
                        SettingValueType.BOOLEAN,
                        null,
                        null,
                        null,
                        false);
        assertThat(SystemConfigurationOperations.emptyAllowed(boolCfg)).isFalse();

        SystemConfiguration hourly =
                SystemConfigurationOperations.create(
                        "billing.hourly_rate_vnd", "1", "B", null, "s");
        SystemConfiguration dueDays =
                SystemConfigurationOperations.create(
                        "billing.invoice_due_days", "7", "B", null, "s");
        SystemConfiguration contact =
                SystemConfigurationOperations.create("contact.email", "", "C", null, "s");
        assertThat(SystemConfigurationOperations.emptyAllowed(hourly)).isFalse();
        assertThat(SystemConfigurationOperations.emptyAllowed(dueDays)).isFalse();
        assertThat(SystemConfigurationOperations.emptyAllowed(contact)).isTrue();

        // intOrDefault / longOrDefault / boolOrDefault
        SystemConfigService cfgSvc = mock(SystemConfigService.class);
        assertThat(SystemConfigurationOperations.intOrDefault(null, "k", 5)).isEqualTo(5);
        assertThat(SystemConfigurationOperations.longOrDefault(null, "k", 6L)).isEqualTo(6L);
        assertThat(SystemConfigurationOperations.boolOrDefault(null, "k", true)).isTrue();

        when(cfgSvc.valueOrDefault("k_null", "5")).thenReturn(null);
        when(cfgSvc.valueOrDefault("k_blank", "5")).thenReturn("  ");
        when(cfgSvc.valueOrDefault("k_bad", "5")).thenReturn("abc");
        when(cfgSvc.valueOrDefault("k_ok", "5")).thenReturn(" 42 ");
        assertThat(SystemConfigurationOperations.intOrDefault(cfgSvc, "k_null", 5)).isEqualTo(5);
        assertThat(SystemConfigurationOperations.intOrDefault(cfgSvc, "k_blank", 5)).isEqualTo(5);
        assertThat(SystemConfigurationOperations.intOrDefault(cfgSvc, "k_bad", 5)).isEqualTo(5);
        assertThat(SystemConfigurationOperations.intOrDefault(cfgSvc, "k_ok", 5)).isEqualTo(42);

        when(cfgSvc.valueOrDefault("l_null", "6")).thenReturn(null);
        when(cfgSvc.valueOrDefault("l_blank", "6")).thenReturn(" ");
        when(cfgSvc.valueOrDefault("l_bad", "6")).thenReturn("xyz");
        when(cfgSvc.valueOrDefault("l_ok", "6")).thenReturn(" 99 ");
        assertThat(SystemConfigurationOperations.longOrDefault(cfgSvc, "l_null", 6L)).isEqualTo(6L);
        assertThat(SystemConfigurationOperations.longOrDefault(cfgSvc, "l_blank", 6L))
                .isEqualTo(6L);
        assertThat(SystemConfigurationOperations.longOrDefault(cfgSvc, "l_bad", 6L)).isEqualTo(6L);
        assertThat(SystemConfigurationOperations.longOrDefault(cfgSvc, "l_ok", 6L)).isEqualTo(99L);

        when(cfgSvc.valueOrDefault("b_null", "false")).thenReturn(null);
        when(cfgSvc.valueOrDefault("b_blank", "false")).thenReturn(" ");
        when(cfgSvc.valueOrDefault("b_true", "false")).thenReturn(" TRUE ");
        when(cfgSvc.valueOrDefault("b_false", "true")).thenReturn(" false ");
        when(cfgSvc.valueOrDefault("b_other", "true")).thenReturn("maybe");
        when(cfgSvc.valueOrDefault("b_throw", "true")).thenThrow(new RuntimeException("err"));
        assertThat(SystemConfigurationOperations.boolOrDefault(cfgSvc, "b_null", false)).isFalse();
        assertThat(SystemConfigurationOperations.boolOrDefault(cfgSvc, "b_blank", false)).isFalse();
        assertThat(SystemConfigurationOperations.boolOrDefault(cfgSvc, "b_true", false)).isTrue();
        assertThat(SystemConfigurationOperations.boolOrDefault(cfgSvc, "b_false", true)).isFalse();
        assertThat(SystemConfigurationOperations.boolOrDefault(cfgSvc, "b_other", true)).isTrue();
        assertThat(SystemConfigurationOperations.boolOrDefault(cfgSvc, "b_throw", true)).isTrue();

        // validate: null, >500 chars, PHONE digits > 15, EMAIL with "..", URL http & bad scheme &
        // missing host
        assertThatThrownBy(() -> SystemConfigurationOperations.validate(unknownNullType, null))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(
                        () ->
                                SystemConfigurationOperations.validate(
                                        unknownNullType, "x".repeat(501)))
                .isInstanceOf(SystemException.class);

        SystemConfiguration phoneCfg =
                SystemConfigurationOperations.createTyped(
                        "p", "", "C", SettingValueType.PHONE, null, null, null, false);
        assertThatThrownBy(
                        () -> SystemConfigurationOperations.validate(phoneCfg, "+1234567890123456"))
                .isInstanceOf(SystemException.class);
        assertThat(SystemConfigurationOperations.validate(phoneCfg, "+84 912 345 678"))
                .isEqualTo("+84 912 345 678");

        SystemConfiguration emailCfg =
                SystemConfigurationOperations.createTyped(
                        "e", "", "C", SettingValueType.EMAIL, null, null, null, false);
        assertThatThrownBy(() -> SystemConfigurationOperations.validate(emailCfg, "a..b@test.com"))
                .isInstanceOf(SystemException.class);

        SystemConfiguration urlCfg =
                SystemConfigurationOperations.createTyped(
                        "u", "", "C", SettingValueType.URL, null, null, null, false);
        assertThat(SystemConfigurationOperations.validate(urlCfg, "http://example.com"))
                .isEqualTo("http://example.com");
        assertThatThrownBy(
                        () -> SystemConfigurationOperations.validate(urlCfg, "ftp://example.com"))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> SystemConfigurationOperations.validate(urlCfg, "/relative/path"))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> SystemConfigurationOperations.validate(urlCfg, "https:///nohost"))
                .isInstanceOf(SystemException.class);

        // STRING min/max length messages (both, min-only, max-only) & invalid regex pattern
        SystemConfiguration strBoth =
                SystemConfigurationOperations.createTyped(
                        "s1",
                        "",
                        "C",
                        SettingValueType.STRING,
                        BigDecimal.valueOf(3),
                        BigDecimal.valueOf(5),
                        null,
                        false);
        assertThatThrownBy(() -> SystemConfigurationOperations.validate(strBoth, "ab"))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> SystemConfigurationOperations.validate(strBoth, "abcdef"))
                .isInstanceOf(SystemException.class);

        SystemConfiguration strMinOnly =
                SystemConfigurationOperations.createTyped(
                        "s2",
                        "",
                        "C",
                        SettingValueType.STRING,
                        BigDecimal.valueOf(3),
                        null,
                        null,
                        false);
        assertThatThrownBy(() -> SystemConfigurationOperations.validate(strMinOnly, "a"))
                .isInstanceOf(SystemException.class);

        SystemConfiguration strMaxOnly =
                SystemConfigurationOperations.createTyped(
                        "s3",
                        "",
                        "C",
                        SettingValueType.STRING,
                        null,
                        BigDecimal.valueOf(3),
                        null,
                        false);
        assertThatThrownBy(() -> SystemConfigurationOperations.validate(strMaxOnly, "abcd"))
                .isInstanceOf(SystemException.class);

        SystemConfiguration badRegex =
                SystemConfigurationOperations.create("s4", "", "C", null, "sys");
        badRegex.setValuePattern("[unclosed");
        assertThatThrownBy(() -> SystemConfigurationOperations.validate(badRegex, "abc"))
                .isInstanceOf(SystemException.class);

        // INTEGER min-only & max-only numericRangeMessage
        SystemConfiguration intMinOnly =
                SystemConfigurationOperations.createTyped(
                        "i1",
                        "5",
                        "C",
                        SettingValueType.INTEGER,
                        BigDecimal.valueOf(5),
                        null,
                        null,
                        false);
        assertThatThrownBy(() -> SystemConfigurationOperations.validate(intMinOnly, "2"))
                .isInstanceOf(SystemException.class);

        SystemConfiguration intMaxOnly =
                SystemConfigurationOperations.createTyped(
                        "i2",
                        "5",
                        "C",
                        SettingValueType.INTEGER,
                        null,
                        BigDecimal.valueOf(5),
                        null,
                        false);
        assertThatThrownBy(() -> SystemConfigurationOperations.validate(intMaxOnly, "9"))
                .isInstanceOf(SystemException.class);
    }

    // ==================== AppleIdTokenServiceImpl ====================

    @Test
    void appleIdTokenService_allVerificationAndJwksBranches() throws Exception {
        KeyPairGenerator kpg = KeyPairGenerator.getInstance("RSA");
        kpg.initialize(2048);
        KeyPair kp = kpg.generateKeyPair();
        RSAPublicKey pub = (RSAPublicKey) kp.getPublic();
        RSAPrivateKey priv = (RSAPrivateKey) kp.getPrivate();

        String nB64 =
                Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString(pub.getModulus().toByteArray());
        String eB64 =
                Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString(pub.getPublicExponent().toByteArray());

        Instant fixedNow = Instant.parse("2026-06-01T12:00:00Z");
        Clock fixedClock = Clock.fixed(fixedNow, ZoneOffset.UTC);

        assertThat(AppleIdTokenServiceImpl.parseClientIds(null)).isEmpty();
        assertThat(AppleIdTokenServiceImpl.parseClientIds(" a , , b "))
                .containsExactlyInAnyOrder("a", "b");

        RestClient.Builder builder = mock(RestClient.Builder.class);
        RestClient restClient = mock(RestClient.class);
        RestClient.RequestHeadersUriSpec uriSpec = mock(RestClient.RequestHeadersUriSpec.class);
        RestClient.RequestHeadersSpec headersSpec = mock(RestClient.RequestHeadersSpec.class);
        RestClient.ResponseSpec responseSpec = mock(RestClient.ResponseSpec.class);
        when(builder.build()).thenReturn(restClient);
        when(restClient.get()).thenReturn(uriSpec);
        when(uriSpec.uri(anyString())).thenReturn(headersSpec);
        when(headersSpec.retrieve()).thenReturn(responseSpec);

        AppleIdTokenServiceImpl svc =
                new AppleIdTokenServiceImpl("com.uav.app", builder, fixedClock);

        // Segment errors: empty segments, invalid base64, null/bad JSON, missing kid
        assertThatThrownBy(() -> svc.verify(".b.c", null)).isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> svc.verify("a..c", null)).isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> svc.verify("a.b.", null)).isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> svc.verify("!!!.b.c", null)).isInstanceOf(SystemException.class);

        String nullJsonB64 =
                Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString("null".getBytes(StandardCharsets.UTF_8));
        String badJsonB64 =
                Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString("{bad".getBytes(StandardCharsets.UTF_8));
        assertThatThrownBy(() -> svc.verify(nullJsonB64 + ".b.c", null))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> svc.verify(badJsonB64 + ".b.c", null))
                .isInstanceOf(SystemException.class);

        String noKidHeader =
                Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString("{\"alg\":\"RS256\"}".getBytes(StandardCharsets.UTF_8));
        assertThatThrownBy(() -> svc.verify(noKidHeader + ".e30.sig", null))
                .isInstanceOf(SystemException.class);

        // JWKS edge cases: null body, non-list keys, empty keys, all invalid entries -> empty
        // parsed map
        String validToken =
                signAppleJwt(
                        priv,
                        Map.of("alg", "RS256", "kid", "k1"),
                        Map.of(
                                "iss", "https://appleid.apple.com",
                                "aud", List.of("other", "com.uav.app"),
                                "exp", String.valueOf(fixedNow.getEpochSecond() + 300),
                                "sub", "sub-123",
                                "nonce", HexFormat.of().formatHex(Hashing.sha256("my-nonce")),
                                "email", "Pilot@Example.com",
                                "email_verified", "true"));

        when(responseSpec.body(any(ParameterizedTypeReference.class))).thenReturn(null);
        assertThatThrownBy(() -> svc.verify(validToken, "my-nonce"))
                .isInstanceOf(SystemException.class);

        when(responseSpec.body(any(ParameterizedTypeReference.class)))
                .thenReturn(Map.of("keys", "not-a-list"));
        assertThatThrownBy(() -> svc.verify(validToken, "my-nonce"))
                .isInstanceOf(SystemException.class);

        when(responseSpec.body(any(ParameterizedTypeReference.class)))
                .thenReturn(Map.of("keys", List.of()));
        assertThatThrownBy(() -> svc.verify(validToken, "my-nonce"))
                .isInstanceOf(SystemException.class);

        // Entries skipped: non-map, non-RSA, missing kid/n/e, invalid base64 n/e -> keys empty
        List<Object> junkKeys = new ArrayList<>();
        junkKeys.add("not-a-map");
        junkKeys.add(Map.of("kty", "EC", "kid", "ec1"));
        junkKeys.add(Map.of("kty", "RSA", "n", nB64, "e", eB64));
        junkKeys.add(Map.of("kty", "RSA", "kid", "k_non", "e", eB64));
        junkKeys.add(Map.of("kty", "RSA", "kid", "k_noe", "n", nB64));
        junkKeys.add(Map.of("kty", "RSA", "kid", "k_badn", "n", "%%%", "e", eB64));
        junkKeys.add(Map.of("kty", "RSA", "kid", "k_bade", "n", nB64, "e", "%%%"));
        when(responseSpec.body(any(ParameterizedTypeReference.class)))
                .thenReturn(Map.of("keys", junkKeys));
        assertThatThrownBy(() -> svc.verify(validToken, "my-nonce"))
                .isInstanceOf(SystemException.class);

        // Valid JWKS with unknown kid on cold cache -> throws unknown Apple JWK kid
        Map<String, Object> validJwks =
                Map.of("keys", List.of(Map.of("kty", "RSA", "kid", "k1", "n", nB64, "e", eB64)));
        when(responseSpec.body(any(ParameterizedTypeReference.class))).thenReturn(validJwks);
        String wrongKidToken =
                signAppleJwt(
                        priv,
                        Map.of("alg", "RS256", "kid", "unknown-kid"),
                        Map.of("iss", "https://appleid.apple.com"));
        assertThatThrownBy(() -> svc.verify(wrongKidToken, null))
                .isInstanceOf(SystemException.class);

        // Now verify valid token with List audience, string exp, hex sha256 nonce, string
        // email_verified
        AppleIdentity id = svc.verify(validToken, "my-nonce");
        assertThat(id.sub()).isEqualTo("sub-123");
        assertThat(id.email()).isEqualTo("pilot@example.com");
        assertThat(id.emailVerified()).isTrue();

        // Bad signature length triggers SignatureException catch block (line 245)
        String badSigToken =
                validToken.substring(0, validToken.lastIndexOf('.') + 1)
                        + Base64.getUrlEncoder()
                                .withoutPadding()
                                .encodeToString(new byte[] {1, 2, 3});
        assertThatThrownBy(() -> svc.verify(badSigToken, "my-nonce"))
                .isInstanceOf(SystemException.class);

        // Direct checkClaims edge cases: non-matching Collection aud, bad exp string, null exp,
        // oversized sub, blank expectedNonce, malformed email, missing email
        Map<String, Object> claimsBadAud = new LinkedHashMap<>();
        claimsBadAud.put("iss", "https://appleid.apple.com");
        claimsBadAud.put("aud", List.of(" ", "other"));
        assertThatThrownBy(() -> svc.checkClaims(claimsBadAud, null))
                .isInstanceOf(SystemException.class);

        Map<String, Object> claimsNullAud = new LinkedHashMap<>();
        claimsNullAud.put("iss", "https://appleid.apple.com");
        claimsNullAud.put("aud", null);
        assertThatThrownBy(() -> svc.checkClaims(claimsNullAud, null))
                .isInstanceOf(SystemException.class);

        Map<String, Object> claimsBadExp = new LinkedHashMap<>();
        claimsBadExp.put("iss", "https://appleid.apple.com");
        claimsBadExp.put("aud", "com.uav.app");
        claimsBadExp.put("exp", "not-a-number");
        assertThatThrownBy(() -> svc.checkClaims(claimsBadExp, null))
                .isInstanceOf(SystemException.class);

        Map<String, Object> claimsNullExp = new LinkedHashMap<>();
        claimsNullExp.put("iss", "https://appleid.apple.com");
        claimsNullExp.put("aud", "com.uav.app");
        claimsNullExp.put("exp", "  ");
        assertThatThrownBy(() -> svc.checkClaims(claimsNullExp, null))
                .isInstanceOf(SystemException.class);

        Map<String, Object> claimsLongSub = new LinkedHashMap<>();
        claimsLongSub.put("iss", "https://appleid.apple.com");
        claimsLongSub.put("aud", "com.uav.app");
        claimsLongSub.put("exp", fixedNow.getEpochSecond() + 100);
        claimsLongSub.put("sub", "s".repeat(129));
        assertThatThrownBy(() -> svc.checkClaims(claimsLongSub, null))
                .isInstanceOf(SystemException.class);

        Map<String, Object> claimsBadEmail = new LinkedHashMap<>();
        claimsBadEmail.put("iss", "https://appleid.apple.com");
        claimsBadEmail.put("aud", "com.uav.app");
        claimsBadEmail.put("exp", fixedNow.getEpochSecond() + 100);
        claimsBadEmail.put("sub", "sub-ok");
        claimsBadEmail.put("email", "not-an-email");
        assertThatThrownBy(() -> svc.checkClaims(claimsBadEmail, "  "))
                .isInstanceOf(SystemException.class);

        Map<String, Object> claimsNoEmail = new LinkedHashMap<>();
        claimsNoEmail.put("iss", "https://appleid.apple.com");
        claimsNoEmail.put("aud", "com.uav.app");
        claimsNoEmail.put("exp", fixedNow.getEpochSecond() + 100);
        claimsNoEmail.put("sub", "sub-no-email");
        claimsNoEmail.put("email_verified", false);
        AppleIdentity noEmailId = svc.checkClaims(claimsNoEmail, null);
        assertThat(noEmailId.email()).isNull();
        assertThat(noEmailId.emailVerified()).isFalse();

        // RestClientException during refresh
        AppleIdTokenServiceImpl failingSvc =
                new AppleIdTokenServiceImpl("com.uav.app", builder, fixedClock);
        when(responseSpec.body(any(ParameterizedTypeReference.class)))
                .thenThrow(new RestClientException("timeout"));
        assertThatThrownBy(() -> failingSvc.verify(validToken, null))
                .isInstanceOf(SystemException.class);
    }

    private static String signAppleJwt(
            RSAPrivateKey privateKey, Map<String, Object> header, Map<String, Object> claims)
            throws Exception {
        ObjectMapper om = new ObjectMapper();
        String h =
                Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString(om.writeValueAsBytes(header));
        String p =
                Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString(om.writeValueAsBytes(claims));
        String input = h + "." + p;
        Signature sig = Signature.getInstance("SHA256withRSA");
        sig.initSign(privateKey);
        sig.update(input.getBytes(StandardCharsets.US_ASCII));
        String s = Base64.getUrlEncoder().withoutPadding().encodeToString(sig.sign());
        return input + "." + s;
    }

    // ==================== AlertCenterServiceImpl ====================

    @SuppressWarnings("unchecked")
    @Test
    void alertCenterService_allSourcesAndAlertSeverities() {
        JdbcTemplate db = mock(JdbcTemplate.class);
        SystemConfigService settings = mock(SystemConfigService.class);
        IDeviceApiKeyDao deviceKeys = mock(IDeviceApiKeyDao.class);
        ObjectProvider<SystemHealthService> healthProvider = mock(ObjectProvider.class);
        ObjectProvider<WeatherService> weatherProvider = mock(ObjectProvider.class);
        SystemHealthService healthService = mock(SystemHealthService.class);
        WeatherService weatherService = mock(WeatherService.class);

        when(healthProvider.getIfAvailable()).thenReturn(healthService);
        when(weatherProvider.getIfAvailable()).thenReturn(weatherService);
        when(settings.valueOrDefault("uav.safety.min_battery_threshold", "25"))
                .thenReturn("150"); // out of range -> 25

        LocalDateTime now = LocalDateTime.now();

        // Mock db.query(...) for weather, telemetry, uavs, maintenance
        doAnswer(
                        inv -> {
                            String sql = inv.getArgument(0);
                            RowCallbackHandler handler = inv.getArgument(1);
                            if (sql.contains("FROM missions m")) {
                                ResultSet rs = mock(ResultSet.class);
                                when(rs.getLong("id")).thenReturn(10L);
                                when(rs.getTimestamp("start_time"))
                                        .thenReturn(Timestamp.valueOf(now.plusHours(1)));
                                when(rs.getDouble("max_wind_ms")).thenReturn(0.0);
                                when(rs.wasNull()).thenReturn(true);
                                when(rs.getDouble("latitude")).thenReturn(10.0);
                                when(rs.getDouble("longitude")).thenReturn(106.0);
                                when(rs.getString("code")).thenReturn("MSN-W1");
                                when(weatherService.assess(10.0, 106.0, now.plusHours(1), null))
                                        .thenReturn(
                                                new WeatherAssessmentResponse(
                                                        FlightClearanceLevel.NO_GO,
                                                        10,
                                                        List.of("HIGH_WIND"),
                                                        12.0,
                                                        now.toString(),
                                                        true,
                                                        "OPEN_METEO",
                                                        false,
                                                        30.0,
                                                        70,
                                                        14.0,
                                                        18.0,
                                                        20.0,
                                                        22.0,
                                                        180,
                                                        5000.0,
                                                        0.0,
                                                        null,
                                                        null,
                                                        null,
                                                        null,
                                                        1.0,
                                                        List.of()));
                                handler.processRow(rs);
                            } else if (sql.contains("FROM uav_telemetry")) {
                                // UAV 1: flying low battery + stale telemetry; UAV 2: grounded low
                                // battery recent; UAV 3: null battery
                                ResultSet rs1 = mock(ResultSet.class);
                                when(rs1.getInt("battery_pct")).thenReturn(10);
                                when(rs1.wasNull()).thenReturn(false);
                                when(rs1.getLong("uav_id")).thenReturn(1L);
                                when(rs1.getTimestamp("recorded_at"))
                                        .thenReturn(Timestamp.valueOf(now.minusMinutes(20)));
                                handler.processRow(rs1);

                                ResultSet rs2 = mock(ResultSet.class);
                                when(rs2.getInt("battery_pct")).thenReturn(15);
                                when(rs2.wasNull()).thenReturn(false);
                                when(rs2.getLong("uav_id")).thenReturn(2L);
                                when(rs2.getTimestamp("recorded_at"))
                                        .thenReturn(Timestamp.valueOf(now.minusMinutes(5)));
                                handler.processRow(rs2);

                                ResultSet rs3 = mock(ResultSet.class);
                                when(rs3.getInt("battery_pct")).thenReturn(0);
                                when(rs3.wasNull()).thenReturn(true);
                                when(rs3.getLong("uav_id")).thenReturn(3L);
                                when(rs3.getTimestamp("recorded_at"))
                                        .thenReturn(Timestamp.valueOf(now.minusMinutes(40)));
                                handler.processRow(rs3);
                            } else if (sql.contains("FROM uavs WHERE")) {
                                // UAV 1: IN_USE (flying), low battery + stale
                                ResultSet r1 = mock(ResultSet.class);
                                when(r1.getLong("id")).thenReturn(1L);
                                when(r1.getString("serial_number")).thenReturn("UAV-1");
                                when(r1.getString("status")).thenReturn("IN_USE");
                                handler.processRow(r1);
                                // UAV 2: AVAILABLE (grounded), low battery recent -> WARNING
                                ResultSet r2 = mock(ResultSet.class);
                                when(r2.getLong("id")).thenReturn(2L);
                                when(r2.getString("serial_number")).thenReturn("UAV-2");
                                when(r2.getString("status")).thenReturn("AVAILABLE");
                                handler.processRow(r2);
                                // UAV 4: IN_USE, no telemetry -> UAV_TELEMETRY_MISSING WARNING
                                ResultSet r4 = mock(ResultSet.class);
                                when(r4.getLong("id")).thenReturn(4L);
                                when(r4.getString("serial_number")).thenReturn("UAV-4");
                                when(r4.getString("status")).thenReturn("IN_USE");
                                handler.processRow(r4);
                            } else if (sql.contains("FROM maintenance_schedules")) {
                                // 2 days overdue -> WARNING, 10 days overdue -> CRITICAL
                                ResultSet m1 = mock(ResultSet.class);
                                when(m1.getDate("next_due_date"))
                                        .thenReturn(Date.valueOf(LocalDate.now().minusDays(2)));
                                when(m1.getString("serial_number")).thenReturn("UAV-1");
                                when(m1.getString("title")).thenReturn("Rotor check");
                                when(m1.getLong("id")).thenReturn(1L);
                                when(m1.getLong("uav_id")).thenReturn(1L);
                                handler.processRow(m1);

                                ResultSet m2 = mock(ResultSet.class);
                                when(m2.getDate("next_due_date"))
                                        .thenReturn(Date.valueOf(LocalDate.now().minusDays(10)));
                                when(m2.getString("serial_number")).thenReturn("UAV-2");
                                when(m2.getString("title")).thenReturn("Full overhaul");
                                when(m2.getLong("id")).thenReturn(2L);
                                when(m2.getLong("uav_id")).thenReturn(2L);
                                handler.processRow(m2);
                            }
                            return null;
                        })
                .when(db)
                .query(anyString(), any(RowCallbackHandler.class), any(Object[].class));

        doAnswer(
                        inv -> {
                            String sql = inv.getArgument(0);
                            RowCallbackHandler handler = inv.getArgument(1);
                            if (sql.contains("FROM uav_telemetry")) {
                                ResultSet rs1 = mock(ResultSet.class);
                                when(rs1.getInt("battery_pct")).thenReturn(10);
                                when(rs1.wasNull()).thenReturn(false);
                                when(rs1.getLong("uav_id")).thenReturn(1L);
                                when(rs1.getTimestamp("recorded_at"))
                                        .thenReturn(Timestamp.valueOf(now.minusMinutes(20)));
                                handler.processRow(rs1);

                                ResultSet rs2 = mock(ResultSet.class);
                                when(rs2.getInt("battery_pct")).thenReturn(15);
                                when(rs2.wasNull()).thenReturn(false);
                                when(rs2.getLong("uav_id")).thenReturn(2L);
                                when(rs2.getTimestamp("recorded_at"))
                                        .thenReturn(Timestamp.valueOf(now.minusMinutes(5)));
                                handler.processRow(rs2);

                                ResultSet rs3 = mock(ResultSet.class);
                                when(rs3.getInt("battery_pct")).thenReturn(15);
                                when(rs3.wasNull()).thenReturn(false);
                                when(rs3.getLong("uav_id")).thenReturn(3L);
                                when(rs3.getTimestamp("recorded_at"))
                                        .thenReturn(Timestamp.valueOf(now.minusMinutes(60)));
                                handler.processRow(rs3);

                                ResultSet rs5 = mock(ResultSet.class);
                                when(rs5.getInt("battery_pct")).thenReturn(0);
                                when(rs5.wasNull()).thenReturn(true);
                                when(rs5.getLong("uav_id")).thenReturn(5L);
                                when(rs5.getTimestamp("recorded_at"))
                                        .thenReturn(Timestamp.valueOf(now.minusMinutes(1)));
                                handler.processRow(rs5);
                            } else if (sql.contains("FROM uavs WHERE")) {
                                ResultSet r1 = mock(ResultSet.class);
                                when(r1.getLong("id")).thenReturn(1L);
                                when(r1.getString("serial_number")).thenReturn("UAV-1");
                                when(r1.getString("status")).thenReturn("IN_USE");
                                handler.processRow(r1);

                                ResultSet r2 = mock(ResultSet.class);
                                when(r2.getLong("id")).thenReturn(2L);
                                when(r2.getString("serial_number")).thenReturn("UAV-2");
                                when(r2.getString("status")).thenReturn("AVAILABLE");
                                handler.processRow(r2);

                                ResultSet r3 = mock(ResultSet.class);
                                when(r3.getLong("id")).thenReturn(3L);
                                when(r3.getString("serial_number")).thenReturn("UAV-3");
                                when(r3.getString("status")).thenReturn("AVAILABLE");
                                handler.processRow(r3);

                                ResultSet r4 = mock(ResultSet.class);
                                when(r4.getLong("id")).thenReturn(4L);
                                when(r4.getString("serial_number")).thenReturn("UAV-4");
                                when(r4.getString("status")).thenReturn("IN_USE");
                                handler.processRow(r4);
                            }
                            return null;
                        })
                .when(db)
                .query(anyString(), any(RowCallbackHandler.class));

        // queryForObject for webhooks (failed & stuck), outbox (failing & lagging), invoices
        // (overdue)
        when(db.queryForObject(anyString(), any(RowMapper.class), any(Object[].class)))
                .thenAnswer(
                        inv -> {
                            String sql = inv.getArgument(0);
                            if (sql.contains("delivery_status = 'FAILED'")) {
                                return new Object[] {3L, Timestamp.valueOf(now.minusHours(2))};
                            }
                            if (sql.contains("delivery_status IN ('QUEUED'")) {
                                return new Object[] {2L, Timestamp.valueOf(now.minusHours(1))};
                            }
                            if (sql.contains("last_error IS NOT NULL")) {
                                return new Object[] {4L, Timestamp.valueOf(now.minusHours(3)), 6};
                            }
                            if (sql.contains("last_error IS NULL")) {
                                return new Object[] {5L, Timestamp.valueOf(now.minusMinutes(25))};
                            }
                            if (sql.contains("FROM invoices")) {
                                return new Object[] {2L, Timestamp.valueOf(now.minusDays(45))};
                            }
                            return null;
                        });

        // Expiring keys (< 24h WARNING and > 24h INFO)
        DeviceApiKey k1 = new DeviceApiKey();
        k1.setId(1L);
        k1.setName("key-soon");
        k1.setExpiresAt(now.plusHours(5));
        DeviceApiKey k2 = new DeviceApiKey();
        k2.setId(2L);
        k2.setName("key-later");
        k2.setExpiresAt(now.plusDays(3));
        when(deviceKeys.findExpiringBetween(any(), any())).thenReturn(List.of(k1, k2));

        // System health: UP, DOWN, DEGRADED, UNKNOWN
        when(healthService.check())
                .thenReturn(
                        new SystemHealthResponse(
                                "DEGRADED",
                                now,
                                List.of(
                                        new SystemHealthResponse.Component(
                                                "db", "UP", 1L, Map.of()),
                                        new SystemHealthResponse.Component(
                                                "r2", "DOWN", 5L, Map.of()),
                                        new SystemHealthResponse.Component(
                                                "mail", "DEGRADED", 10L, Map.of()),
                                        new SystemHealthResponse.Component(
                                                "ai", "MYSTERY", 2L, Map.of())),
                                null));

        AlertCenterServiceImpl svc =
                new AlertCenterServiceImpl(
                        db, settings, deviceKeys, healthProvider, weatherProvider);
        AlertCenterResponse res = svc.current();
        assertThat(res.items()).hasSizeGreaterThanOrEqualTo(12);
        assertThat(res.critical()).isGreaterThan(0);
        assertThat(res.warning()).isGreaterThan(0);
        assertThat(res.info()).isGreaterThan(0);

        // Also test collect() catching RuntimeException + warning branches (outbox attempts < 5,
        // invoices days <= 30, null timestamp)
        when(deviceKeys.findExpiringBetween(any(), any()))
                .thenThrow(new RuntimeException("db error"));
        when(healthService.check()).thenReturn(null);
        when(db.queryForObject(anyString(), any(RowMapper.class), any(Object[].class)))
                .thenAnswer(
                        inv -> {
                            String sql = inv.getArgument(0);
                            if (sql.contains("last_error IS NOT NULL")) {
                                return new Object[] {1L, null, 2};
                            }
                            if (sql.contains("FROM invoices")) {
                                return new Object[] {1L, null};
                            }
                            return null;
                        });
        AlertCenterResponse res2 = svc.current();
        assertThat(res2.items()).anyMatch(a -> "ALERT_SOURCE_UNAVAILABLE".equals(a.code()));
    }

    // ==================== BillingInvoiceLifecycleOperations & BillingServiceImpl
    // ====================

    @SuppressWarnings("unchecked")
    @Test
    void billingLifecycleAndServiceImpl_missedLinesAndBranches() {
        IServicePlanDao planDao = mock(IServicePlanDao.class);
        IInvoiceDao invoiceDao = mock(IInvoiceDao.class);
        IPaymentTransactionDao paymentDao = mock(IPaymentTransactionDao.class);
        IUserDao userDao = mock(IUserDao.class);
        IMissionDao missionDao = mock(IMissionDao.class);
        PermissionService permissions = mock(PermissionService.class);
        QuotaService quotaService = mock(QuotaService.class);
        FinancialOutboxService financialEvents = mock(FinancialOutboxService.class);
        JdbcTemplate billingJdbc = mock(JdbcTemplate.class);
        BillingMapper billingMapper = Mappers.getMapper(BillingMapper.class);
        PaymentSettingsService paymentSettingsService = mock(PaymentSettingsService.class);
        ICustomerBillingProfileDao billingProfileDao = mock(ICustomerBillingProfileDao.class);
        InvoiceMailService invoiceMailService = mock(InvoiceMailService.class);

        BillingInvoiceLifecycleOperations ops =
                new BillingInvoiceLifecycleOperations(
                        planDao,
                        invoiceDao,
                        userDao,
                        missionDao,
                        permissions,
                        quotaService,
                        financialEvents,
                        billingJdbc,
                        billingMapper,
                        paymentSettingsService,
                        billingProfileDao,
                        invoiceMailService);

        // listActivePlans
        ServicePlan activePlan = new ServicePlan();
        activePlan.setId(1L);
        activePlan.setCode("PRO");
        activePlan.setName("Pro");
        activePlan.setPrice(BigDecimal.valueOf(500_000));
        activePlan.setActive(true);
        when(planDao.findByActiveTrue()).thenReturn(List.of(activePlan));
        List<ServicePlanResponse> plans = ops.listActivePlans();
        assertThat(plans).hasSize(1);

        AppUser user = new AppUser();
        user.setId(10L);
        user.setUsername("cust1");
        user.setStatus(UserStatus.ACTIVE);

        Authentication auth = mock(Authentication.class);
        when(auth.isAuthenticated()).thenReturn(true);
        when(auth.getName()).thenReturn("cust1");

        // listInvoices overload: both status==null && !overdue, and filtered (canManage false vs
        // true)
        Pageable pageable = PageRequest.of(0, 10);
        when(permissions.has(auth, "USER_MANAGE")).thenReturn(false);
        when(invoiceDao.findByUserIdOrderByCreatedAtDesc(10L, pageable))
                .thenReturn(new PageImpl<>(List.of()));
        assertThat(ops.listInvoices(user, auth, pageable, null, false).content()).isEmpty();

        when(invoiceDao.findAll(
                        any(com.uav.platform.dao.base.HibernateSpecification.class), eq(pageable)))
                .thenReturn(new PageImpl<>(List.of()));
        assertThat(ops.listInvoices(user, auth, pageable, InvoiceStatus.PENDING, false).content())
                .isEmpty();
        when(permissions.has(auth, "USER_MANAGE")).thenReturn(true);
        assertThat(ops.listInvoices(user, auth, pageable, null, true).content()).isEmpty();

        // renderInvoiceReceiptPdf with billingProfileDao null & paymentSettingsService null
        BillingInvoiceLifecycleOperations opsNoOptionals =
                new BillingInvoiceLifecycleOperations(
                        planDao,
                        invoiceDao,
                        userDao,
                        missionDao,
                        permissions,
                        quotaService,
                        null,
                        billingJdbc,
                        billingMapper,
                        null,
                        null,
                        null);
        Invoice inv =
                new Invoice(
                        "INV-1",
                        user,
                        null,
                        activePlan,
                        BigDecimal.valueOf(100_000),
                        LocalDateTime.now().plusDays(7),
                        "n");
        inv.setId(50L);
        assertThat(opsNoOptionals.renderInvoiceReceiptPdf(inv, id -> null)).isNotEmpty();

        when(billingProfileDao.findById(10L)).thenReturn(Optional.of(new CustomerBillingProfile()));
        when(paymentSettingsService.current()).thenReturn(mock(PaymentAccountSettings.class));
        assertThat(ops.renderInvoiceReceiptPdf(inv, id -> null)).isNotEmpty();

        // sendInvoiceEmail when invoiceMailService is null vs present
        assertThatThrownBy(() -> opsNoOptionals.sendInvoiceEmail(inv, "a@b.com"))
                .isInstanceOf(SystemException.class);
        when(invoiceMailService.sendInvoiceEmail(inv, "a@b.com"))
                .thenReturn(
                        new InvoiceEmailDispatchResponse(
                                50L, "INV-1", "a@b.com", true, LocalDateTime.now()));
        assertThat(ops.sendInvoiceEmail(inv, "a@b.com").pdfAttached()).isTrue();

        // createInvoice: user not found, mission CANCELLED/REJECTED, financialEvents null
        when(permissions.has(auth, "USER_MANAGE")).thenReturn(true);
        when(userDao.findById(999L)).thenReturn(Optional.empty());
        assertThatThrownBy(
                        () ->
                                ops.createInvoice(
                                        new CreateInvoiceRequest(
                                                999L, null, null, BigDecimal.valueOf(1000), null),
                                        auth,
                                        7,
                                        i -> {}))
                .isInstanceOf(SystemException.class);

        when(userDao.findById(10L)).thenReturn(Optional.of(user));
        Mission cancelledMission = new Mission();
        cancelledMission.setId(77L);
        cancelledMission.setCustomer(user);
        cancelledMission.setStatus(MissionStatus.CANCELLED);
        when(missionDao.findById(77L)).thenReturn(Optional.of(cancelledMission));
        assertThatThrownBy(
                        () ->
                                ops.createInvoice(
                                        new CreateInvoiceRequest(
                                                10L, 77L, null, BigDecimal.valueOf(1000), null),
                                        auth,
                                        7,
                                        i -> {}))
                .isInstanceOf(SystemException.class);

        cancelledMission.setStatus(MissionStatus.REJECTED);
        assertThatThrownBy(
                        () ->
                                ops.createInvoice(
                                        new CreateInvoiceRequest(
                                                10L, 77L, null, BigDecimal.valueOf(1000), null),
                                        auth,
                                        7,
                                        i -> {}))
                .isInstanceOf(SystemException.class);

        when(invoiceDao.save(any())).thenAnswer(a -> a.getArgument(0));
        InvoiceResponse createdNoFin =
                opsNoOptionals.createInvoice(
                        new CreateInvoiceRequest(10L, null, null, BigDecimal.valueOf(1000), "note"),
                        auth,
                        7,
                        i -> {});
        assertThat(createdNoFin).isNotNull();

        // subscribe: inactive plan, switching from existing open plan invoice to free plan (price
        // == 0)
        ServicePlan inactivePlan = new ServicePlan();
        inactivePlan.setId(2L);
        inactivePlan.setCode("OLD");
        inactivePlan.setActive(false);
        when(planDao.findByCode("OLD")).thenReturn(Optional.of(inactivePlan));
        assertThatThrownBy(() -> ops.subscribe(user, "OLD", 7, i -> {}))
                .isInstanceOf(SystemException.class);

        ServicePlan freePlan = new ServicePlan();
        freePlan.setId(3L);
        freePlan.setCode("FREE");
        freePlan.setActive(true);
        freePlan.setPrice(BigDecimal.ZERO);
        freePlan.setMaxMonthlyFlightHours(5.0);
        when(planDao.findByCode("FREE")).thenReturn(Optional.of(freePlan));

        Invoice otherPlanOpen =
                new Invoice(
                        "INV-OLD",
                        user,
                        null,
                        activePlan,
                        BigDecimal.valueOf(500_000),
                        LocalDateTime.now().plusDays(3),
                        null);
        otherPlanOpen.setId(51L);
        otherPlanOpen.setStatus(InvoiceStatus.PENDING);
        Invoice missionInv =
                new Invoice(
                        "INV-MSN",
                        user,
                        cancelledMission,
                        null,
                        BigDecimal.valueOf(500_000),
                        LocalDateTime.now().plusDays(3),
                        null);
        missionInv.setStatus(InvoiceStatus.PENDING);
        Invoice paidInv =
                new Invoice(
                        "INV-PAID",
                        user,
                        null,
                        activePlan,
                        BigDecimal.valueOf(500_000),
                        LocalDateTime.now().plusDays(3),
                        null);
        paidInv.setStatus(InvoiceStatus.PAID);
        when(invoiceDao.findByUserId(10L)).thenReturn(List.of(paidInv, missionInv, otherPlanOpen));

        assertThat(ops.subscribe(user, "FREE", 7, i -> {})).isNull();
        verify(quotaService).updateQuota(eq(10L), any());
        assertThat(otherPlanOpen.getStatus()).isEqualTo(InvoiceStatus.CANCELLED);

        // cancelInvoice: non-pending conflict, admin with null reason, non-admin without mission
        Invoice paidForCancel =
                new Invoice(
                        "INV-P", user, null, activePlan, BigDecimal.TEN, LocalDateTime.now(), null);
        paidForCancel.setStatus(InvoiceStatus.PAID);
        assertThatThrownBy(() -> ops.cancelInvoice(paidForCancel, "r", auth, i -> {}))
                .isInstanceOf(SystemException.class);

        Invoice pendingAdminCancel =
                new Invoice(
                        "INV-C1",
                        user,
                        cancelledMission,
                        null,
                        BigDecimal.TEN,
                        LocalDateTime.now(),
                        null);
        pendingAdminCancel.setStatus(InvoiceStatus.PENDING);
        ops.cancelInvoice(pendingAdminCancel, null, auth, i -> {});
        assertThat(pendingAdminCancel.getStatus()).isEqualTo(InvoiceStatus.CANCELLED);

        // cancelOpenMissionInvoices null mission & null id
        assertThat(ops.cancelOpenMissionInvoices(null, "r", i -> {})).isZero();
        assertThat(ops.cancelOpenMissionInvoices(new Mission(), "r", i -> {})).isZero();

        // BillingServiceImpl missed lines & branches
        BillingServiceImpl billingSvc =
                new BillingServiceImpl(
                        planDao,
                        invoiceDao,
                        paymentDao,
                        userDao,
                        missionDao,
                        permissions,
                        null,
                        null);
        RealtimeEventBroadcaster broadcaster = mock(RealtimeEventBroadcaster.class);
        billingSvc.setRealtimeBroadcaster(broadcaster);
        ObjectProvider<NotificationService> notifProvider = mock(ObjectProvider.class);
        billingSvc.setNotifications(notifProvider);
        ReflectionTestUtils.setField(billingSvc, "billingJdbc", billingJdbc);
        ReflectionTestUtils.setField(billingSvc, "quotaService", quotaService);

        assertThat(billingSvc.listActivePlans()).hasSize(1);
        assertThat(
                        BillingServiceImpl.invoiceFilter(
                                10L, InvoiceStatus.PENDING, false, LocalDateTime.now()))
                .isNotNull();
        assertThat(BillingServiceImpl.wholeDong(null)).isNull();
        assertThat(BillingServiceImpl.wholeDong(new BigDecimal("100.6")))
                .isEqualByComparingTo("101");

        // getCurrentUser: AnonymousAuthenticationToken & locked user
        Authentication anon =
                new AnonymousAuthenticationToken(
                        "k", "anon", List.of(new SimpleGrantedAuthority("ROLE_ANONYMOUS")));
        assertThatThrownBy(() -> billingSvc.listInvoices(anon, pageable))
                .isInstanceOf(SystemException.class);

        AppUser locked = new AppUser();
        locked.setId(20L);
        locked.setUsername("locked");
        locked.setStatus(UserStatus.ACTIVE);
        locked.setManualLocked(true);
        Authentication lockedAuth = mock(Authentication.class);
        when(lockedAuth.isAuthenticated()).thenReturn(true);
        when(lockedAuth.getName()).thenReturn("locked");
        when(userDao.findByUsername("locked")).thenReturn(Optional.of(locked));
        assertThatThrownBy(() -> billingSvc.listInvoices(lockedAuth, pageable))
                .isInstanceOf(SystemException.class);

        // listInvoices overload (overdue=true vs both false)
        when(userDao.findByUsername("cust1")).thenReturn(Optional.of(user));
        when(invoiceDao.findAll(pageable)).thenReturn(new PageImpl<>(List.of()));
        assertThat(billingSvc.listInvoices(auth, pageable, null, false).content()).isEmpty();
        assertThat(billingSvc.listInvoices(auth, pageable, null, true).content()).isEmpty();

        // processPaymentIpn(request) 1-arg overload -> rejects when providerDisabled
        PaymentIpnRequest ipnReq = new PaymentIpnRequest("INV-1", 50L, "TX-1", null, "SUCCESS");
        assertThatThrownBy(() -> billingSvc.processPaymentIpn(ipnReq))
                .isInstanceOf(SystemException.class);

        // processSepayWebhook when paymentSettingsService is null
        SepayWebhookRequest sepayReq =
                new SepayWebhookRequest(
                        1L,
                        "MB",
                        "2026-01-01",
                        "123",
                        null,
                        "INV-1",
                        "in",
                        BigDecimal.TEN,
                        BigDecimal.TEN,
                        null,
                        "REF",
                        "desc");
        assertThatThrownBy(() -> billingSvc.processSepayWebhook(sepayReq, null, null))
                .isInstanceOf(SystemException.class);

        // publishInvoiceRealtime & notifyCustomer via expireOverduePlanInvoices
        Invoice overdueInv =
                new Invoice(
                        "INV-EXP",
                        user,
                        null,
                        activePlan,
                        BigDecimal.TEN,
                        LocalDateTime.now().minusDays(2),
                        null);
        overdueInv.setId(60L);
        overdueInv.setStatus(InvoiceStatus.PENDING);
        when(invoiceDao.findByStatusAndDueDateBeforeAndMissionIsNull(
                        eq(InvoiceStatus.PENDING), any()))
                .thenReturn(List.of(overdueInv));

        // 1) notifProvider returns null
        when(notifProvider.getIfAvailable()).thenReturn(null);
        assertThat(billingSvc.expireOverduePlanInvoices()).isEqualTo(1);
        verify(broadcaster).publishInvoiceUpdated(10L, 60L, "INV-EXP", "EXPIRED");

        // 2) notifProvider throws RuntimeException inside sendNotification
        overdueInv.setStatus(InvoiceStatus.PENDING);
        NotificationService failingNotif = mock(NotificationService.class);
        doThrow(new RuntimeException("boom")).when(failingNotif).sendNotification(any());
        when(notifProvider.getIfAvailable()).thenReturn(failingNotif);
        assertThat(billingSvc.expireOverduePlanInvoices()).isEqualTo(1);

        // 3) invoice with null user -> publishInvoiceRealtime customerId == null & notifyCustomer
        // skips
        Invoice noUserInv =
                new Invoice(
                        "INV-NOUSER",
                        null,
                        null,
                        activePlan,
                        BigDecimal.TEN,
                        LocalDateTime.now().minusDays(2),
                        null);
        noUserInv.setId(61L);
        noUserInv.setStatus(InvoiceStatus.PENDING);
        when(invoiceDao.findByStatusAndDueDateBeforeAndMissionIsNull(
                        eq(InvoiceStatus.PENDING), any()))
                .thenReturn(List.of(noUserInv));
        assertThat(billingSvc.expireOverduePlanInvoices()).isEqualTo(1);
        verify(broadcaster).publishInvoiceUpdated(null, 61L, "INV-NOUSER", "EXPIRED");
    }
}
