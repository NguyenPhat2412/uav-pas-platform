package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dao.INotificationDao;
import com.uav.platform.dao.INotificationModulePolicyDao;
import com.uav.platform.dao.IPermissionDao;
import com.uav.platform.dao.IPushDeviceTokenDao;
import com.uav.platform.dao.IRoleTemplateDao;
import com.uav.platform.dao.IRoleTemplatePermissionDao;
import com.uav.platform.dao.IServicePlanDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.IUserNotificationPreferenceDao;
import com.uav.platform.dto.record.EffectiveNotificationChannels;
import com.uav.platform.dto.request.CreateNotificationRequest;
import com.uav.platform.dto.request.RegisterPushTokenRequest;
import com.uav.platform.dto.request.ServicePlanRequest;
import com.uav.platform.dto.request.ServicePlanUpdateRequest;
import com.uav.platform.dto.request.UpdateNotificationModulePolicyRequest;
import com.uav.platform.dto.request.UpdateUserNotificationPreferenceRequest;
import com.uav.platform.dto.response.NotificationModulePolicyResponse;
import com.uav.platform.dto.response.NotificationResponse;
import com.uav.platform.dto.response.PushTokenResponse;
import com.uav.platform.dto.response.RoleTemplateResponse;
import com.uav.platform.dto.response.ServicePlanResponse;
import com.uav.platform.dto.response.UserNotificationModulePreferenceResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Notification;
import com.uav.platform.entity.NotificationModulePolicy;
import com.uav.platform.entity.Permission;
import com.uav.platform.entity.PushDeviceToken;
import com.uav.platform.entity.RoleTemplate;
import com.uav.platform.entity.RoleTemplatePermission;
import com.uav.platform.entity.ServicePlan;
import com.uav.platform.entity.UserNotificationPreference;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.NotificationModuleCode;
import com.uav.platform.enums.NotificationSeverity;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.PermissionCode;
import com.uav.platform.enums.PushPlatform;
import com.uav.platform.enums.UserRole;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.BillingMapper;
import com.uav.platform.mapper.NotificationMapper;
import com.uav.platform.mapper.RoleTemplateMapper;
import com.uav.platform.security.AccessRecoveryGuard;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.NotificationService;
import com.uav.platform.transport.RealtimeEventBroadcaster;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@ExtendWith(MockitoExtension.class)
class BatchBNotificationAdminExamCoverageTest {

    private static AppUser user(Long id, String username) {
        AppUser u = new AppUser();
        u.setId(id);
        u.setUsername(username);
        u.setEmail(username + "@uav.local");
        u.setFullName("User " + username);
        return u;
    }

    // =========================================================================
    // 1. NotificationPolicyServiceImpl
    // =========================================================================

