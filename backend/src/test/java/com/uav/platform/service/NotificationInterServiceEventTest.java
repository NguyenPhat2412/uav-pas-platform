package com.uav.platform.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.INotificationDao;
import com.uav.platform.dao.INotificationModulePolicyDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.IUserNotificationPreferenceDao;
import com.uav.platform.dto.record.NotificationDomainEvent;
import com.uav.platform.dto.record.RealtimeSessionPrincipal;
import com.uav.platform.dto.request.CreateNotificationRequest;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Notification;
import com.uav.platform.entity.NotificationModulePolicy;
import com.uav.platform.enums.NotificationModuleCode;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.UserRole;
import com.uav.platform.enums.UserStatus;
import com.uav.platform.mapper.NotificationMapper;
import com.uav.platform.service.impl.NotificationBroadcastOperations;
import com.uav.platform.service.impl.NotificationDeliveryOperations;
import com.uav.platform.service.impl.NotificationEventOperations;
import com.uav.platform.service.impl.NotificationPolicyOperations;
import com.uav.platform.service.impl.NotificationServiceImpl;
import com.uav.platform.transport.RealtimeEventBroadcaster;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;
import org.mockito.ArgumentCaptor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.util.List;
import java.util.Optional;
import java.util.Set;

class NotificationInterServiceEventTest {

    private INotificationDao notificationDao;
    private INotificationModulePolicyDao policyDao;
    private IUserNotificationPreferenceDao preferenceDao;
    private IUserDao userDao;
    private NotificationDeliveryOperations deliveryOps;
    private RealtimeEventBroadcaster realtime;
    private NotificationServiceImpl notificationService;

    @BeforeEach
    void setUp() {
        notificationDao = mock(INotificationDao.class);
        policyDao = mock(INotificationModulePolicyDao.class);
        preferenceDao = mock(IUserNotificationPreferenceDao.class);
        userDao = mock(IUserDao.class);
        deliveryOps = mock(NotificationDeliveryOperations.class);
        realtime = mock(RealtimeEventBroadcaster.class);

        NotificationPolicyOperations policyOps =
                new NotificationPolicyOperations(policyDao, preferenceDao);
        NotificationMapper mapper = Mappers.getMapper(NotificationMapper.class);
        notificationService = new NotificationServiceImpl(notificationDao, userDao, mapper);
        notificationService.setDeliveryOperations(deliveryOps);
        notificationService.setPolicyOperations(policyOps);
        notificationService.setRealtime(realtime);
    }

    @Test
    void sarTargetFoundAlwaysResolvesToMandatorySarModuleEvenWithMissionReference() {
        assertEquals(
                NotificationModuleCode.SAR,
                NotificationPolicyOperations.resolveModuleCode(
                        NotificationType.SAR_TARGET_FOUND, "MISSION"));
    }

    @Test
    void cooldownIsScopedPerReferenceSoDifferentMissionIsNotSuppressed() {
        AppUser pilot = activeUser(42L, "pilot01", UserRole.ROLE_PILOT);
        when(userDao.findById(42L)).thenReturn(Optional.of(pilot));
        when(notificationDao.save(any(Notification.class)))
                .thenAnswer(
                        inv -> {
                            Notification n = inv.getArgument(0);
                            n.setId(500L);
                            return n;
                        });
        when(notificationDao.countByUserIdAndIsReadFalse(42L)).thenReturn(2L);

        NotificationModulePolicy missionPolicy =
                NotificationPolicyOperations.fallbackPolicy(NotificationModuleCode.MISSION);
        missionPolicy.setCooldownSeconds(120);
        when(policyDao.findByModuleCode(NotificationModuleCode.MISSION))
                .thenReturn(Optional.of(missionPolicy));

        when(notificationDao
                        .existsByUserIdAndModuleCodeAndReferenceTypeAndReferenceIdAndCreatedAtAfter(
                                eq(42L),
                                eq(NotificationModuleCode.MISSION),
                                eq("MISSION"),
                                eq(101L),
                                any()))
                .thenReturn(true);
        when(notificationDao
                        .existsByUserIdAndModuleCodeAndReferenceTypeAndReferenceIdAndCreatedAtAfter(
                                eq(42L),
                                eq(NotificationModuleCode.MISSION),
                                eq("MISSION"),
                                eq(205L),
                                any()))
                .thenReturn(false);

        notificationService.sendNotification(
                new CreateNotificationRequest(
                        42L,
                        "Mission #101",
                        "Duplicate update",
                        NotificationType.MISSION_STATUS_CHANGED,
                        "MISSION",
                        101L));
        verify(deliveryOps, never()).dispatchAfterCommit(any());
        verify(realtime)
                .publishNotificationCreated(eq(42L), any(), eq(2L), eq(false), eq(false));

        notificationService.sendNotification(
                new CreateNotificationRequest(
                        42L,
                        "Mission #205",
                        "Different mission",
                        NotificationType.MISSION_STATUS_CHANGED,
                        "MISSION",
                        205L));
        verify(deliveryOps, times(1)).dispatchAfterCommit(any());
        verify(realtime)
                .publishNotificationCreated(eq(42L), any(), eq(2L), eq(true), eq(true));
    }

