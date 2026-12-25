package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IMcpApiKeyDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.CreateMcpKeyRequest;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.McpApiKey;
import com.uav.platform.enums.DeviceKeyStatus;
import com.uav.platform.enums.McpPortalScope;
import com.uav.platform.enums.UserRole;
import com.uav.platform.enums.UserStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.AuditLogService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

class McpKeyServiceTest {

    private IMcpApiKeyDao keyDao;
    private IUserDao userDao;
    private AuditLogService audit;
    private McpKeyServiceImpl service;

    @BeforeEach
    void setUp() {
        keyDao = mock(IMcpApiKeyDao.class);
        userDao = mock(IUserDao.class);
        audit = mock(AuditLogService.class);
        service = new McpKeyServiceImpl(keyDao, userDao, audit);
        when(keyDao.save(any()))
                .thenAnswer(
                        inv -> {
                            McpApiKey k = inv.getArgument(0);
                            if (k.getId() == null) k.setId(42L);
                            return k;
                        });
    }

    private static AppUser user(Long id, String username, UserRole role) {
        AppUser u = new AppUser();
        u.setId(id);
        u.setUsername(username);
        u.setRole(role);
        u.setStatus(UserStatus.ACTIVE);
        return u;
    }

    private static UsernamePasswordAuthenticationToken auth(AppUser u) {
        return new UsernamePasswordAuthenticationToken(
                u.getUsername(), null, List.of(new SimpleGrantedAuthority(u.getRole().name())));
    }

    @Test
    void createAndAuthenticateOperationsKeyWorks() {
        AppUser ops = user(7L, "ops_lead", UserRole.ROLE_COMMANDER);
        when(userDao.findByUsername("ops_lead")).thenReturn(Optional.of(ops));
        when(userDao.findById(7L)).thenReturn(Optional.of(ops));
        when(keyDao.findByUserIdAndPortalOrderByCreatedAtDescIdDesc(7L, McpPortalScope.OPERATIONS))
                .thenReturn(List.of());

        var created =
                service.createKey(
                        new CreateMcpKeyRequest(
                                "Claude Desktop Mac",
                                McpPortalScope.OPERATIONS,
                                90,
                                List.of("uav_get_whoami", "uav_list_missions")),
                        "https://api.uav.all1.vn",
                        auth(ops));

        assertTrue(McpKeyOperations.wellFormed(created.secret()));
        assertEquals(
                "https://api.uav.all1.vn/api/v1/mcp/connect/" + created.secret(),
                created.connectUrl());
        assertEquals(DeviceKeyStatus.ACTIVE, created.key().status());
        assertEquals(McpPortalScope.OPERATIONS, created.key().portal());
        assertEquals(List.of("uav_get_whoami", "uav_list_missions"), created.key().allowedTools());
        assertTrue(created.key().keyPrefix().startsWith("uav_mcp_"));

        McpApiKey persisted = new McpApiKey();
        persisted.setId(42L);
        persisted.setUserId(7L);
        persisted.setPortal(McpPortalScope.OPERATIONS);
        persisted.setKeyPrefix(created.key().keyPrefix());
        persisted.setKeyHash(McpKeyOperations.sha256Hex(created.secret()));
        persisted.setScopes(McpKeyOperations.SCOPE_READ);
        persisted.setAllowedTools("uav_get_whoami,uav_list_missions");
        persisted.setCreatedAt(LocalDateTime.now());
        when(keyDao.findByKeyHash(persisted.getKeyHash())).thenReturn(Optional.of(persisted));

        var principal = service.authenticate(created.secret());
        assertTrue(principal.isPresent());
        assertEquals("ops_lead", principal.get().username());
        assertEquals(McpPortalScope.OPERATIONS, principal.get().portal());
        assertTrue(principal.get().allowedTools().contains("uav_list_missions"));
        verify(keyDao).touch(eq(42L), any(), any());
    }

