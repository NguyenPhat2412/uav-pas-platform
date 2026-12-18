package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.record.McpPrincipal;
import com.uav.platform.dto.request.McpRpcRequest;
import com.uav.platform.dto.response.PermissionCodesResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.enums.McpPortalScope;
import com.uav.platform.enums.UserRole;
import com.uav.platform.enums.UserStatus;
import com.uav.platform.service.AdminAnalyticsService;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.DashboardService;
import com.uav.platform.service.InventoryService;
import com.uav.platform.service.MarketplaceAdminService;
import com.uav.platform.service.MarketplaceProviderService;
import com.uav.platform.service.MissionQueryService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.SlaIntelligenceService;
import com.uav.platform.service.StationService;
import com.uav.platform.service.SystemHealthService;
import com.uav.platform.service.UavService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

class McpProtocolServiceTest {

    private IUserDao users;
    private PermissionService permissions;
    private DashboardService dashboard;
    private AdminAnalyticsService adminAnalytics;
    private AuditLogService auditLogs;
    private McpProtocolServiceImpl protocol;

    @BeforeEach
    void setUp() {
        users = mock(IUserDao.class);
        permissions = mock(PermissionService.class);
        dashboard = mock(DashboardService.class);
        adminAnalytics = mock(AdminAnalyticsService.class);
        auditLogs = mock(AuditLogService.class);
        protocol =
                new McpProtocolServiceImpl(
                        users,
                        permissions,
                        dashboard,
                        adminAnalytics,
                        mock(MissionQueryService.class),
                        mock(SlaIntelligenceService.class),
                        mock(UavService.class),
                        mock(StationService.class),
                        mock(InventoryService.class),
                        mock(MarketplaceProviderService.class),
                        mock(MarketplaceAdminService.class),
                        auditLogs,
                        mock(SystemHealthService.class),
                        null);
    }

    private static UsernamePasswordAuthenticationToken mcpAuth(
            String username, UserRole role, McpPortalScope portal) {
        var auth =
                new UsernamePasswordAuthenticationToken(
                        username, null, List.of(new SimpleGrantedAuthority(role.name())));
        auth.setDetails(new McpPrincipal(1L, 10L, username, role, portal, Set.of("MCP_READ")));
        return auth;
    }

    @Test
    @SuppressWarnings("unchecked")
    void initializeAndNotificationFollowMcpSpec() {
        var auth = mcpAuth("admin", UserRole.ROLE_ADMIN, McpPortalScope.ADMIN);

        var init =
                protocol.handleMessage(
                        new McpRpcRequest(
                                "2.0", 1, "initialize", Map.of("protocolVersion", "2025-03-26")),
                        auth);
        assertEquals("2.0", init.jsonrpc());
        assertEquals(1, init.id());
        var result = (Map<String, Object>) init.result();
        assertEquals("2025-03-26", result.get("protocolVersion"));
        assertEquals("uav-pas-mcp", ((Map<String, Object>) result.get("serverInfo")).get("name"));

        assertNull(
                protocol.handleMessage(
                        new McpRpcRequest("2.0", null, "notifications/initialized", null), auth));
    }

    @Test
    @SuppressWarnings("unchecked")
    void operationsKeyNeverExposesAdminToolsAndWhoamiWorks() {
        var auth = mcpAuth("ops_lead", UserRole.ROLE_COMMANDER, McpPortalScope.OPERATIONS);
        when(permissions.has(auth, "DASHBOARD_VIEW")).thenReturn(true);
        when(permissions.has(auth, "MISSION_VIEW")).thenReturn(true);
        when(permissions.current(auth))
                .thenReturn(new PermissionCodesResponse(List.of("DASHBOARD_VIEW", "MISSION_VIEW")));
        AppUser user = new AppUser();
        user.setId(10L);
        user.setUsername("ops_lead");
        user.setFullName("Ops Lead");
        user.setRole(UserRole.ROLE_COMMANDER);
        user.setStatus(UserStatus.ACTIVE);
        when(users.findByUsername("ops_lead")).thenReturn(Optional.of(user));

        var listed = protocol.handleMessage(new McpRpcRequest("2.0", 2, "tools/list", null), auth);
        var tools =
                (List<Map<String, Object>>) ((Map<String, Object>) listed.result()).get("tools");
        List<String> names = tools.stream().map(t -> String.valueOf(t.get("name"))).toList();
        assertTrue(names.contains("uav_get_whoami"));
        assertTrue(names.contains("uav_list_missions"));
        assertFalse(names.stream().anyMatch(n -> n.startsWith("uav_admin_")));

        var forbidden =
                protocol.handleMessage(
                        new McpRpcRequest(
                                "2.0",
                                3,
                                "tools/call",
                                Map.of("name", "uav_admin_analytics", "arguments", Map.of())),
                        auth);
        assertEquals(true, ((Map<String, Object>) forbidden.result()).get("isError"));

        var whoami =
                protocol.handleMessage(
                        new McpRpcRequest(
                                "2.0",
                                4,
                                "tools/call",
                                Map.of("name", "uav_get_whoami", "arguments", Map.of())),
                        auth);
        assertEquals(false, ((Map<String, Object>) whoami.result()).get("isError"));
        verify(auditLogs)
                .record(
                        eq(10L),
                        eq("ops_lead"),
                        any(),
                        eq("MCP_TOOL"),
                        eq("uav_get_whoami"),
                        any());
    }

    @Test
    @SuppressWarnings("unchecked")
    void writeToolsExposeReadOnlyHintFalseAndEnforceRbac() {
        var auth = mcpAuth("ops_lead", UserRole.ROLE_COMMANDER, McpPortalScope.OPERATIONS);
        when(permissions.has(auth, "UAV_CREATE")).thenReturn(true);
        when(permissions.has(auth, "STATION_CREATE")).thenReturn(false);

        var listed = protocol.handleMessage(new McpRpcRequest("2.0", 5, "tools/list", null), auth);
        var tools =
                (List<Map<String, Object>>) ((Map<String, Object>) listed.result()).get("tools");
        var createUav =
                tools.stream().filter(t -> "uav_create_uav".equals(t.get("name"))).findFirst();
        assertTrue(createUav.isPresent());
        assertEquals(
                false,
                ((Map<String, Object>) createUav.get().get("annotations")).get("readOnlyHint"));
        assertTrue(tools.stream().noneMatch(t -> "uav_create_station".equals(t.get("name"))));

        var deniedStation =
                protocol.handleMessage(
                        new McpRpcRequest(
                                "2.0",
                                6,
                                "tools/call",
                                Map.of(
                                        "name",
                                        "uav_create_station",
                                        "arguments",
                                        Map.of("code", "ST-1", "name", "Station 1"))),
                        auth);
        assertEquals(true, ((Map<String, Object>) deniedStation.result()).get("isError"));
    }
}
