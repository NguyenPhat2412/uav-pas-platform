package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.CreateNotificationRequest;
import com.uav.platform.entity.AppUser;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.UserRole;
import com.uav.platform.enums.UserStatus;
import com.uav.platform.service.NotificationService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

class NotificationBroadcastOperationsTest {

    private IUserDao userDao;
    private NotificationService notificationService;
    private NotificationBroadcastOperations ops;

    @BeforeEach
    void setUp() {
        userDao = mock(IUserDao.class);
        notificationService = mock(NotificationService.class);
        ops = new NotificationBroadcastOperations(userDao, notificationService);
    }

    private static AppUser user(Long id, String username, UserStatus status, boolean locked) {
        AppUser u = new AppUser();
        u.setId(id);
        u.setUsername(username);
        u.setStatus(status);
        u.setManualLocked(locked);
        return u;
    }

    @Test
    void notifyActorHandlesBlankMissingNullIdSuccessAndExceptions() {
        ops.notifyActor(null, "t", "c", NotificationType.SYSTEM, "REF", 1L);
        ops.notifyActor("   ", "t", "c", NotificationType.SYSTEM, "REF", 1L);
        verifyNoInteractions(userDao, notificationService);

        when(userDao.findByUsername("missing")).thenReturn(Optional.empty());
        ops.notifyActor(" missing ", "t", "c", NotificationType.SYSTEM, "REF", 1L);
        verifyNoInteractions(notificationService);

        AppUser noId = user(null, "noid", UserStatus.ACTIVE, false);
        when(userDao.findByUsername("noid")).thenReturn(Optional.of(noId));
        ops.notifyActor("noid", "t", "c", NotificationType.SYSTEM, "REF", 1L);
        verifyNoInteractions(notificationService);

        AppUser ok = user(10L, "alice", UserStatus.ACTIVE, false);
        when(userDao.findByUsername("alice")).thenReturn(Optional.of(ok));
        ops.notifyActor(" alice ", "Title", "Body", NotificationType.PAYMENT, "INV", 5L);
        ArgumentCaptor<CreateNotificationRequest> cap =
                ArgumentCaptor.forClass(CreateNotificationRequest.class);
        verify(notificationService).sendNotification(cap.capture());
        assertEquals(10L, cap.getValue().userId());
        assertEquals("Title", cap.getValue().title());

        when(userDao.findByUsername("boom")).thenThrow(new IllegalStateException("db down"));
        assertDoesNotThrow(
                () -> ops.notifyActor("boom", "t", "c", NotificationType.SYSTEM, "REF", 1L));
    }

    @Test
    void notifyUserHandlesNullEventDelegationDirectNullServiceAndSendError() {
        ops.notifyUser(null, "t", "c", NotificationType.SYSTEM, "REF", 1L);
        verifyNoInteractions(notificationService);

        // Direct fallback error is swallowed safely
        doThrow(new RuntimeException("mail err")).when(notificationService).sendNotification(any());
        assertDoesNotThrow(() -> ops.notifyUser(2L, "t", "c", NotificationType.SYSTEM, "REF", 1L));

        // Direct fallback with null notificationService
        NotificationBroadcastOperations noNotif =
                new NotificationBroadcastOperations(userDao, null);
        assertDoesNotThrow(
                () -> noNotif.notifyUser(2L, "t", "c", NotificationType.SYSTEM, "REF", 1L));

        // Event operations delegation
        NotificationEventOperations eventOps = mock(NotificationEventOperations.class);
        ops.setEventOperations(eventOps);
        ops.notifyUser(7L, "t", "c", NotificationType.PAYMENT, "INV", 9L);
        verify(eventOps).notifyUser(7L, "t", "c", NotificationType.PAYMENT, "INV", 9L);
    }