    @Test
    void nonAdminCannotCreateAdminPortalKey() {
        AppUser ops = user(7L, "ops_lead", UserRole.ROLE_COMMANDER);
        when(userDao.findByUsername("ops_lead")).thenReturn(Optional.of(ops));

        var ex =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.createKey(
                                        new CreateMcpKeyRequest("Bad", McpPortalScope.ADMIN, 30),
                                        "https://api.uav.all1.vn",
                                        auth(ops)));
        assertEquals("MCP_ADMIN_FORBIDDEN", ex.getCode());
    }

    @Test
    void keysAreRefusedWhenMcpIsOffTheLimitIsReachedOrTheKeyIsSomeoneElses() {
        AppUser ops = user(7L, "ops_lead", UserRole.ROLE_COMMANDER);
        AppUser admin = user(1L, "admin", UserRole.ROLE_ADMIN);
        for (AppUser u : List.of(ops, admin)) {
            when(userDao.findByUsername(u.getUsername())).thenReturn(Optional.of(u));
            when(userDao.findById(u.getId())).thenReturn(Optional.of(u));
        }
        java.util.Map<String, com.uav.platform.entity.SystemConfiguration> stored =
                new java.util.HashMap<>();
        var settings = mock(com.uav.platform.dao.ISystemConfigurationDao.class);
        when(settings.findByConfigKey(any()))
                .thenAnswer(inv -> Optional.ofNullable(stored.get(inv.getArgument(0))));
        when(settings.save(any()))
                .thenAnswer(
                        inv -> {
                            com.uav.platform.entity.SystemConfiguration c = inv.getArgument(0);
                            stored.put(c.getConfigKey(), c);
                            return c;
                        });
        var configured = new McpKeyServiceImpl(keyDao, userDao, audit, settings);
        var request = new CreateMcpKeyRequest("Claude", McpPortalScope.OPERATIONS, 30);

        var tenKeys =
                java.util.stream.LongStream.range(0, 10)
                        .mapToObj(
                                i -> {
                                    McpApiKey k = new McpApiKey();
                                    k.setId(100 + i);
                                    k.setUserId(7L);
                                    k.setPortal(McpPortalScope.OPERATIONS);
                                    k.setCreatedAt(LocalDateTime.now());
                                    return k;
                                })
                        .toList();
        when(keyDao.findByUserIdAndPortalOrderByCreatedAtDescIdDesc(7L, McpPortalScope.OPERATIONS))
                .thenReturn(tenKeys);
        assertEquals(
                "MCP_KEY_LIMIT_REACHED",
                refused(() -> configured.createKey(request, "", auth(ops))));
        // An expired key no longer counts.
        tenKeys.get(0).setExpiresAt(LocalDateTime.now().minusMinutes(1));
        assertNotNull(configured.createKey(request, "", auth(ops)).secret());

        McpApiKey adminKey = new McpApiKey();
        adminKey.setId(55L);
        adminKey.setUserId(1L);
        adminKey.setPortal(McpPortalScope.ADMIN);
        adminKey.setCreatedAt(LocalDateTime.now());
        when(keyDao.findById(55L)).thenReturn(Optional.of(adminKey));
        when(keyDao.findById(100L)).thenReturn(Optional.of(tenKeys.get(0)));
        when(keyDao.findAllByOrderByCreatedAtDescIdDesc())
                .thenReturn(List.of(adminKey, tenKeys.get(1)));
        assertEquals("MCP_KEY_FORBIDDEN", refused(() -> configured.revokeKey(55L, auth(ops))));
        assertEquals("MCP_KEY_NOT_FOUND", refused(() -> configured.revokeKey(404L, auth(ops))));
        assertEquals("ops_lead", configured.revokeKey(100L, auth(admin)).ownerUsername());
        assertEquals(
                "MCP_ADMIN_FORBIDDEN", refused(() -> configured.listAllKeysForAdmin(auth(ops))));
        assertEquals(
                List.of("admin", "ops_lead"),
                configured.listAllKeysForAdmin(auth(admin)).stream()
                        .map(k -> k.ownerUsername())
                        .toList());

        var off =
                new com.uav.platform.dto.request.UpdateMcpAdminConfigRequest(
                        true, true, false, List.of("uav_create_uav"));
        assertEquals(
                "MCP_ADMIN_FORBIDDEN", refused(() -> configured.updateAdminConfig(off, auth(ops))));
        configured.updateAdminConfig(off, auth(admin));
        assertEquals(java.util.Set.of("uav_create_uav"), configured.disabledTools());
        assertEquals(
                "MCP_PORTAL_DISABLED", refused(() -> configured.createKey(request, "", auth(ops))));
        assertThrows(SystemException.class, () -> configured.createKey(request, "", null));
    }

    private static String refused(org.junit.jupiter.api.function.Executable call) {
        return assertThrows(SystemException.class, call).getCode();
    }

    @Test
    void revokedOrLockedUserKeysFailAuthentication() {
        AppUser admin = user(1L, "admin", UserRole.ROLE_ADMIN);
        admin.setManualLocked(true);
        String secret = McpKeyOperations.generate();
        McpApiKey key = new McpApiKey();
        key.setId(9L);
        key.setUserId(1L);
        key.setPortal(McpPortalScope.ADMIN);
        key.setKeyHash(McpKeyOperations.sha256Hex(secret));
        key.setScopes(McpKeyOperations.SCOPE_READ);
        key.setCreatedAt(LocalDateTime.now());
        when(keyDao.findByKeyHash(key.getKeyHash())).thenReturn(Optional.of(key));
        when(userDao.findById(1L)).thenReturn(Optional.of(admin));

        assertTrue(service.authenticate(secret).isEmpty());

        admin.setManualLocked(false);
        key.setRevokedAt(LocalDateTime.now());
        assertTrue(service.authenticate(secret).isEmpty());
    }
}
