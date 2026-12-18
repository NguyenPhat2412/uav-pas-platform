package com.uav.platform.service.impl;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.record.McpPrincipal;
import com.uav.platform.dto.record.MissionFilter;
import com.uav.platform.dto.request.AuditLogQueryRequest;
import com.uav.platform.dto.request.McpRpcRequest;
import com.uav.platform.dto.response.McpRpcResponse;
import com.uav.platform.dto.response.McpToolDescriptorResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.McpPortalScope;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.PayoutStatus;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.enums.StationStatus;
import com.uav.platform.enums.UserRole;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.AdminAnalyticsService;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.DashboardService;
import com.uav.platform.service.InventoryService;
import com.uav.platform.service.MarketplaceAdminService;
import com.uav.platform.service.MarketplaceProviderService;
import com.uav.platform.service.McpKeyService;
import com.uav.platform.service.McpProtocolService;
import com.uav.platform.service.MissionQueryService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.SlaIntelligenceService;
import com.uav.platform.service.StationService;
import com.uav.platform.service.SystemHealthService;
import com.uav.platform.service.UavService;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.BiFunction;

/**
 * Pure MCP JSON-RPC 2.0 Streamable HTTP server for UAV PAS Admin & Operations portals. Every tool
 * delegates to existing Spring services and enforces live user RBAC + portal scope isolation.
 */
@Slf4j
@Service
public class McpProtocolServiceImpl implements McpProtocolService {
    private static final String PROTOCOL_LATEST = "2025-03-26";
    private static final Set<String> SUPPORTED_PROTOCOLS = Set.of("2025-03-26", "2024-11-05");
    private static final int MAX_PAGE_SIZE = 50;
    private static final Map<String, Object> READ_ONLY_ANNOTATIONS =
            Map.of(
                    "readOnlyHint", true,
                    "destructiveHint", false,
                    "idempotentHint", true,
                    "openWorldHint", false);

    private final IUserDao users;
    private final PermissionService permissions;
    private final DashboardService dashboard;
    private final AdminAnalyticsService adminAnalytics;
    private final MissionQueryService missions;
    private final SlaIntelligenceService slaIntelligence;
    private final UavService uavs;
    private final StationService stations;
    private final InventoryService inventory;
    private final MarketplaceProviderService providerOps;
    private final MarketplaceAdminService marketplaceAdmin;
    private final AuditLogService auditLogs;
    private final SystemHealthService systemHealth;
    private final McpKeyService mcpKeys;
    private final ObjectMapper json;
    private final List<ToolDef> registry;

    public McpProtocolServiceImpl(
            IUserDao users,
            PermissionService permissions,
            DashboardService dashboard,
            AdminAnalyticsService adminAnalytics,
            MissionQueryService missions,
            SlaIntelligenceService slaIntelligence,
            UavService uavs,
            StationService stations,
            InventoryService inventory,
            MarketplaceProviderService providerOps,
            MarketplaceAdminService marketplaceAdmin,
            AuditLogService auditLogs,
            SystemHealthService systemHealth,
            ObjectMapper objectMapper) {
        this(
                users,
                permissions,
                dashboard,
                adminAnalytics,
                missions,
                slaIntelligence,
                uavs,
                stations,
                inventory,
                providerOps,
                marketplaceAdmin,
                auditLogs,
                systemHealth,
                null,
                objectMapper);
    }

    @Autowired
    public McpProtocolServiceImpl(
            IUserDao users,
            PermissionService permissions,
            DashboardService dashboard,
            AdminAnalyticsService adminAnalytics,
            MissionQueryService missions,
            SlaIntelligenceService slaIntelligence,
            UavService uavs,
            StationService stations,
            InventoryService inventory,
            MarketplaceProviderService providerOps,
            MarketplaceAdminService marketplaceAdmin,
            AuditLogService auditLogs,
            SystemHealthService systemHealth,
            @Autowired(required = false) McpKeyService mcpKeys,
            @Autowired(required = false) ObjectMapper objectMapper) {
        this.users = users;
        this.permissions = permissions;
        this.dashboard = dashboard;
        this.adminAnalytics = adminAnalytics;
        this.missions = missions;
        this.slaIntelligence = slaIntelligence;
        this.uavs = uavs;
        this.stations = stations;
        this.inventory = inventory;
        this.providerOps = providerOps;
        this.marketplaceAdmin = marketplaceAdmin;
        this.auditLogs = auditLogs;
        this.systemHealth = systemHealth;
        this.mcpKeys = mcpKeys;
        ObjectMapper base = objectMapper != null ? objectMapper.copy() : new ObjectMapper();
        base.findAndRegisterModules();
        base.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        this.json = base;
        this.registry = buildRegistry();
    }