    @Test
    void notificationPolicyService_listModulesUpdateAndSendTestBranches() {
        INotificationModulePolicyDao policyDao = mock(INotificationModulePolicyDao.class);
        IUserNotificationPreferenceDao prefDao = mock(IUserNotificationPreferenceDao.class);
        IUserDao userDao = mock(IUserDao.class);
        NotificationPolicyOperations ops = mock(NotificationPolicyOperations.class);
        NotificationService notifSvc = mock(NotificationService.class);

        NotificationPolicyServiceImpl service =
                new NotificationPolicyServiceImpl(policyDao, prefDao, userDao, ops, notifSvc);

        NotificationModulePolicy sarPolicy =
                NotificationPolicyOperations.fallbackPolicy(NotificationModuleCode.SAR);
        NotificationModulePolicy missionPolicy =
                NotificationPolicyOperations.fallbackPolicy(NotificationModuleCode.MISSION);
        when(ops.ensureAllSeeded()).thenReturn(List.of(sarPolicy, missionPolicy));

        List<NotificationModulePolicyResponse> modules = service.listModules();
        assertEquals(2, modules.size());

        // updateModule (fallback + negative cooldown clamped to 0)
        when(policyDao.findByModuleCode(NotificationModuleCode.BILLING))
                .thenReturn(Optional.empty());
        when(policyDao.save(any())).thenAnswer(inv -> inv.getArgument(0));
        NotificationModulePolicyResponse updated =
                service.updateModule(
                        NotificationModuleCode.BILLING,
                        new UpdateNotificationModulePolicyRequest(
                                true,
                                NotificationSeverity.ACTION,
                                false,
                                true,
                                true,
                                false,
                                true,
                                false,
                                -10));
        assertEquals(0, updated.cooldownSeconds());
        assertEquals(NotificationModuleCode.BILLING, updated.moduleCode());

        // auth null / blank -> unauthorized
        assertThrows(
                SystemException.class,
                () -> service.sendTestNotification(NotificationModuleCode.SAR, null));
        Authentication blankAuth = new TestingAuthenticationToken("   ", "n/a");
        assertThrows(
                SystemException.class,
                () -> service.sendTestNotification(NotificationModuleCode.SAR, blankAuth));

        Authentication auth = new TestingAuthenticationToken("admin", "n/a");
        AppUser admin = user(1L, "admin");
        when(userDao.findByUsername("admin")).thenReturn(Optional.of(admin));

        // disabled module -> CONFLICT
        NotificationModulePolicy disabled =
                NotificationPolicyOperations.fallbackPolicy(NotificationModuleCode.SYSTEM);
        disabled.setEnabled(false);
        when(policyDao.findByModuleCode(NotificationModuleCode.SYSTEM))
                .thenReturn(Optional.of(disabled));
        SystemException disabledEx =
                assertThrows(
                        SystemException.class,
                        () -> service.sendTestNotification(NotificationModuleCode.SYSTEM, auth));
        assertEquals(HttpStatus.CONFLICT, disabledEx.getStatus());

        // enabled switch branches: SAR, MISSION, BILLING, SUPPORT (default)
        NotificationResponse dummyResp =
                new NotificationResponse(
                        10L,
                        1L,
                        "t",
                        "c",
                        NotificationType.SYSTEM,
                        NotificationModuleCode.SYSTEM,
                        NotificationSeverity.INFO,
                        "SYSTEM",
                        null,
                        false,
                        LocalDateTime.now());
        when(notifSvc.sendNotification(any())).thenReturn(dummyResp);

        for (NotificationModuleCode code :
                List.of(
                        NotificationModuleCode.SAR,
                        NotificationModuleCode.MISSION,
                        NotificationModuleCode.BILLING,
                        NotificationModuleCode.SUPPORT)) {
            NotificationModulePolicy p = NotificationPolicyOperations.fallbackPolicy(code);
            p.setEnabled(true);
            when(policyDao.findByModuleCode(code)).thenReturn(Optional.of(p));
            assertNotNull(service.sendTestNotification(code, auth));
        }

        ArgumentCaptor<CreateNotificationRequest> captor =
                ArgumentCaptor.forClass(CreateNotificationRequest.class);
        verify(notifSvc, times(4)).sendNotification(captor.capture());
        List<NotificationType> types =
                captor.getAllValues().stream().map(CreateNotificationRequest::type).toList();
        assertEquals(
                List.of(
                        NotificationType.SAR_TARGET_FOUND,
                        NotificationType.MISSION_STATUS_CHANGED,
                        NotificationType.PAYMENT,
                        NotificationType.SYSTEM),
                types);
    }

