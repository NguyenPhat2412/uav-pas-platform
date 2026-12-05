package com.uav.platform.integration.realstack;

import static org.junit.jupiter.api.Assertions.*;

import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.IUserPermissionDao;
import com.uav.platform.entity.AppUser;
import com.uav.platform.enums.*;
import com.uav.platform.enums.PermissionCode;
import com.uav.platform.enums.UserStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.RoleTemplateService;
import com.uav.platform.service.UserService;
import com.uav.platform.support.TestTx;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.util.UUID;

@SpringBootTest
class AccessRecoveryTest {
    @DynamicPropertySource
    static void database(DynamicPropertyRegistry p) {
        p.add(
                "spring.datasource.url",
                () -> "jdbc:h2:mem:access_recovery;MODE=PostgreSQL;DB_CLOSE_DELAY=-1");
        p.add("spring.flyway.enabled", () -> false);
        p.add("spring.jpa.hibernate.ddl-auto", () -> "create-drop");
    }

    @Autowired IUserDao users;
    @Autowired PermissionService permissions;
    @Autowired IUserPermissionDao overrides;
    @Autowired UserService userService;
    @Autowired RoleTemplateService templates;
    AppUser manager;

    @BeforeEach
    void fixture() {
        TestTx.run(() -> overrides.deleteAll());
        TestTx.run(() -> users.deleteAll());
        String suffix = UUID.randomUUID().toString();
        manager =
                TestTx.call(
                        () ->
                                users.save(
                                        new AppUser(
                                                "manager",
                                                suffix + "@example.test",
                                                "hash",
                                                null,
                                                UserStatus.ACTIVE)));
        permissions.setUserPermission(manager.getId(), PermissionCode.USER_MANAGE, true, "setup");
        permissions.setUserPermission(
                manager.getId(), PermissionCode.USER_PERMISSION_MANAGE, true, "setup");
    }

    @Test
    void effectiveManagerCannotBeLockedEvenWithoutAdminRole() {
        assertThrows(SystemException.class, () -> userService.lockUser(manager.getId(), "manager"));
        assertFalse(users.findById(manager.getId()).orElseThrow().isManualLocked());
    }

    @Test
    void lastEffectiveManagerCannotLoseOverride() {
        assertThrows(
                SystemException.class,
                () ->
                        permissions.setUserPermission(
                                manager.getId(),
                                PermissionCode.USER_PERMISSION_MANAGE,
                                false,
                                "manager"));
        assertThrows(
                SystemException.class,
                () ->
                        permissions.removeUserPermission(
                                manager.getId(), PermissionCode.USER_PERMISSION_MANAGE, "manager"));
    }

    @Test
    void anotherEffectiveManagerAllowsRemoval() {
        var replacement =
                TestTx.call(
                        () ->
                                users.save(
                                        new AppUser(
                                                "replacement",
                                                "replacement@example.test",
                                                "hash",
                                                null,
                                                UserStatus.ACTIVE)));
        permissions.setUserPermission(
                replacement.getId(), PermissionCode.USER_PERMISSION_MANAGE, true, "setup");
        permissions.setUserPermission(
                replacement.getId(), PermissionCode.USER_MANAGE, true, "setup");
        userService.lockUser(manager.getId(), "manager");
        assertTrue(users.findById(manager.getId()).orElseThrow().isManualLocked());
    }
}