    @Test
    void markAsReadAndMarkAllAsReadBroadcastUnreadSync() {
        AppUser pilot = activeUser(42L, "pilot01", UserRole.ROLE_PILOT);
        when(userDao.findByUsername("pilot01")).thenReturn(Optional.of(pilot));

        Notification n = new Notification();
        n.setId(77L);
        n.setUser(pilot);
        n.setIsRead(false);
        when(notificationDao.findById(77L)).thenReturn(Optional.of(n));
        when(notificationDao.save(any(Notification.class))).thenAnswer(inv -> inv.getArgument(0));
        when(notificationDao.countByUserIdAndIsReadFalse(42L)).thenReturn(4L);

        var auth = new UsernamePasswordAuthenticationToken("pilot01", "x");
        notificationService.markAsRead(77L, auth);
        verify(realtime).publishNotificationUnreadSync(42L, 4L);

        notificationService.markAllAsRead(auth);
        verify(realtime).publishNotificationUnreadSync(42L, 0L);
    }

    @Test
    void eventListenerIsolatesEachRecipientInRequiresNewAndExcludesActorAndLockedUsers() {
        AppUser adminActor = activeUser(1L, "admin_actor", UserRole.ROLE_ADMIN);
        AppUser adminPeer = activeUser(2L, "admin_peer", UserRole.ROLE_ADMIN);
        AppUser lockedAdmin = activeUser(3L, "admin_locked", UserRole.ROLE_ADMIN);
        lockedAdmin.setManualLocked(true);
        AppUser inactiveOp = activeUser(4L, "op_inactive", UserRole.ROLE_OPERATOR);
        inactiveOp.setStatus(UserStatus.INACTIVE);
        AppUser activeOp = activeUser(5L, "op_active", UserRole.ROLE_OPERATOR);

        when(userDao.findByRole(UserRole.ROLE_ADMIN))
                .thenReturn(List.of(adminActor, adminPeer, lockedAdmin));
        when(userDao.findByRole(UserRole.ROLE_OPERATOR))
                .thenReturn(List.of(inactiveOp, activeOp));

        NotificationService mockSvc = mock(NotificationService.class);
        // Simulate recipient #2 throwing RuntimeException; recipient #5 must still receive delivery
        doThrow(new RuntimeException("simulated failure"))
                .when(mockSvc)
                .sendNotification(argThat(req -> req != null && Long.valueOf(2L).equals(req.userId())));

        PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);
        when(txManager.getTransaction(any(TransactionDefinition.class)))
                .thenReturn(new SimpleTransactionStatus());

        NotificationEventOperations eventOps =
                new NotificationEventOperations(null, userDao, mockSvc, txManager);

        eventOps.onNotificationEvent(
                NotificationDomainEvent.toRoles(
                        Set.of(UserRole.ROLE_ADMIN, UserRole.ROLE_OPERATOR),
                        "admin_actor",
                        "NFZ updated",
                        "Zone A active",
                        NotificationType.SYSTEM,
                        "AIRSPACE",
                        99L));