    @Test
    void notificationPolicyService_listAndUpdateUserPreferences() {
        INotificationModulePolicyDao policyDao = mock(INotificationModulePolicyDao.class);
        IUserNotificationPreferenceDao prefDao = mock(IUserNotificationPreferenceDao.class);
        IUserDao userDao = mock(IUserDao.class);
        NotificationPolicyOperations ops = mock(NotificationPolicyOperations.class);
        NotificationService notifSvc = mock(NotificationService.class);

        NotificationPolicyServiceImpl service =
                new NotificationPolicyServiceImpl(policyDao, prefDao, userDao, ops, notifSvc);

        Authentication auth = new TestingAuthenticationToken("pilot", "n/a");
        AppUser pilot = user(2L, "pilot");
        when(userDao.findByUsername("pilot")).thenReturn(Optional.of(pilot));

        NotificationModulePolicy sar =
                NotificationPolicyOperations.fallbackPolicy(NotificationModuleCode.SAR);
        sar.setMandatory(true);
        NotificationModulePolicy billing =
                NotificationPolicyOperations.fallbackPolicy(NotificationModuleCode.BILLING);
        billing.setMandatory(false);
        when(ops.ensureAllSeeded()).thenReturn(List.of(sar, billing));

        UserNotificationPreference existingPref = new UserNotificationPreference();
        existingPref.setUser(pilot);
        existingPref.setModuleCode(NotificationModuleCode.BILLING);
        existingPref.setMuted(false);
        existingPref.setScreenPopupEnabled(true);
        existingPref.setDesktopOsEnabled(true);
        existingPref.setMobilePushEnabled(true);
        existingPref.setEmailEnabled(false);
        when(prefDao.findByUserId(2L)).thenReturn(List.of(existingPref));

        List<UserNotificationModulePreferenceResponse> prefs = service.listUserPreferences(auth);
        assertEquals(2, prefs.size());

        // mandatory policy rejecting muted=true
        when(policyDao.findByModuleCode(NotificationModuleCode.SAR)).thenReturn(Optional.of(sar));
        assertThrows(
                SystemException.class,
                () ->
                        service.updateUserPreference(
                                NotificationModuleCode.SAR,
                                new UpdateUserNotificationPreferenceRequest(
                                        true, true, true, true, true),
                                auth));

        // mandatory policy rejecting screenPopupEnabled=false
        assertThrows(
                SystemException.class,
                () ->
                        service.updateUserPreference(
                                NotificationModuleCode.SAR,
                                new UpdateUserNotificationPreferenceRequest(
                                        false, false, true, true, true),
                                auth));

        // mandatory policy succeeding and creating new UserNotificationPreference
        when(prefDao.findByUserIdAndModuleCode(2L, NotificationModuleCode.SAR))
                .thenReturn(Optional.empty());
        when(prefDao.save(any())).thenAnswer(inv -> inv.getArgument(0));
        UserNotificationModulePreferenceResponse sarSaved =
                service.updateUserPreference(
                        NotificationModuleCode.SAR,
                        new UpdateUserNotificationPreferenceRequest(false, true, false, true, true),
                        auth);
        assertFalse(sarSaved.muted());
        assertTrue(sarSaved.screenPopupEnabled());

        // non-mandatory policy updating existing preference
        when(policyDao.findByModuleCode(NotificationModuleCode.BILLING))
                .thenReturn(Optional.of(billing));
        when(prefDao.findByUserIdAndModuleCode(2L, NotificationModuleCode.BILLING))
                .thenReturn(Optional.of(existingPref));
        UserNotificationModulePreferenceResponse billingSaved =
                service.updateUserPreference(
                        NotificationModuleCode.BILLING,
                        new UpdateUserNotificationPreferenceRequest(
                                true, false, false, false, false),
                        auth);
        assertTrue(billingSaved.muted());
    }

    // =========================================================================
    // 2. NotificationBroadcastOperations
    // =========================================================================