    @Override
    public McpRpcResponse handleMessage(McpRpcRequest message, Authentication authentication) {
        if (message == null || !StringUtils.hasText(message.method())) {
            return McpRpcResponse.fail(null, -32600, "Invalid JSON-RPC request");
        }
        String method = message.method();
        Object id = message.id();
        boolean isNotification = id == null;
        Map<String, Object> params = message.params() != null ? message.params() : Map.of();

        if (isNotification && method.startsWith("notifications/")) {
            return null;
        }
        return switch (method) {
            case "initialize" -> McpRpcResponse.ok(id, handleInitialize(params, authentication));
            case "ping" -> McpRpcResponse.ok(id, Map.of());
            case "tools/list" -> McpRpcResponse.ok(id, handleToolsList(authentication));
            case "tools/call" -> McpRpcResponse.ok(id, handleToolCall(params, authentication));
            case "resources/list" -> McpRpcResponse.ok(id, Map.of("resources", List.of()));
            case "prompts/list" -> McpRpcResponse.ok(id, Map.of("prompts", List.of()));
            default ->
                    isNotification
                            ? null
                            : McpRpcResponse.fail(id, -32601, "Method not found: " + method);
        };
    }

    @Override
    public List<McpToolDescriptorResponse> listAvailableTools(
            McpPortalScope portal, Authentication authentication) {
        return registry.stream()
                .filter(t -> isAllowed(t, portal, authentication))
                .map(McpProtocolServiceImpl::toDescriptor)
                .toList();
    }

    @Override
    public List<McpToolDescriptorResponse> listAllTools() {
        return registry.stream().map(McpProtocolServiceImpl::toDescriptor).toList();
    }

    private static McpToolDescriptorResponse toDescriptor(ToolDef t) {
        return new McpToolDescriptorResponse(
                t.name(),
                t.description(),
                t.adminOnly() ? "ADMIN" : "OPERATIONS",
                t.permission() == null ? "AUTHENTICATED" : t.permission());
    }

    private Map<String, Object> handleInitialize(
            Map<String, Object> params, Authentication authentication) {
        String requested = str(params, "protocolVersion");
        String version =
                requested != null && SUPPORTED_PROTOCOLS.contains(requested)
                        ? requested
                        : PROTOCOL_LATEST;
        McpPortalScope portal = resolvePortal(authentication);
        String instructions =
                "UAV PAS Platform MCP Server (read-only analytics & operations inspection, portal="
                        + portal
                        + "). Use uav_get_whoami first if unsure about the user's role/scope. "
                        + "All data is scoped to the authenticated user's live RBAC permissions.";
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("protocolVersion", version);
        result.put("capabilities", Map.of("tools", Map.of("listChanged", false)));
        result.put("serverInfo", Map.of("name", "uav-pas-mcp", "version", "1.0.0"));
        result.put("instructions", instructions);
        return result;
    }

    private Map<String, Object> handleToolsList(Authentication authentication) {
        McpPortalScope portal = resolvePortal(authentication);
        List<Map<String, Object>> tools = new ArrayList<>();
        for (ToolDef def : registry) {
            if (!isAllowed(def, portal, authentication)) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("name", def.name());
            item.put("description", def.description());
            item.put("inputSchema", def.schema());
            item.put("annotations", READ_ONLY_ANNOTATIONS);
            tools.add(item);
        }
        return Map.of("tools", tools);
    }

