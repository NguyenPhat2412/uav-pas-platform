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