    @Test
    void notificationBroadcastOperations_allBranches() {
        IUserDao userDao = mock(IUserDao.class);
        NotificationService notifSvc = mock(NotificationService.class);
        NotificationBroadcastOperations ops =
                new NotificationBroadcastOperations(userDao, notifSvc);

        // null / blank actor
        ops.notifyActor(null, "T", "C", NotificationType.SYSTEM, "REF", 1L);
        ops.notifyActor("   ", "T", "C", NotificationType.SYSTEM, "REF", 1L);
        verifyNoInteractions(userDao, notifSvc);

        // user not found & user with null id
        when(userDao.findByUsername("missing")).thenReturn(Optional.empty());
        ops.notifyActor("missing", "T", "C", NotificationType.SYSTEM, "REF", 1L);

        AppUser noId = new AppUser();
        noId.setUsername("noid");
        when(userDao.findByUsername("noid")).thenReturn(Optional.of(noId));
        ops.notifyActor("noid", "T", "C", NotificationType.SYSTEM, "REF", 1L);
        verifyNoInteractions(notifSvc);

        // happy path
        AppUser ok = user(5L, "alice");
        when(userDao.findByUsername("alice")).thenReturn(Optional.of(ok));
        ops.notifyActor(" alice ", "Title", "Body", NotificationType.PAYMENT, "INVOICE", 9L);
        verify(notifSvc).sendNotification(any(CreateNotificationRequest.class));

        // runtime exception swallowed gracefully
        doThrow(new RuntimeException("boom")).when(notifSvc).sendNotification(any());
        assertDoesNotThrow(
                () ->
                        ops.notifyActor(
                                "alice", "Title", "Body", NotificationType.PAYMENT, "INVOICE", 9L));
    }

    // =========================================================================
    // 3. NotificationServiceImpl
    // =========================================================================