        ArgumentCaptor<CreateNotificationRequest> captor =
                ArgumentCaptor.forClass(CreateNotificationRequest.class);
        verify(mockSvc, times(2)).sendNotification(captor.capture());
        List<Long> deliveredIds =
                captor.getAllValues().stream().map(CreateNotificationRequest::userId).toList();
        assertTrue(deliveredIds.containsAll(List.of(2L, 5L)));
        assertFalse(deliveredIds.contains(1L));
        assertFalse(deliveredIds.contains(3L));
        assertFalse(deliveredIds.contains(4L));

        // Verify REQUIRES_NEW was requested for isolated execution
        ArgumentCaptor<TransactionDefinition> defCaptor =
                ArgumentCaptor.forClass(TransactionDefinition.class);
        verify(txManager, atLeast(2)).getTransaction(defCaptor.capture());
        assertTrue(
                defCaptor.getAllValues().stream()
                        .allMatch(
                                d ->
                                        d.getPropagationBehavior()
                                                == TransactionDefinition.PROPAGATION_REQUIRES_NEW));
    }

    @Test
    void broadcastOperationsNotifyAdminsPublishesViaEventBusWhenAvailable() {
        NotificationEventOperations mockEventOps = mock(NotificationEventOperations.class);
        NotificationBroadcastOperations broadcast =
                new NotificationBroadcastOperations(userDao, notificationService);
        broadcast.setEventOperations(mockEventOps);

        broadcast.notifyAdmins(
                "provider_01",
                "Yêu cầu rút tiền",
                "Đơn #10",
                NotificationType.PAYMENT,
                "PAYOUT",
                10L);

        verify(mockEventOps)
                .notifyRoles(
                        eq(List.of(UserRole.ROLE_ADMIN)),
                        eq("provider_01"),
                        eq("Yêu cầu rút tiền"),
                        eq("Đơn #10"),
                        eq(NotificationType.PAYMENT),
                        eq("PAYOUT"),
                        eq(10L));
    }

    @Test
    void realtimeBroadcasterSendsUnreadSyncOnlyToTargetUserSockets() throws Exception {
        RealtimeEventBroadcaster broadcaster = new RealtimeEventBroadcaster();
        WebSocketSession userTab1 = openSocket("tab-1");
        WebSocketSession userTab2 = openSocket("tab-2");
        WebSocketSession otherUser = openSocket("other-1");

        broadcaster.register(
                userTab1, new RealtimeSessionPrincipal(42L, "pilot01", false, false, false, null));
        broadcaster.register(
                userTab2, new RealtimeSessionPrincipal(42L, "pilot01", false, false, false, null));
        broadcaster.register(
                otherUser, new RealtimeSessionPrincipal(99L, "other", false, false, false, null));

        broadcaster.publishNotificationUnreadSync(42L, 3L);

        ArgumentCaptor<TextMessage> frameCaptor = ArgumentCaptor.forClass(TextMessage.class);
        verify(userTab1, times(1)).sendMessage(frameCaptor.capture());
        verify(userTab2, times(1)).sendMessage(any(TextMessage.class));
        verify(otherUser, never()).sendMessage(any(TextMessage.class));

        String json = frameCaptor.getValue().getPayload();
        assertTrue(json.contains("\"type\":\"NOTIFICATION_UNREAD_SYNC\""));
        assertTrue(json.contains("\"unreadCount\":3"));
    }

    private static AppUser activeUser(Long id, String username, UserRole role) {
        AppUser u = new AppUser();
        u.setId(id);
        u.setUsername(username);
        u.setEmail(username + "@uav.all1.vn");
        u.setFullName(username);
        u.setRole(role);
        u.setStatus(UserStatus.ACTIVE);
        return u;
    }

    private static WebSocketSession openSocket(String id) {
        WebSocketSession ws = mock(WebSocketSession.class);
        when(ws.getId()).thenReturn(id);
        when(ws.isOpen()).thenReturn(true);
        return ws;
    }
}
