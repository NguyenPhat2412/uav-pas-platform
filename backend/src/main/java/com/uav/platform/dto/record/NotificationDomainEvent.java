package com.uav.platform.dto.record;

import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.UserRole;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Decoupled domain event emitted by business services and dispatched strictly AFTER_COMMIT in an
 * isolated REQUIRES_NEW transaction so notification failures never poison caller transactions.
 */
public record NotificationDomainEvent(
        Set<Long> targetUserIds,
        Set<UserRole> targetRoles,
        String excludeUsername,
        String title,
        String content,
        NotificationType type,
        String referenceType,
        Long referenceId) {

    public NotificationDomainEvent {
        targetUserIds = targetUserIds == null ? Set.of() : Set.copyOf(targetUserIds);
        targetRoles = targetRoles == null ? Set.of() : Set.copyOf(targetRoles);
    }

    public static NotificationDomainEvent toUser(
            Long userId,
            String title,
            String content,
            NotificationType type,
            String referenceType,
            Long referenceId) {
        if (userId == null) {
            return new NotificationDomainEvent(
                    Set.of(), Set.of(), null, title, content, type, referenceType, referenceId);
        }
        return new NotificationDomainEvent(
                Set.of(userId), Set.of(), null, title, content, type, referenceType, referenceId);
    }

    public static NotificationDomainEvent toUsers(
            Collection<Long> userIds,
            String excludeUsername,
            String title,
            String content,
            NotificationType type,
            String referenceType,
            Long referenceId) {
        Set<Long> ids = new LinkedHashSet<>();
        if (userIds != null) {
            for (Long id : userIds) {
                if (id != null) ids.add(id);
            }
        }
        return new NotificationDomainEvent(
                ids, Set.of(), excludeUsername, title, content, type, referenceType, referenceId);
    }

    public static NotificationDomainEvent toRoles(
            Collection<UserRole> roles,
            String excludeUsername,
            String title,
            String content,
            NotificationType type,
            String referenceType,
            Long referenceId) {
        Set<UserRole> normalized = new LinkedHashSet<>();
        if (roles != null) {
            for (UserRole role : roles) {
                if (role != null) normalized.add(role);
            }
        }
        return new NotificationDomainEvent(
                Set.of(),
                normalized,
                excludeUsername,
                title,
                content,
                type,
                referenceType,
                referenceId);
    }
}