    @Test
    void notificationServiceImpl_listReadSendAndPushTokens() {
        INotificationDao notifDao = mock(INotificationDao.class);
        IUserDao userDao = mock(IUserDao.class);
        NotificationMapper mapper = mock(NotificationMapper.class);
        IPushDeviceTokenDao pushDao = mock(IPushDeviceTokenDao.class);
        NotificationDeliveryOperations deliveryOps = mock(NotificationDeliveryOperations.class);
        NotificationPolicyOperations policyOps = mock(NotificationPolicyOperations.class);
        RealtimeEventBroadcaster realtime = mock(RealtimeEventBroadcaster.class);

        NotificationServiceImpl svc = new NotificationServiceImpl(notifDao, userDao, mapper);

        // getCurrentUser unauthorized when auth null / blank
        assertThrows(SystemException.class, () -> svc.countUnread(null));
        assertThrows(
                SystemException.class,
                () -> svc.countUnread(new TestingAuthenticationToken("  ", "n/a")));

        Authentication auth = new TestingAuthenticationToken("bob", "n/a");
        AppUser bob = user(7L, "bob");
        AppUser other = user(8L, "other");
        when(userDao.findByUsername("bob")).thenReturn(Optional.of(bob));

        // listForUser & countUnread & markAllAsRead
        Notification n1 = new Notification();
        n1.setId(100L);
        n1.setUser(bob);
        n1.setIsRead(false);
        NotificationResponse resp1 =
                new NotificationResponse(
                        100L,
                        7L,
                        "Hi",
                        "Body",
                        NotificationType.SYSTEM,
                        NotificationModuleCode.SYSTEM,
                        NotificationSeverity.INFO,
                        null,
                        null,
                        true,
                        LocalDateTime.now());
        when(mapper.toResponse(any())).thenReturn(resp1);
        when(notifDao.findByUserIdOrderByCreatedAtDesc(eq(7L), any()))
                .thenReturn(new PageImpl<>(List.of(n1)));
        PageResponse<NotificationResponse> page = svc.listForUser(auth, PageRequest.of(0, 10));
        assertEquals(1, page.content().size());

        when(notifDao.countByUserIdAndIsReadFalse(7L)).thenReturn(3L);
        assertEquals(3L, svc.countUnread(auth));

        svc.markAllAsRead(auth);
        verify(notifDao).markAllAsReadForUser(7L);

        // markAsRead: not found, wrong owner, success
        when(notifDao.findById(999L)).thenReturn(Optional.empty());
        assertThrows(SystemException.class, () -> svc.markAsRead(999L, auth));

        Notification foreign = new Notification();
        foreign.setId(101L);
        foreign.setUser(other);
        when(notifDao.findById(101L)).thenReturn(Optional.of(foreign));
        assertThrows(SystemException.class, () -> svc.markAsRead(101L, auth));

        when(notifDao.findById(100L)).thenReturn(Optional.of(n1));
        when(notifDao.save(n1)).thenReturn(n1);
        assertNotNull(svc.markAsRead(100L, auth));
        assertTrue(n1.getIsRead());

        // sendNotification: missing user
        when(userDao.findById(404L)).thenReturn(Optional.empty());
        assertThrows(
                SystemException.class,
                () ->
                        svc.sendNotification(
                                new CreateNotificationRequest(
                                        404L, "T", "C", NotificationType.SYSTEM, null, null)));

        // sendNotification: disabled channel -> suppressed response
        when(userDao.findById(7L)).thenReturn(Optional.of(bob));
        svc.setPolicyOperations(policyOps);
        svc.setDeliveryOperations(deliveryOps);
        svc.setRealtime(realtime);
        when(policyOps.evaluate(eq(7L), any(), any()))
                .thenReturn(
                        new EffectiveNotificationChannels(
                                NotificationModuleCode.SYSTEM,
                                NotificationSeverity.INFO,
                                false,
                                false,
                                false,
                                false,
                                false,
                                false,
                                false,
                                0));
        NotificationResponse suppressed =
                svc.sendNotification(
                        new CreateNotificationRequest(7L, "Sup", "Body", null, "SYSTEM", 1L));
        assertNull(suppressed.id());
        assertTrue(suppressed.isRead());

        // sendNotification: enabled + cooldown false -> dispatches & publishes
        when(policyOps.evaluate(eq(7L), any(), any()))
                .thenReturn(
                        new EffectiveNotificationChannels(
                                NotificationModuleCode.BILLING,
                                NotificationSeverity.ACTION,
                                true,
                                false,
                                true,
                                true,
                                true,
                                true,
                                true,
                                60));
        when(notifDao
                        .existsByUserIdAndModuleCodeAndReferenceTypeAndReferenceIdAndCreatedAtAfter(
                                eq(7L),
                                eq(NotificationModuleCode.BILLING),
                                eq("INVOICE"),
                                eq(12L),
                                any()))
                .thenReturn(false);
        when(notifDao.save(any())).thenAnswer(inv -> inv.getArgument(0));
        svc.sendNotification(
                new CreateNotificationRequest(
                        7L, "Pay", "Paid", NotificationType.PAYMENT, "INVOICE", 12L));
        verify(deliveryOps).dispatchAfterCommit(any());
        verify(realtime).publishNotificationCreated(eq(7L), any(), anyLong(), eq(true), eq(true));

        // registerPushToken & unregisterPushToken when pushTokenDao == null
        RegisterPushTokenRequest tokenReq =
                new RegisterPushTokenRequest("tok-123", PushPlatform.ANDROID, "Pixel");
        assertThrows(SystemException.class, () -> svc.registerPushToken(tokenReq, auth));
        assertThrows(SystemException.class, () -> svc.unregisterPushToken("   ", auth));
        assertThrows(SystemException.class, () -> svc.unregisterPushToken(null, auth));
        assertDoesNotThrow(() -> svc.unregisterPushToken("tok-123", auth));

        // registerPushToken & unregisterPushToken when pushTokenDao != null
        svc.setPushTokenRepository(pushDao);
        when(pushDao.findByToken("tok-123")).thenReturn(Optional.empty());
        when(pushDao.save(any())).thenAnswer(inv -> inv.getArgument(0));
        PushTokenResponse registered = svc.registerPushToken(tokenReq, auth);
        assertEquals("tok-123", registered.token());

        PushDeviceToken existingTok = new PushDeviceToken();
        existingTok.setUser(bob);
        existingTok.setToken("tok-123");
        existingTok.setActive(true);
        when(pushDao.findByToken("tok-123")).thenReturn(Optional.of(existingTok));
        svc.unregisterPushToken(" tok-123 ", auth);
        assertFalse(existingTok.isActive());
    }