    private Map<String, Object> handleToolCall(
            Map<String, Object> params, Authentication authentication) {
        String name = str(params, "name");
        Map<String, Object> args = asMap(params.get("arguments"));
        if (!StringUtils.hasText(name)) {
            return toolError("Missing tool name.");
        }
        McpPortalScope portal = resolvePortal(authentication);
        ToolDef tool =
                registry.stream().filter(t -> t.name().equals(name)).findFirst().orElse(null);
        if (tool == null) {
            return toolError("Unknown MCP tool: " + name);
        }
        if (!isAllowed(tool, portal, authentication)) {
            return toolError(
                    "Bạn không có quyền hoặc phạm vi cổng không cho phép gọi công cụ: " + name);
        }
        try {
            Object payload = tool.handler().apply(args, authentication);
            recordToolAudit(authentication, portal, name);
            return toolOk(payload);
        } catch (SystemException | IllegalArgumentException ex) {
            return toolError(ex.getMessage());
        } catch (RuntimeException ex) {
            log.warn(
                    "MCP tool '{}' failed for {}: {}",
                    name,
                    actorName(authentication),
                    ex.getMessage());
            return toolError("Không thể thực thi công cụ " + name + ": " + ex.getMessage());
        }
    }

    private List<ToolDef> buildRegistry() {
        List<ToolDef> list = new ArrayList<>();

        list.add(
                new ToolDef(
                        "uav_get_whoami",
                        "Thông tin tài khoản đang kết nối MCP, vai trò, phạm vi cổng (ADMIN/OPERATIONS) và danh sách quyền hiệu lực.",
                        false,
                        null,
                        emptySchema(),
                        (args, auth) -> {
                            AppUser user = users.findByUsername(auth.getName()).orElse(null);
                            Map<String, Object> out = new LinkedHashMap<>();
                            out.put("username", auth.getName());
                            out.put("portal", resolvePortal(auth).name());
                            if (user != null) {
                                out.put("userId", user.getId());
                                out.put("fullName", user.getFullName());
                                out.put("role", user.getRole());
                                out.put("status", user.getStatus());
                            }
                            out.put("permissions", permissions.current(auth).codes());
                            return out;
                        }));

        list.add(
                new ToolDef(
                        "uav_get_dashboard_summary",
                        "Tổng quan KPI vận hành (số trạm, UAV, nhiệm vụ, người dùng, trạng thái hoạt động).",
                        false,
                        "DASHBOARD_VIEW",
                        emptySchema(),
                        (args, auth) -> dashboard.summary(auth)));

        list.add(
                new ToolDef(
                        "uav_get_mission_summary",
                        "Thống kê nhiệm vụ bay theo từng trạng thái (chờ duyệt, đang thực hiện, hoàn tất, hủy).",
                        false,
                        "DASHBOARD_VIEW",
                        emptySchema(),
                        (args, auth) -> dashboard.missionSummary(auth)));

        list.add(
                new ToolDef(
                        "uav_list_missions",
                        "Danh sách và lọc nhiệm vụ bay (tự động giới hạn theo quyền/đội bay của người dùng).",
                        false,
                        "MISSION_VIEW",
                        schema(
                                Map.of(
                                        "status",
                                        prop(
                                                "string",
                                                "Lọc theo trạng thái nhiệm vụ (VD: REQUESTED, CONFIRMED, ASSIGNED, IN_PROGRESS, COMPLETED, CANCELLED)"),
                                        "search",
                                        prop(
                                                "string",
                                                "Từ khóa tìm kiếm theo mã hoặc tên nhiệm vụ"),
                                        "page",
                                        prop("integer", "Số trang (bắt đầu từ 0)"),
                                        "size",
                                        prop(
                                                "integer",
                                                "Số bản ghi mỗi trang (1..50, mặc định 20)")),
                                List.of()),
                        (args, auth) -> {
                            MissionStatus status =
                                    parseEnum(MissionStatus.class, str(args, "status"));
                            String search = str(args, "search");
                            MissionFilter filter =
                                    new MissionFilter(status, null, null, null, null, null, search);
                            return missions.list(filter, pageOf(args), auth);
                        }));

        list.add(
                new ToolDef(
                        "uav_get_mission_detail",
                        "Xem chi tiết một nhiệm vụ bay kèm dòng thời gian (timeline) sự kiện.",
                        false,
                        "MISSION_VIEW",
                        schema(
                                Map.of("missionId", prop("integer", "ID của nhiệm vụ bay")),
                                List.of("missionId")),
                        (args, auth) -> {
                            long id = requireLong(args, "missionId");
                            Map<String, Object> out = new LinkedHashMap<>();
                            out.put("mission", missions.get(id, auth));
                            out.put("timeline", missions.timeline(id, auth));
                            return out;
                        }));

        list.add(
                new ToolDef(
                        "uav_get_sla_intelligence",
                        "Phân tích SLA nhiệm vụ bay: tỷ lệ đúng hạn, các nhiệm vụ quá hạn hoặc có nguy cơ trễ.",
                        false,
                        "DASHBOARD_VIEW",
                        emptySchema(),
                        (args, auth) -> slaIntelligence.getIntelligence(auth)));

        list.add(
                new ToolDef(
                        "uav_list_uavs",
                        "Danh sách tàu bay UAV kèm trạng thái sẵn sàng/bảo trì và tùy chọn thống kê sức khỏe đội bay.",
                        false,
                        "UAV_VIEW",
                        schema(
                                Map.of(
                                        "page",
                                        prop("integer", "Số trang (bắt đầu từ 0)"),
                                        "size",
                                        prop(
                                                "integer",
                                                "Số bản ghi mỗi trang (1..50, mặc định 20)"),
                                        "includeHealthAnalytics",
                                        prop(
                                                "boolean",
                                                "Bật true để kèm phân tích sức khỏe tổng thể đội UAV")),
                                List.of()),
                        (args, auth) -> {
                            Map<String, Object> out = new LinkedHashMap<>();
                            out.put("uavs", uavs.list(pageOf(args)));
                            if (bool(args, "includeHealthAnalytics")) {
                                out.put("healthAnalytics", uavs.healthAnalytics());
                            }
                            return out;
                        }));

        list.add(
                new ToolDef(
                        "uav_list_stations",
                        "Danh sách trạm điều hành/cất cánh UAV, có thể tìm theo tên/mã hoặc lọc trạng thái.",
                        false,
                        "STATION_VIEW",
                        schema(
                                Map.of(
                                        "search",
                                        prop("string", "Tìm theo mã, tên hoặc địa chỉ trạm"),
                                        "status",
                                        prop(
                                                "string",
                                                "Lọc trạng thái trạm (ACTIVE, MAINTENANCE, INACTIVE)"),
                                        "page",
                                        prop("integer", "Số trang (bắt đầu từ 0)"),
                                        "size",
                                        prop(
                                                "integer",
                                                "Số bản ghi mỗi trang (1..50, mặc định 20)")),
                                List.of()),
                        (args, auth) -> {
                            String search = str(args, "search");
                            StationStatus status =
                                    parseEnum(StationStatus.class, str(args, "status"));
                            if (search != null || status != null) {
                                return stations.list(search, status, pageOf(args));
                            }
                            return stations.list(pageOf(args));
                        }));

        list.add(
                new ToolDef(
                        "uav_list_inventory",
                        "Danh sách thiết bị kho, pin, cảm biến và số lượng tồn kho/đang giữ.",
                        false,
                        "INVENTORY_VIEW",
                        schema(
                                Map.of(
                                        "page",
                                        prop("integer", "Số trang (bắt đầu từ 0)"),
                                        "size",
                                        prop(
                                                "integer",
                                                "Số bản ghi mỗi trang (1..50, mặc định 20)")),
                                List.of()),
                        (args, auth) -> inventory.list(pageOf(args))));

        list.add(
                new ToolDef(
                        "uav_get_my_provider_operations",
                        "Tổng hợp hoạt động đội bay đối tác của tài khoản hiện tại: hồ sơ đối tác, đội UAV, đơn được giao, yêu cầu báo giá (RFQ), gói dịch vụ và ví đối soát.",
                        false,
                        null,
                        emptySchema(),
                        (args, auth) -> {
                            String username = auth.getName();
                            var profileOpt = providerOps.findMyProfile(username);
                            if (profileOpt.isEmpty()) {
                                return Map.of(
                                        "hasProviderProfile",
                                        false,
                                        "message",
                                        "Tài khoản hiện tại chưa có hồ sơ đội bay đối tác.");
                            }
                            Map<String, Object> out = new LinkedHashMap<>();
                            out.put("hasProviderProfile", true);
                            out.put("profile", profileOpt.get());
                            out.put("fleet", providerOps.getMyFleet(username));
                            out.put("wallet", providerOps.getMyWallet(username));
                            out.put("orders", providerOps.listMyOrders(username));
                            out.put("listings", providerOps.listMyListings(username));
                            out.put("openRfqs", providerOps.listOpenRfqs(username));
                            return out;
                        }));

        // --- Admin-only analytics & governance tools ---
        list.add(
                new ToolDef(
                        "uav_admin_analytics",
                        "[Admin] Báo cáo thống kê toàn hệ thống theo khoảng thời gian (doanh thu, nhiệm vụ, tăng trưởng khách hàng/đối tác).",
                        true,
                        "DASHBOARD_VIEW",
                        schema(
                                Map.of(
                                        "days",
                                        prop(
                                                "integer",
                                                "Số ngày gần nhất cần thống kê (7..366, mặc định 30)")),
                                List.of()),
                        (args, auth) -> adminAnalytics.analytics(intVal(args, "days", 30), auth)));

        list.add(
                new ToolDef(
                        "uav_admin_list_providers",
                        "[Admin] Danh sách hồ sơ đối tác sàn UAV PAS theo trạng thái duyệt (PENDING, VERIFIED, REJECTED, SUSPENDED).",
                        true,
                        "MARKETPLACE_MODERATE",
                        schema(
                                Map.of(
                                        "status",
                                        prop(
                                                "string",
                                                "Trạng thái xác minh (DRAFT, PENDING, VERIFIED, REJECTED, SUSPENDED)"),
                                        "keyword",
                                        prop("string", "Tìm theo tên đội bay hoặc khu vực"),
                                        "page",
                                        prop("integer", "Số trang (bắt đầu từ 0)"),
                                        "size",
                                        prop(
                                                "integer",
                                                "Số bản ghi mỗi trang (1..50, mặc định 20)")),
                                List.of()),
                        (args, auth) ->
                                marketplaceAdmin.listProviders(
                                        parseEnum(
                                                ProviderVerificationStatus.class,
                                                str(args, "status")),
                                        str(args, "keyword"),
                                        pageOf(args))));

        list.add(
                new ToolDef(
                        "uav_admin_get_provider_documents",
                        "[Admin] Xem danh sách giấy tờ KYC/pháp lý của một đội bay đối tác để rà soát hồ sơ.",
                        true,
                        "MARKETPLACE_MODERATE",
                        schema(
                                Map.of("providerId", prop("integer", "ID hồ sơ đối tác")),
                                List.of("providerId")),
                        (args, auth) ->
                                marketplaceAdmin.listProviderDocuments(
                                        requireLong(args, "providerId"))));

        list.add(
                new ToolDef(
                        "uav_admin_list_payouts",
                        "[Admin] Danh sách yêu cầu rút tiền / đối soát giải ngân đối tác theo trạng thái.",
                        true,
                        "PAYOUT_MANAGE",
                        schema(
                                Map.of(
                                        "status",
                                        prop(
                                                "string",
                                                "Trạng thái giải ngân (REQUESTED, PROCESSING, PAID, REJECTED)"),
                                        "page",
                                        prop("integer", "Số trang (bắt đầu từ 0)"),
                                        "size",
                                        prop(
                                                "integer",
                                                "Số bản ghi mỗi trang (1..50, mặc định 20)")),
                                List.of()),
                        (args, auth) ->
                                marketplaceAdmin.listPayouts(
                                        parseEnum(PayoutStatus.class, str(args, "status")),
                                        pageOf(args))));

        list.add(
                new ToolDef(
                        "uav_admin_list_audit_logs",
                        "[Admin] Tra cứu nhật ký hoạt động hệ thống (Audit Logs) để rà soát thay đổi hoặc phát hiện bất thường.",
                        true,
                        "AUDIT_VIEW",
                        schema(
                                Map.of(
                                        "actor",
                                        prop("string", "Tên đăng nhập người thực hiện"),
                                        "action",
                                        prop(
                                                "string",
                                                "Loại hành động (CREATE, UPDATE, DELETE, REVOKE, STATUS_CHANGE...)"),
                                        "entityType",
                                        prop(
                                                "string",
                                                "Loại đối tượng (MISSION, USER, PROVIDER, MCP_API_KEY...)"),
                                        "page",
                                        prop("integer", "Số trang (bắt đầu từ 0)"),
                                        "size",
                                        prop(
                                                "integer",
                                                "Số bản ghi mỗi trang (1..50, mặc định 20)")),
                                List.of()),
                        (args, auth) -> {
                            AuditLogQueryRequest query =
                                    new AuditLogQueryRequest(
                                            str(args, "actor"),
                                            parseEnum(AuditAction.class, str(args, "action")),
                                            str(args, "entityType"),
                                            null,
                                            null,
                                            null);
                            return auditLogs.findAll(
                                    query,
                                    PageRequest.of(
                                            Math.max(0, intVal(args, "page", 0)),
                                            clampSize(intVal(args, "size", 20)),
                                            Sort.by(Sort.Direction.DESC, "id")));
                        }));

        list.add(
                new ToolDef(
                        "uav_admin_system_health",
                        "[Admin] Kiểm tra tình trạng sức khỏe hạ tầng (database, storage, dịch vụ nền).",
                        true,
                        "USER_PERMISSION_MANAGE",
                        emptySchema(),
                        (args, auth) -> systemHealth.check()));

        return List.copyOf(list);
    }

