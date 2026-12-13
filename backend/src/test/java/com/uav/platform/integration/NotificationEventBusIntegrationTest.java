package com.uav.platform.integration;

import static org.junit.jupiter.api.Assertions.*;

import com.uav.platform.dao.INotificationDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.AirspaceZoneUpsertRequest;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Notification;
import com.uav.platform.enums.AirspaceGeometryType;
import com.uav.platform.enums.AirspaceZoneType;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.UserRole;
import com.uav.platform.enums.UserStatus;
import com.uav.platform.service.AirspaceService;
import com.uav.platform.service.impl.NotificationEventOperations;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.UUID;

@SpringBootTest(
        properties =
                "spring.datasource.url=jdbc:h2:mem:uav_notif_bus;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE")
class NotificationEventBusIntegrationTest {

    @Autowired private IUserDao userDao;
    @Autowired private INotificationDao notificationDao;
    @Autowired private NotificationEventOperations notificationEvents;
    @Autowired private AirspaceService airspaceService;
    @Autowired private PlatformTransactionManager txManager;

    private AppUser createUser(UserRole role) {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        AppUser u = new AppUser();
        u.setUsername("nbus_" + role.name().toLowerCase() + "_" + suffix);
        u.setEmail(u.getUsername() + "@uav.all1.vn");
        u.setPasswordHash("$2a$10$dummyhashdummyhashdummyhashdummyhashdummyhashdummyha");
        u.setFullName("Test " + u.getUsername());
        u.setRole(role);
        u.setStatus(UserStatus.ACTIVE);
        return new TransactionTemplate(txManager).execute(s -> userDao.save(u));
    }

    @Test
    void rolledBackCallerTransactionNeverDeliversGhostNotifications() {
        AppUser recipient = createUser(UserRole.ROLE_PILOT);
        long before =
                new TransactionTemplate(txManager)
                        .execute(
                                s ->
                                        notificationDao.countByUserIdAndIsReadFalse(
                                                recipient.getId()));

        TransactionTemplate tx = new TransactionTemplate(txManager);
        assertThrows(
                IllegalStateException.class,
                () ->
                        tx.executeWithoutResult(
                                status -> {
                                    notificationEvents.notifyUser(
                                            recipient.getId(),
                                            "Ghost alert",
                                            "Must not be persisted after rollback",
                                            NotificationType.SYSTEM,
                                            "MISSION",
                                            9999L);
                                    throw new IllegalStateException("force rollback");
                                }));

        long after =
                new TransactionTemplate(txManager)
                        .execute(
                                s ->
                                        notificationDao.countByUserIdAndIsReadFalse(
                                                recipient.getId()));
        assertEquals(before, after, "Rolled-back business tx must not emit any notification");
    }

    @Test
    void invalidRecipientInsideAfterCommitDoesNotRollbackCallerOrBlockValidRecipients() {
        AppUser validUser = createUser(UserRole.ROLE_PILOT);
        long invalidUserId = 999_999_999L;

        TransactionTemplate tx = new TransactionTemplate(txManager);
        assertDoesNotThrow(
                () ->
                        tx.executeWithoutResult(
                                status ->
                                        notificationEvents.notifyUsers(
                                                List.of(invalidUserId, validUser.getId()),
                                                null,
                                                "Isolated broadcast",
                                                "Valid recipient still receives notification",
                                                NotificationType.SYSTEM,
                                                "MARKETPLACE",
                                                1234L)));

        List<Notification> received =
                new TransactionTemplate(txManager)
                        .execute(
                                s ->
                                        notificationDao
                                                .findByUserIdOrderByCreatedAtDesc(
                                                        validUser.getId(), PageRequest.of(0, 10))
                                                .getContent());
        assertNotNull(received);
        assertTrue(
                received.stream().anyMatch(n -> "Isolated broadcast".equals(n.getTitle())),
                "Valid recipient must still receive notification after an invalid recipient fails");
    }

    @Test
    void creatingActiveAirspaceZoneNotifiesOperationsStaffAndExcludesCreatingAdmin() {
        AppUser creatingAdmin = createUser(UserRole.ROLE_ADMIN);
        AppUser peerAdmin = createUser(UserRole.ROLE_ADMIN);
        AppUser operator = createUser(UserRole.ROLE_OPERATOR);

        var auth =
                new UsernamePasswordAuthenticationToken(
                        creatingAdmin.getUsername(),
                        "x",
                        List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));

        String code = "NFZ-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        airspaceService.createZone(
                new AirspaceZoneUpsertRequest(
                        code,
                        "Khu vực thử nghiệm " + code,
                        AirspaceZoneType.PROHIBITED,
                        AirspaceGeometryType.CIRCLE,
                        21.0285,
                        105.8542,
                        500,
                        null,
                        120,
                        "CAAV",
                        true,
                        "Test NFZ"),
                auth);

        List<Notification> actorInbox =
                new TransactionTemplate(txManager)
                        .execute(
                                s ->
                                        notificationDao
                                                .findByUserIdOrderByCreatedAtDesc(
                                                        creatingAdmin.getId(),
                                                        PageRequest.of(0, 10))
                                                .getContent());
        List<Notification> peerAdminInbox =
                new TransactionTemplate(txManager)
                        .execute(
                                s ->
                                        notificationDao
                                                .findByUserIdOrderByCreatedAtDesc(
                                                        peerAdmin.getId(), PageRequest.of(0, 10))
                                                .getContent());
        List<Notification> operatorInbox =
                new TransactionTemplate(txManager)
                        .execute(
                                s ->
                                        notificationDao
                                                .findByUserIdOrderByCreatedAtDesc(
                                                        operator.getId(), PageRequest.of(0, 10))
                                                .getContent());

        assertTrue(
                actorInbox.stream().noneMatch(n -> n.getTitle().contains(code)),
                "Creating admin must not be self-notified");
        assertTrue(
                peerAdminInbox.stream().anyMatch(n -> n.getTitle().contains(code)),
                "Peer admin must receive airspace zone alert");
        assertTrue(
                operatorInbox.stream().anyMatch(n -> n.getTitle().contains(code)),
                "Active operator must receive airspace zone alert");
    }
}