    // =========================================================================
    // 4. PlanAdministrationServiceImpl
    // =========================================================================

    @Test
    void planAdministrationService_crudAndAudit() {
        IServicePlanDao plans = mock(IServicePlanDao.class);
        BillingMapper mapper = mock(BillingMapper.class);
        AuditLogService audit = mock(AuditLogService.class);
        PlanAdministrationServiceImpl svc = new PlanAdministrationServiceImpl(plans, mapper, audit);

        ServicePlan existing = new ServicePlan();
        existing.setId(1L);
        existing.setCode("PRO");
        existing.setName("Pro");
        existing.setPrice(new BigDecimal("99000"));
        when(mapper.toPlanResponse(any()))
                .thenAnswer(
                        inv -> {
                            ServicePlan p = inv.getArgument(0);
                            return new ServicePlanResponse(
                                    p.getId(),
                                    p.getCode(),
                                    p.getName(),
                                    p.getPrice(),
                                    p.getBillingCycle(),
                                    p.getMaxMonthlyFlightHours(),
                                    p.getMaxConcurrentUavs(),
                                    p.getAllowSarAi(),
                                    p.getDescription(),
                                    p.getActive());
                        });

        // listAll
        when(plans.findAll(Sort.by("price", "id"))).thenReturn(List.of(existing));
        assertEquals(1, svc.listAll().size());

        // create conflict
        when(plans.findByCode("PRO")).thenReturn(Optional.of(existing));
        ServicePlanRequest dupReq =
                new ServicePlanRequest(
                        "PRO", "Pro", new BigDecimal("99000"), "MONTHLY", 50.0, 3, true, "desc");
        assertThrows(SystemException.class, () -> svc.create(dupReq, "admin"));

        // create success
        when(plans.findByCode("STARTER")).thenReturn(Optional.empty());
        when(plans.save(any())).thenAnswer(inv -> inv.getArgument(0));
        ServicePlanRequest createReq =
                new ServicePlanRequest(
                        "STARTER",
                        " Starter ",
                        new BigDecimal("49000"),
                        "MONTHLY",
                        20.0,
                        1,
                        false,
                        "  Basic plan  ");
        ServicePlanResponse created = svc.create(createReq, "admin");
        assertEquals("STARTER", created.code());
        assertEquals("Basic plan", created.description());
        verify(audit)
                .record(
                        null,
                        "admin",
                        AuditAction.CREATE,
                        "SERVICE_PLAN",
                        "STARTER",
                        "price=49000");

        // update success (blank description -> null) + not found
        when(plans.findById(1L)).thenReturn(Optional.of(existing));
        ServicePlanResponse updated =
                svc.update(
                        1L,
                        new ServicePlanUpdateRequest(
                                "Pro Plus",
                                new BigDecimal("199000"),
                                "YEARLY",
                                200.0,
                                10,
                                true,
                                "   "),
                        "admin");
        assertNull(updated.description());
        assertEquals("Pro Plus", updated.name());

        when(plans.findById(99L)).thenReturn(Optional.empty());
        assertThrows(SystemException.class, () -> svc.setActive(99L, false, "admin"));

        // setActive true & false
        assertTrue(svc.setActive(1L, true, "admin").active());
        assertFalse(svc.setActive(1L, false, "admin").active());
    }

    // =========================================================================
    // 5. RoleTemplateServiceImpl
    // =========================================================================

