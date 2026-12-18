package com.uav.platform.service.impl;

import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.record.NotificationDomainEvent;
import com.uav.platform.dto.request.CreateNotificationRequest;
import com.uav.platform.entity.AppUser;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.UserRole;
import com.uav.platform.enums.UserStatus;
import com.uav.platform.service.NotificationService;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Central Spring Event Bus publisher & AFTER_COMMIT listener for inter-service notifications.
 *
 * <p>All cross-service notifications published here execute strictly after the caller's database
 * transaction commits and inside an isolated REQUIRES_NEW transaction per recipient, preventing
 * {@code UnexpectedRollbackException} from ever poisoning business workflows and preventing ghost
 * WebSocket/Push/Email alerts on rolled-back transactions.
 */
@Component
@Slf4j
public class NotificationEventOperations {

    private final ApplicationEventPublisher eventPublisher;
    private final IUserDao userDao;
    private final ObjectProvider<NotificationService> notificationServiceProvider;
    private final NotificationService directNotificationService;
    private final TransactionTemplate requiresNewTx;

    @Autowired
    public NotificationEventOperations(
            ApplicationEventPublisher eventPublisher,
            IUserDao userDao,
            ObjectProvider<NotificationService> notificationServiceProvider,
            @Autowired(required = false) PlatformTransactionManager transactionManager) {
        this.eventPublisher = eventPublisher;
        this.userDao = userDao;
        this.notificationServiceProvider = notificationServiceProvider;
        this.directNotificationService = null;
        this.requiresNewTx = buildRequiresNewTemplate(transactionManager);
    }

    /** Convenience constructor for unit tests outside a Spring container. */
    public NotificationEventOperations(
            ApplicationEventPublisher eventPublisher,
            IUserDao userDao,
            NotificationService notificationService,
            PlatformTransactionManager transactionManager) {
        this.eventPublisher = eventPublisher;
        this.userDao = userDao;
        this.notificationServiceProvider = null;
        this.directNotificationService = notificationService;
        this.requiresNewTx = buildRequiresNewTemplate(transactionManager);
    }

    private static TransactionTemplate buildRequiresNewTemplate(
            PlatformTransactionManager transactionManager) {
        if (transactionManager == null) {
            return null;
        }
        TransactionTemplate template = new TransactionTemplate(transactionManager);
        template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        return template;
    }

    public void publish(NotificationDomainEvent event) {
        if (event == null) {
            return;
        }
        if (event.targetUserIds().isEmpty() && event.targetRoles().isEmpty()) {
            return;
        }
        if (eventPublisher != null) {
            eventPublisher.publishEvent(event);
        } else {
            onNotificationEvent(event);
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
        publish(
                NotificationDomainEvent.toUser(
                        userId, title, content, type, referenceType, referenceId));
    }

    public void notifyUsers(
            Collection<Long> userIds,
            String excludeUsername,
            String title,
            String content,
            NotificationType type,
            String referenceType,
            Long referenceId) {
        publish(
                NotificationDomainEvent.toUsers(
                        userIds,
                        excludeUsername,
                        title,
                        content,
                        type,
                        referenceType,
                        referenceId));
    }

    public void notifyRoles(
            Collection<UserRole> roles,
            String excludeUsername,
            String title,
            String content,
            NotificationType type,
            String referenceType,
            Long referenceId) {
        publish(
                NotificationDomainEvent.toRoles(
                        roles, excludeUsername, title, content, type, referenceType, referenceId));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onNotificationEvent(NotificationDomainEvent event) {
        if (event == null) {
            return;
        }
        NotificationService service = resolveNotificationService();
        if (service == null) {
            return;
        }
        Set<Long> recipients = resolveRecipients(event);
        if (recipients.isEmpty()) {
            return;
        }
        for (Long recipientId : recipients) {
            deliverIsolated(
                    service,
                    new CreateNotificationRequest(
                            recipientId,
                            event.title(),
                            event.content(),
                            event.type(),
                            event.referenceType(),
                            event.referenceId()));
        }
    }

    private void deliverIsolated(NotificationService service, CreateNotificationRequest request) {
        try {
            if (requiresNewTx != null) {
                requiresNewTx.executeWithoutResult(status -> service.sendNotification(request));
            } else {
                service.sendNotification(request);
            }
        } catch (RuntimeException ex) {
            log.warn(
                    "Isolated notification delivery skipped for userId={} ref={}/{}: {}",
                    request.userId(),
                    request.referenceType(),
                    request.referenceId(),
                    ex.getMessage());
        }
    }

    private Set<Long> resolveRecipients(NotificationDomainEvent event) {
        Set<Long> resolved = new LinkedHashSet<>();
        String excluded =
                event.excludeUsername() == null || event.excludeUsername().isBlank()
                        ? null
                        : event.excludeUsername().trim();

        Long excludedUserId = null;
        if (excluded != null && userDao != null && !event.targetUserIds().isEmpty()) {
            try {
                excludedUserId =
                        runInReadTx(
                                () ->
                                        userDao.findByUsername(excluded)
                                                .map(AppUser::getId)
                                                .orElse(null));
            } catch (RuntimeException ex) {
                log.debug("Could not resolve excluded actor {}: {}", excluded, ex.getMessage());
            }
        }

        for (Long id : event.targetUserIds()) {
            if (id != null && !id.equals(excludedUserId)) {
                resolved.add(id);
            }
        }

        if (!event.targetRoles().isEmpty() && userDao != null) {
            try {
                List<AppUser> roleUsers =
                        runInReadTx(
                                () -> {
                                    Set<AppUser> matches = new LinkedHashSet<>();
                                    for (UserRole role : event.targetRoles()) {
                                        List<AppUser> found = userDao.findByRole(role);
                                        if (found != null) {
                                            matches.addAll(found);
                                        }
                                    }
                                    return List.copyOf(matches);
                                });
                if (roleUsers != null) {
                    for (AppUser candidate : roleUsers) {
                        if (!isEligibleRecipient(candidate, excluded)) {
                            continue;
                        }
                        resolved.add(candidate.getId());
                    }
                }
            } catch (RuntimeException ex) {
                log.warn(
                        "Failed to resolve role recipients {} for ref={}: {}",
                        event.targetRoles(),
                        event.referenceType(),
                        ex.getMessage());
            }
        }
        return resolved;
    }

    private <T> T runInReadTx(java.util.function.Supplier<T> action) {
        if (requiresNewTx != null) {
            return requiresNewTx.execute(status -> action.get());
        }
        return action.get();
    }

    private static boolean isEligibleRecipient(AppUser candidate, String excludedUsername) {
        if (candidate == null || candidate.getId() == null) {
            return false;
        }
        if (candidate.getStatus() != null && candidate.getStatus() != UserStatus.ACTIVE) {
            return false;
        }
        if (candidate.isManualLocked()) {
            return false;
        }
        if (excludedUsername != null
                && candidate.getUsername() != null
                && excludedUsername.equalsIgnoreCase(candidate.getUsername().trim())) {
            return false;
        }
        return true;
    }

    private NotificationService resolveNotificationService() {
        if (directNotificationService != null) {
            return directNotificationService;
        }
        return notificationServiceProvider == null
                ? null
                : notificationServiceProvider.getIfAvailable();
    }
}