    @Test
    void notifyUsersHandlesEmptyEventDelegationDeduplicationAndExclusion() {
        ops.notifyUsers(null, "alice", "t", "c", NotificationType.SYSTEM, "REF", 1L);
        ops.notifyUsers(List.of(), "alice", "t", "c", NotificationType.SYSTEM, "REF", 1L);
        verifyNoInteractions(notificationService);

        AppUser excluded = user(2L, "alice", UserStatus.ACTIVE, false);
        when(userDao.findByUsername("alice")).thenReturn(Optional.of(excluded));
        List<Long> ids = Arrays.asList(1L, 2L, 1L, null, 3L);
        ops.notifyUsers(ids, " alice ", "T", "C", NotificationType.SYSTEM, "R", 4L);

        ArgumentCaptor<CreateNotificationRequest> cap =
                ArgumentCaptor.forClass(CreateNotificationRequest.class);
        verify(notificationService, times(2)).sendNotification(cap.capture());
        assertEquals(
                List.of(1L, 3L),
                cap.getAllValues().stream().map(CreateNotificationRequest::userId).toList());

        // Blank excludeUsername and null userDao branches
        NotificationBroadcastOperations noDao =
                new NotificationBroadcastOperations(null, notificationService);
        reset(notificationService);
        noDao.notifyUsers(List.of(5L), "alice", "T", "C", NotificationType.SYSTEM, "R", 4L);
        verify(notificationService, times(1)).sendNotification(any());

        reset(notificationService);
        ops.notifyUsers(List.of(6L), "   ", "T", "C", NotificationType.SYSTEM, "R", 4L);
        verify(notificationService, times(1)).sendNotification(any());

        // Delegated to eventOperations when set
        NotificationEventOperations eventOps = mock(NotificationEventOperations.class);
        ops.setEventOperations(eventOps);
        ops.notifyUsers(List.of(1L, 2L), "alice", "T", "C", NotificationType.SYSTEM, "R", 4L);
        verify(eventOps)
                .notifyUsers(List.of(1L, 2L), "alice", "T", "C", NotificationType.SYSTEM, "R", 4L);
    }

    @Test
    void notifyRolesAdminsAndOperationsStaffFilterAndDeduplicate() {
        ops.notifyRoles(null, null, "t", "c", NotificationType.SYSTEM, "R", 1L);
        ops.notifyRoles(List.of(), null, "t", "c", NotificationType.SYSTEM, "R", 1L);
        verifyNoInteractions(notificationService);

        NotificationBroadcastOperations noDao =
                new NotificationBroadcastOperations(null, notificationService);
        noDao.notifyRoles(
                List.of(UserRole.ROLE_ADMIN), null, "t", "c", NotificationType.SYSTEM, "R", 1L);
        verifyNoInteractions(notificationService);

        AppUser activeAdmin = user(1L, "admin1", UserStatus.ACTIVE, false);
        AppUser nullStatusAdmin = user(2L, "admin2", null, false);
        AppUser lockedAdmin = user(3L, "locked", UserStatus.ACTIVE, true);
        AppUser suspendedAdmin = user(4L, "susp", UserStatus.SUSPENDED, false);
        AppUser noIdAdmin = user(null, "noid", UserStatus.ACTIVE, false);
        AppUser excludedActor = user(5L, "ActorUser", UserStatus.ACTIVE, false);
        AppUser nullUsername = user(6L, null, UserStatus.ACTIVE, false);

        List<AppUser> admins = new ArrayList<>();
        admins.add(null);
        admins.add(activeAdmin);
        admins.add(nullStatusAdmin);
        admins.add(lockedAdmin);
        admins.add(suspendedAdmin);
        admins.add(noIdAdmin);
        admins.add(excludedActor);
        admins.add(nullUsername);

        when(userDao.findByRole(UserRole.ROLE_ADMIN)).thenReturn(admins);
        when(userDao.findByRole(UserRole.ROLE_OPERATOR)).thenReturn(null);
        when(userDao.findByRole(UserRole.ROLE_COMMANDER)).thenReturn(List.of(activeAdmin));

        List<UserRole> rolesWithNull =
                Arrays.asList(
                        null, UserRole.ROLE_ADMIN, UserRole.ROLE_OPERATOR, UserRole.ROLE_COMMANDER);
        ops.notifyRoles(
                rolesWithNull, " actoruser ", "Title", "Body", NotificationType.SYSTEM, "R", 9L);

        ArgumentCaptor<CreateNotificationRequest> cap =
                ArgumentCaptor.forClass(CreateNotificationRequest.class);
        verify(notificationService, times(3)).sendNotification(cap.capture());
        assertEquals(
                List.of(1L, 2L, 6L),
                cap.getAllValues().stream().map(CreateNotificationRequest::userId).toList());

        // notifyAdmins & notifyOperationsStaff with blank excludeActorUsername
        reset(notificationService);
        ops.notifyAdmins("  ", "A", "B", NotificationType.SYSTEM, "R", 2L);
        verify(notificationService, times(4)).sendNotification(any());

        reset(notificationService);
        ops.notifyOperationsStaff(null, "A", "B", NotificationType.SYSTEM, "R", 2L);
        verify(notificationService, times(4)).sendNotification(any());

        // Delegated to eventOperations when set
        NotificationEventOperations eventOps = mock(NotificationEventOperations.class);
        ops.setEventOperations(eventOps);
        ops.notifyAdmins("actor", "A", "B", NotificationType.SYSTEM, "R", 2L);
        verify(eventOps)
                .notifyRoles(
                        List.of(UserRole.ROLE_ADMIN),
                        "actor",
                        "A",
                        "B",
                        NotificationType.SYSTEM,
                        "R",
                        2L);
    }
}