    private boolean isAllowed(ToolDef tool, McpPortalScope portal, Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) return false;
        if (mcpKeys != null) {
            if (!mcpKeys.isMcpEnabled() || !mcpKeys.isPortalEnabled(portal)) return false;
            if (mcpKeys.disabledTools().contains(tool.name())) return false;
        }
        if (authentication.getDetails() instanceof McpPrincipal principal
                && principal.allowedTools() != null
                && !principal.allowedTools().isEmpty()
                && !principal.allowedTools().contains(tool.name())) {
            return false;
        }
        if (tool.adminOnly()) {
            if (portal != McpPortalScope.ADMIN) return false;
            boolean isAdmin =
                    authentication.getAuthorities().stream()
                            .anyMatch(a -> UserRole.ROLE_ADMIN.name().equals(a.getAuthority()));
            if (!isAdmin) return false;
        }
        if (tool.permission() != null && !permissions.has(authentication, tool.permission())) {
            return false;
        }
        return true;
    }

    private void recordToolAudit(
            Authentication authentication, McpPortalScope portal, String toolName) {
        try {
            Long userId = null;
            String keyPart = "";
            if (authentication != null && authentication.getDetails() instanceof McpPrincipal p) {
                userId = p.userId();
                keyPart = ",keyId=" + p.keyId();
            }
            auditLogs.record(
                    userId,
                    actorName(authentication),
                    AuditAction.DOWNLOAD,
                    "MCP_TOOL",
                    toolName,
                    "portal=" + portal + keyPart);
        } catch (RuntimeException ex) {
            log.debug("Skipping MCP audit record for {}: {}", toolName, ex.getMessage());
        }
    }

    private McpPortalScope resolvePortal(Authentication authentication) {
        if (authentication != null && authentication.getDetails() instanceof McpPrincipal p) {
            return p.portal();
        }
        if (authentication != null
                && authentication.getAuthorities().stream()
                        .anyMatch(a -> UserRole.ROLE_ADMIN.name().equals(a.getAuthority()))) {
            return McpPortalScope.ADMIN;
        }
        return McpPortalScope.OPERATIONS;
    }

    private Map<String, Object> toolOk(Object payload) {
        String text;
        try {
            text = json.writerWithDefaultPrettyPrinter().writeValueAsString(payload);
        } catch (Exception ex) {
            text = String.valueOf(payload);
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("content", List.of(Map.of("type", "text", "text", text)));
        result.put("isError", false);
        return result;
    }

    private Map<String, Object> toolError(String message) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put(
                "content",
                List.of(
                        Map.of(
                                "type",
                                "text",
                                "text",
                                message == null ? "Unknown error" : message)));
        result.put("isError", true);
        return result;
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> asMap(Object value) {
        if (value instanceof Map<?, ?> map) {
            return (Map<String, Object>) map;
        }
        return Map.of();
    }

    private static String actorName(Authentication auth) {
        return auth == null ? "anonymous" : auth.getName();
    }

    private static String str(Map<String, Object> args, String key) {
        Object val = args.get(key);
        if (val == null) return null;
        String s = String.valueOf(val).trim();
        return s.isEmpty() ? null : s;
    }

    private static boolean bool(Map<String, Object> args, String key) {
        Object val = args.get(key);
        if (val instanceof Boolean b) return b;
        return val != null && Boolean.parseBoolean(String.valueOf(val));
    }

    private static int intVal(Map<String, Object> args, String key, int fallback) {
        Object val = args.get(key);
        if (val instanceof Number n) return n.intValue();
        if (val instanceof String s && !s.isBlank()) {
            try {
                return Integer.parseInt(s.trim());
            } catch (NumberFormatException ignored) {
                return fallback;
            }
        }
        return fallback;
    }

    private static long requireLong(Map<String, Object> args, String key) {
        Object val = args.get(key);
        if (val instanceof Number n) return n.longValue();
        if (val instanceof String s && !s.isBlank()) {
            try {
                return Long.parseLong(s.trim());
            } catch (NumberFormatException ex) {
                throw new IllegalArgumentException("Tham số " + key + " phải là số nguyên hợp lệ.");
            }
        }
        throw new IllegalArgumentException("Thiếu tham số bắt buộc: " + key);
    }

    private static <E extends Enum<E>> E parseEnum(Class<E> type, String raw) {
        if (!StringUtils.hasText(raw)) return null;
        try {
            return Enum.valueOf(type, raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException(
                    "Giá trị '" + raw + "' không hợp lệ cho " + type.getSimpleName() + ".");
        }
    }

    private static PageRequest pageOf(Map<String, Object> args) {
        int page = Math.max(0, intVal(args, "page", 0));
        int size = clampSize(intVal(args, "size", 20));
        return PageRequest.of(page, size);
    }

    private static int clampSize(int size) {
        return Math.min(MAX_PAGE_SIZE, Math.max(1, size));
    }

    private static Map<String, Object> emptySchema() {
        return schema(Map.of(), List.of());
    }

    private static Map<String, Object> schema(
            Map<String, Object> properties, List<String> required) {
        Map<String, Object> s = new LinkedHashMap<>();
        s.put("type", "object");
        s.put("properties", properties);
        if (!required.isEmpty()) {
            s.put("required", required);
        }
        s.put("additionalProperties", false);
        return s;
    }

    private static Map<String, Object> prop(String type, String description) {
        return Map.of("type", type, "description", description);
    }

    private static final class ToolDef {
        private final String name;
        private final String description;
        private final boolean adminOnly;
        private final String permission;
        private final Map<String, Object> schema;
        private final BiFunction<Map<String, Object>, Authentication, Object> handler;

        ToolDef(
                String name,
                String description,
                boolean adminOnly,
                String permission,
                Map<String, Object> schema,
                BiFunction<Map<String, Object>, Authentication, Object> handler) {
            this.name = name;
            this.description = description;
            this.adminOnly = adminOnly;
            this.permission = permission;
            this.schema = schema;
            this.handler = handler;
        }

        String name() {
            return name;
        }

        String description() {
            return description;
        }

        boolean adminOnly() {
            return adminOnly;
        }

        String permission() {
            return permission;
        }

        Map<String, Object> schema() {
            return schema;
        }

        BiFunction<Map<String, Object>, Authentication, Object> handler() {
            return handler;
        }
    }
}