    @Test
    void roleTemplateService_constructorsListAndSetPermission() {
        IRoleTemplateDao templates = mock(IRoleTemplateDao.class);
        IRoleTemplatePermissionDao assignments = mock(IRoleTemplatePermissionDao.class);
        IPermissionDao permissions = mock(IPermissionDao.class);
        AuditLogService audit = mock(AuditLogService.class);
        AccessRecoveryGuard recovery = mock(AccessRecoveryGuard.class);
        RoleTemplateMapper mapper = mock(RoleTemplateMapper.class);

        // Exercise 4-arg and 5-arg constructors
        RoleTemplateServiceImpl fourArg =
                new RoleTemplateServiceImpl(templates, assignments, permissions, audit);
        RoleTemplateServiceImpl fiveArg =
                new RoleTemplateServiceImpl(templates, assignments, permissions, audit, recovery);
        RoleTemplateServiceImpl sixArg =
                new RoleTemplateServiceImpl(
                        templates, assignments, permissions, audit, recovery, mapper);

        RoleTemplate tpl = new RoleTemplate(UserRole.ROLE_PILOT, "Pilot");
        tpl.setId(11L);
        Permission perm = new Permission(PermissionCode.DASHBOARD_VIEW, "Dashboard");
        RoleTemplatePermission rtp = new RoleTemplatePermission(tpl, perm);

        when(templates.findAll()).thenReturn(List.of(tpl));
        when(assignments.findByRoleTemplateId(11L)).thenReturn(List.of(rtp));
        when(mapper.toResponse(eq(tpl), any()))
                .thenAnswer(
                        inv ->
                                new RoleTemplateResponse(
                                        tpl.getRole(), tpl.getName(), inv.getArgument(1)));

        List<RoleTemplateResponse> listed = sixArg.list();
        assertEquals(1, listed.size());
        assertTrue(listed.get(0).permissions().contains(PermissionCode.DASHBOARD_VIEW));
        assertEquals(1, fiveArg.list().size());

        // setPermission: grant new (template and permission created via orElseGet, with recovery)
        when(recovery.begin()).thenReturn(42L);
        when(templates.findByRole(UserRole.ROLE_OPERATOR)).thenReturn(Optional.empty());
        when(templates.save(any()))
                .thenAnswer(
                        inv -> {
                            RoleTemplate saved = inv.getArgument(0);
                            saved.setId(22L);
                            return saved;
                        });
        when(permissions.findByCode(PermissionCode.DASHBOARD_VIEW)).thenReturn(Optional.empty());
        when(permissions.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(assignments.findByRoleTemplateIdAndPermissionCode(22L, PermissionCode.DASHBOARD_VIEW))
                .thenReturn(Optional.empty());

        fiveArg.setPermission(UserRole.ROLE_OPERATOR, PermissionCode.DASHBOARD_VIEW, true, "admin");
        verify(assignments).save(any(RoleTemplatePermission.class));
        verify(recovery).finish(42L);
        verify(audit)
                .record(
                        null,
                        "admin",
                        AuditAction.GRANT,
                        "ROLE_TEMPLATE",
                        "ROLE_OPERATOR",
                        PermissionCode.DASHBOARD_VIEW.name());

        // setPermission: revoke existing (without recovery via 4-arg ctor)
        when(templates.findByRole(UserRole.ROLE_PILOT)).thenReturn(Optional.of(tpl));
        when(permissions.findByCode(PermissionCode.DASHBOARD_VIEW)).thenReturn(Optional.of(perm));
        when(assignments.findByRoleTemplateIdAndPermissionCode(11L, PermissionCode.DASHBOARD_VIEW))
                .thenReturn(Optional.of(rtp));

        fourArg.setPermission(UserRole.ROLE_PILOT, PermissionCode.DASHBOARD_VIEW, false, "admin");
        verify(assignments).delete(rtp);
        verify(audit)
                .record(
                        null,
                        "admin",
                        AuditAction.REVOKE,
                        "ROLE_TEMPLATE",
                        "ROLE_PILOT",
                        PermissionCode.DASHBOARD_VIEW.name());
    }
}
