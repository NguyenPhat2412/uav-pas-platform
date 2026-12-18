package com.uav.platform.service.impl;

import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.CreateNotificationRequest;
import com.uav.platform.entity.AppUser;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.UserRole;
import com.uav.platform.enums.UserStatus;
import com.uav.platform.service.NotificationService;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * High-level cross-service notification helper. Routes notifications through {@link
 * NotificationEventOperations} (AFTER_COMMIT + REQUIRES_NEW) when running in Spring, with a safe
 * direct fallback for lightweight unit tests.
 */
@Component
@Slf4j
public class NotificationBroadcastOperations {

    private static final List<UserRole> ADMIN_ROLES = List.of(UserRole.ROLE_ADMIN);
    private static final List<UserRole> OPERATIONS_STAFF_ROLES =
            List.of(UserRole.ROLE_OPERATOR, UserRole.ROLE_COMMANDER, UserRole.ROLE_ADMIN);

    private final IUserDao userDao;
    private final NotificationService notificationService;

    @Autowired(required = false)
    private NotificationEventOperations eventOperations;

    @Autowired
    public NotificationBroadcastOperations(
            IUserDao userDao, NotificationService notificationService) {
        this.userDao = userDao;
        this.notificationService = notificationService;
    }

    public void setEventOperations(NotificationEventOperations eventOperations) {
        this.eventOperations = eventOperations;
    }

    public void notifyActor(
            String actorUsername,
            String title,
            String content,
            NotificationType type,
            String referenceType,
            Long referenceId) {
        if (actorUsername == null || actorUsername.isBlank()) {
            return;
        }
        try {
            AppUser actor = userDao.findByUsername(actorUsername.trim()).orElse(null);
            if (actor == null || actor.getId() == null) {
                return;
            }
            notifyUser(actor.getId(), title, content, type, referenceType, referenceId);
        } catch (RuntimeException ex) {
            log.warn(
                    "Best-effort module notification skipped for actor={} ref={}: {}",
                    actorUsername,
                    referenceType,
                    ex.getMessage());
        }
    }

    public void notifyUser(
            Long userId,
            String title,
            String content,
            NotificationType type,
            String referenceType,
            Long referenceId) {
        if (userId == null) {
            return;
        }
        if (eventOperations != null) {
            eventOperations.notifyUser(userId, title, content, type, referenceType, referenceId);
            return;
        }
        sendDirectSafely(userId, title, content, type, referenceType, referenceId);
    }

    public void notifyUsers(
            Collection<Long> userIds,
            String excludeUsername,
            String title,
            String content,
            NotificationType type,
            String referenceType,
            Long referenceId) {
        if (userIds == null || userIds.isEmpty()) {
            return;
        }
        if (eventOperations != null) {
            eventOperations.notifyUsers(
                    userIds, excludeUsername, title, content, type, referenceType, referenceId);
            return;
        }
        Long excludedId = resolveExcludedUserId(excludeUsername);
        Set<Long> uniqueIds = new LinkedHashSet<>(userIds);
        for (Long id : uniqueIds) {
            if (id != null && !id.equals(excludedId)) {
                sendDirectSafely(id, title, content, type, referenceType, referenceId);
            }
        }
    }

    public void notifyRoles(
            Collection<UserRole> roles,
            String excludeActorUsername,
            String title,
            String content,
            NotificationType type,
            String referenceType,
            Long referenceId) {
        if (roles == null || roles.isEmpty()) {
            return;
        }
        if (eventOperations != null) {
            eventOperations.notifyRoles(
                    roles, excludeActorUsername, title, content, type, referenceType, referenceId);
            return;
        }
        if (userDao == null) {
            return;
        }
        String excluded =
                excludeActorUsername == null || excludeActorUsername.isBlank()
                        ? null
                        : excludeActorUsername.trim();
        Set<Long> seen = new LinkedHashSet<>();
        for (UserRole role : roles) {
            if (role == null) continue;
            List<AppUser> matches = userDao.findByRole(role);
            if (matches == null) continue;
            for (AppUser candidate : matches) {
                if (candidate == null
                        || candidate.getId() == null
                        || candidate.isManualLocked()
                        || (candidate.getStatus() != null
                                && candidate.getStatus() != UserStatus.ACTIVE)) {
                    continue;
                }
                if (excluded != null
                        && candidate.getUsername() != null
                        && excluded.equalsIgnoreCase(candidate.getUsername().trim())) {
                    continue;
                }
                if (seen.add(candidate.getId())) {
                    sendDirectSafely(
                            candidate.getId(), title, content, type, referenceType, referenceId);
                }
            }
        }
    }

    public void notifyAdmins(
            String excludeActorUsername,
            String title,
            String content,
            NotificationType type,
            String referenceType,
            Long referenceId) {
        notifyRoles(
                ADMIN_ROLES,
                excludeActorUsername,
                title,
                content,
                type,
                referenceType,
                referenceId);
    }

    public void notifyOperationsStaff(
            String excludeActorUsername,
            String title,
            String content,
            NotificationType type,
            String referenceType,
            Long referenceId) {
        notifyRoles(
                OPERATIONS_STAFF_ROLES,
                excludeActorUsername,
                title,
                content,
                type,
                referenceType,
                referenceId);
    }

    private Long resolveExcludedUserId(String excludeUsername) {
        if (excludeUsername == null || excludeUsername.isBlank() || userDao == null) {
            return null;
        }
        return userDao.findByUsername(excludeUsername.trim()).map(AppUser::getId).orElse(null);
    }

    private void sendDirectSafely(
            Long userId,
            String title,
            String content,
            NotificationType type,
            String referenceType,
            Long referenceId) {
        if (notificationService == null) {
            return;
        }
        try {
            notificationService.sendNotification(
                    new CreateNotificationRequest(
                            userId, title, content, type, referenceType, referenceId));
        } catch (RuntimeException ex) {
            log.warn(
                    "Best-effort module notification skipped for userId={} ref={}: {}",
                    userId,
                    referenceType,
                    ex.getMessage());
        }
    }
}
