package com.uav.platform.service.impl;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.record.McpPrincipal;
import com.uav.platform.dto.record.MissionFilter;
import com.uav.platform.dto.request.AuditLogQueryRequest;
import com.uav.platform.dto.request.EquipmentRequest;
import com.uav.platform.dto.request.MarketplaceListingUpsertRequest;
import com.uav.platform.dto.request.McpRpcRequest;
import com.uav.platform.dto.request.ProviderEquipmentCreateRequest;
import com.uav.platform.dto.request.ProviderUavCreateRequest;
import com.uav.platform.dto.request.QuantityRequest;
import com.uav.platform.dto.request.ServiceOfferingRequest;
import com.uav.platform.dto.request.StationRequest;
import com.uav.platform.dto.request.SupportAdminReplyRequest;
import com.uav.platform.dto.request.SupportQuickReplyUpsertRequest;
import com.uav.platform.dto.request.UavRequest;
import com.uav.platform.dto.request.UpsertTrainingDocumentRequest;
import com.uav.platform.dto.request.UpsertTrainingLessonRequest;
import com.uav.platform.dto.response.McpRpcResponse;
import com.uav.platform.dto.response.McpToolDescriptorResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.EquipmentType;
import com.uav.platform.enums.ListingType;
import com.uav.platform.enums.McpPortalScope;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.MissionType;
import com.uav.platform.enums.PayoutStatus;
import com.uav.platform.enums.PricingModel;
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
import com.uav.platform.service.ServiceOfferingService;
import com.uav.platform.service.SlaIntelligenceService;
import com.uav.platform.service.StationService;
import com.uav.platform.service.SupportService;
import com.uav.platform.service.SystemHealthService;
import com.uav.platform.service.TrainingCourseAdminService;
import com.uav.platform.service.TrainingService;
import com.uav.platform.service.UavService;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.BiFunction;

/**
 * Pure MCP JSON-RPC 2.0 Streamable HTTP server for UAV PAS Admin & Operations portals. Exposes both
 * read/analytics tools and RBAC-guarded write/content-entry tools so Admin and Operations users can
 * inspect metrics and create/fill content directly from Claude.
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
    private static final Map<String, Object> WRITE_ANNOTATIONS =
            Map.of(
                    "readOnlyHint", false,
                    "destructiveHint", false,
                    "idempotentHint", false,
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
    private final TrainingService training;
    private final TrainingCourseAdminService trainingAdmin;
    private final ServiceOfferingService serviceOfferings;
    private final SupportService support;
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
                null,
                null,
                null,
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
            @Autowired(required = false) TrainingService training,
            @Autowired(required = false) TrainingCourseAdminService trainingAdmin,
            @Autowired(required = false) ServiceOfferingService serviceOfferings,
            @Autowired(required = false) SupportService support,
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
        this.training = training;
        this.trainingAdmin = trainingAdmin;
        this.serviceOfferings = serviceOfferings;
        this.support = support;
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
                t.permission() == null ? "AUTHENTICATED" : t.permission(),
                t.write());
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
                "UAV PAS Platform MCP Server (read/analytics & RBAC-scoped content write tools, portal="
                        + portal
                        + "). Use uav_get_whoami first if unsure about the user's role/scope. "
                        + "Before calling any write/create tool, double-check required fields and confirm unclear business inputs with the user.";
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("protocolVersion", version);
        result.put("capabilities", Map.of("tools", Map.of("listChanged", false)));
        result.put("serverInfo", Map.of("name", "uav-pas-mcp", "version", "1.1.0"));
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
            item.put("annotations", def.write() ? WRITE_ANNOTATIONS : READ_ONLY_ANNOTATIONS);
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
            recordToolAudit(authentication, portal, tool);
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

        // ==================== READ & ANALYTICS TOOLS ====================
        list.add(
                readTool(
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
                readTool(
                        "uav_get_dashboard_summary",
                        "Tổng quan KPI vận hành (số trạm, UAV, nhiệm vụ, người dùng, trạng thái hoạt động).",
                        false,
                        "DASHBOARD_VIEW",
                        emptySchema(),
                        (args, auth) -> dashboard.summary(auth)));

        list.add(
                readTool(
                        "uav_get_mission_summary",
                        "Thống kê nhiệm vụ bay theo từng trạng thái (chờ duyệt, đang thực hiện, hoàn tất, hủy).",
                        false,
                        "DASHBOARD_VIEW",
                        emptySchema(),
                        (args, auth) -> dashboard.missionSummary(auth)));

        list.add(
                readTool(
                        "uav_list_missions",
                        "Danh sách và lọc nhiệm vụ bay (tự động giới hạn theo quyền/đội bay của người dùng).",
                        false,
                        "MISSION_VIEW",
                        schema(
                                Map.of(
                                        "status",
                                        prop(
                                                "string",
                                                "Lọc theo trạng thái nhiệm vụ (PENDING_CONFIRMATION, CONFIRMED, READY, IN_PROGRESS, COMPLETED, CANCELLED)"),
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
                readTool(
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
                readTool(
                        "uav_get_sla_intelligence",
                        "Phân tích SLA nhiệm vụ bay: tỷ lệ đúng hạn, các nhiệm vụ quá hạn hoặc có nguy cơ trễ.",
                        false,
                        "DASHBOARD_VIEW",
                        emptySchema(),
                        (args, auth) -> slaIntelligence.getIntelligence(auth)));

        list.add(
                readTool(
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
                readTool(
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
                readTool(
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
                readTool(
                        "uav_list_training_courses",
                        "Danh sách khóa học / tài liệu SOP đào tạo theo cổng (CUSTOMER, OPERATIONS, ADMIN) để tra cứu courseId.",
                        false,
                        null,
                        schema(
                                Map.of(
                                        "portal",
                                        prop(
                                                "string",
                                                "Cổng mục tiêu (CUSTOMER, OPERATIONS, ADMIN)"),
                                        "category",
                                        prop("string", "Lọc theo danh mục khóa học"),
                                        "search",
                                        prop("string", "Từ khóa tìm kiếm khóa học")),
                                List.of()),
                        (args, auth) -> {
                            if (training == null) {
                                throw SystemException.serviceUnavailable(
                                        "Dịch vụ đào tạo chưa sẵn sàng.");
                            }
                            return training.getOverview(
                                    str(args, "portal"),
                                    str(args, "category"),
                                    str(args, "search"),
                                    auth);
                        }));

        list.add(
                readTool(
                        "uav_get_my_provider_operations",
                        "Tổng hợp hoạt động đội bay đối tác của tài khoản hiện tại: hồ sơ đối tác, đội UAV, đơn được giao, RFQ, gói dịch vụ và ví đối soát.",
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

        // --- Admin-only read tools ---
        list.add(
                readTool(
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
                readTool(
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
                readTool(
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
                readTool(
                        "uav_admin_list_payouts",
                        "[Admin] Danh sách yêu cầu rút tiền / đối soát giải ngân đối tác theo trạng thái.",
                        true,
                        "PAYOUT_MANAGE",
                        schema(
                                Map.of(
                                        "status",
                                        prop(
                                                "string",
                                                "Trạng thái giải ngân (PENDING, PAID, REJECTED)"),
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
                readTool(
                        "uav_admin_list_support_threads",
                        "[Admin] Danh sách hội thoại hỗ trợ khách hàng (lọc chưa đọc, trạng thái hoặc từ khóa) để đọc và phản hồi.",
                        true,
                        "SUPPORT_MANAGE",
                        schema(
                                Map.of(
                                        "status",
                                        prop(
                                                "string",
                                                "Trạng thái hội thoại (OPEN, PENDING, RESOLVED, CLOSED)"),
                                        "unreadOnly",
                                        prop("boolean", "true để chỉ lấy hội thoại chưa đọc"),
                                        "search",
                                        prop("string", "Tìm theo tên khách hoặc nội dung"),
                                        "page",
                                        prop("integer", "Số trang (bắt đầu từ 0)"),
                                        "size",
                                        prop(
                                                "integer",
                                                "Số bản ghi mỗi trang (1..50, mặc định 20)")),
                                List.of()),
                        (args, auth) -> {
                            if (support == null) {
                                throw SystemException.serviceUnavailable(
                                        "Dịch vụ hỗ trợ chưa sẵn sàng.");
                            }
                            return support.listAdminThreads(
                                    str(args, "status"),
                                    null,
                                    args.containsKey("unreadOnly")
                                            ? bool(args, "unreadOnly")
                                            : null,
                                    str(args, "search"),
                                    Math.max(0, intVal(args, "page", 0)),
                                    clampSize(intVal(args, "size", 20)));
                        }));

        list.add(
                readTool(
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
                readTool(
                        "uav_admin_system_health",
                        "[Admin] Kiểm tra tình trạng sức khỏe hạ tầng (database, storage, dịch vụ nền).",
                        true,
                        "USER_PERMISSION_MANAGE",
                        emptySchema(),
                        (args, auth) -> systemHealth.check()));

        // ==================== WRITE / CONTENT ENTRY TOOLS ====================
        list.add(
                writeTool(
                        "uav_create_station",
                        "[Ghi] Tạo mới trạm điều hành / bãi cất cánh UAV.",
                        false,
                        "STATION_CREATE",
                        schema(
                                Map.of(
                                        "code",
                                        prop("string", "Mã trạm duy nhất (VD: ST-HN-02)"),
                                        "name",
                                        prop("string", "Tên trạm bay"),
                                        "address",
                                        prop("string", "Địa chỉ trạm"),
                                        "latitude",
                                        prop("number", "Vĩ độ (-90..90)"),
                                        "longitude",
                                        prop("number", "Kinh độ (-180..180)"),
                                        "description",
                                        prop("string", "Mô tả thêm về trạm")),
                                List.of("code", "name")),
                        (args, auth) ->
                                stations.create(
                                        new StationRequest(
                                                requireStr(args, "code"),
                                                requireStr(args, "name"),
                                                str(args, "address"),
                                                doubleVal(args, "latitude"),
                                                doubleVal(args, "longitude"),
                                                StationStatus.ACTIVE,
                                                str(args, "description")),
                                        auth.getName())));

        list.add(
                writeTool(
                        "uav_create_uav",
                        "[Ghi] Thêm mới tàu bay UAV vào hệ thống quản lý đội bay.",
                        false,
                        "UAV_CREATE",
                        schema(
                                Map.of(
                                        "model",
                                        prop("string", "Dòng tàu bay (VD: DJI Matrice 350 RTK)"),
                                        "serialNumber",
                                        prop("string", "Số serial duy nhất của UAV"),
                                        "manufacturer",
                                        prop("string", "Hãng sản xuất (VD: DJI)"),
                                        "registrationNumber",
                                        prop("string", "Số đăng ký tàu bay theo giấy chứng nhận"),
                                        "maxTakeoffWeightKg",
                                        prop("number", "Trọng lượng cất cánh tối đa (kg)")),
                                List.of("model", "serialNumber", "manufacturer")),
                        (args, auth) ->
                                uavs.create(
                                        new UavRequest(
                                                requireStr(args, "model"),
                                                requireStr(args, "serialNumber"),
                                                requireStr(args, "manufacturer"),
                                                str(args, "registrationNumber"),
                                                decimalVal(args, "maxTakeoffWeightKg")),
                                        auth.getName())));

        list.add(
                writeTool(
                        "uav_create_equipment",
                        "[Ghi] Tạo mới thiết bị, pin, cảm biến hoặc phụ kiện trong kho.",
                        false,
                        "INVENTORY_ITEM_CREATE",
                        schema(
                                Map.of(
                                        "name",
                                        prop("string", "Tên thiết bị (VD: Pin TB65)"),
                                        "type",
                                        prop(
                                                "string",
                                                "Loại thiết bị: BATTERY, CAMERA, KV260, SENSOR, ACCESSORY"),
                                        "serialNumber",
                                        prop("string", "Số serial (tùy chọn)"),
                                        "stationId",
                                        prop("integer", "ID trạm lưu trữ (tùy chọn)")),
                                List.of("name", "type")),
                        (args, auth) ->
                                inventory.create(
                                        new EquipmentRequest(
                                                requireStr(args, "name"),
                                                requireEnum(EquipmentType.class, args, "type"),
                                                str(args, "serialNumber"),
                                                optionalLong(args, "stationId")),
                                        auth.getName())));

        list.add(
                writeTool(
                        "uav_inventory_stock_in",
                        "[Ghi] Nhập thêm số lượng tồn kho cho một thiết bị đã có.",
                        false,
                        "INVENTORY_STOCK_IN",
                        schema(
                                Map.of(
                                        "equipmentId",
                                        prop("integer", "ID thiết bị trong kho"),
                                        "quantity",
                                        prop("integer", "Số lượng nhập thêm (>= 1)"),
                                        "note",
                                        prop("string", "Ghi chú phiếu nhập kho")),
                                List.of("equipmentId", "quantity")),
                        (args, auth) ->
                                inventory.stockIn(
                                        requireLong(args, "equipmentId"),
                                        new QuantityRequest(
                                                requirePositiveInt(args, "quantity"),
                                                str(args, "note")),
                                        auth.getName())));

        list.add(
                writeTool(
                        "uav_provider_create_listing",
                        "[Ghi] Tạo mới tin đăng dịch vụ bay hoặc cho thuê UAV cho đội bay đối tác hiện tại.",
                        false,
                        null,
                        schema(
                                Map.ofEntries(
                                        Map.entry(
                                                "title",
                                                prop(
                                                        "string",
                                                        "Tiêu đề dịch vụ/thiết bị cho thuê")),
                                        Map.entry(
                                                "summary",
                                                prop("string", "Tóm tắt ngắn hiển thị trên thẻ")),
                                        Map.entry(
                                                "description",
                                                prop("string", "Mô tả chi tiết dịch vụ")),
                                        Map.entry(
                                                "listingType",
                                                prop(
                                                        "string",
                                                        "Loại tin: FLIGHT_SERVICE, WET_LEASE, DRY_LEASE")),
                                        Map.entry(
                                                "missionType",
                                                prop(
                                                        "string",
                                                        "Loại nhiệm vụ: UAV_RENTAL, AREA_INSPECTION, AERIAL_RECORDING, DATA_COLLECTION, OTHER")),
                                        Map.entry(
                                                "pricingModel",
                                                prop(
                                                        "string",
                                                        "Cách tính giá: PER_HOUR, PER_HECTARE, PER_DAY, PER_PACKAGE")),
                                        Map.entry(
                                                "basePriceVnd",
                                                prop("number", "Đơn giá VNĐ (>= 10000)")),
                                        Map.entry(
                                                "province",
                                                prop(
                                                        "string",
                                                        "Tỉnh/thành phố phục vụ (VD: Hà Nội)")),
                                        Map.entry(
                                                "serviceRadiusKm",
                                                prop("integer", "Bán kính phục vụ (km, 5..2000)")),
                                        Map.entry(
                                                "equipmentSpecs",
                                                prop(
                                                        "string",
                                                        "Thông số tàu bay/thiết bị sử dụng")),
                                        Map.entry(
                                                "deliverablesSummary",
                                                prop("string", "Sản phẩm bàn giao cho khách")),
                                        Map.entry(
                                                "submitForReview",
                                                prop(
                                                        "boolean",
                                                        "true để gửi duyệt ngay, false để lưu nháp"))),
                                List.of(
                                        "title",
                                        "listingType",
                                        "missionType",
                                        "pricingModel",
                                        "basePriceVnd",
                                        "province")),
                        (args, auth) ->
                                providerOps.createListing(
                                        new MarketplaceListingUpsertRequest(
                                                optionalLong(args, "categoryServiceId"),
                                                requireStr(args, "title"),
                                                str(args, "summary"),
                                                str(args, "description"),
                                                requireEnum(ListingType.class, args, "listingType"),
                                                requireEnum(MissionType.class, args, "missionType"),
                                                requireEnum(
                                                        PricingModel.class, args, "pricingModel"),
                                                requireDecimal(args, "basePriceVnd"),
                                                decimalVal(args, "minBookingUnits"),
                                                decimalVal(args, "securityDepositVnd"),
                                                requireStr(args, "province"),
                                                optionalInt(args, "serviceRadiusKm"),
                                                str(args, "equipmentSpecs"),
                                                str(args, "deliverablesSummary"),
                                                str(args, "coverImageUrl"),
                                                optionalInt(args, "onSiteSlaHours"),
                                                optionalInt(args, "deliverySlaHours"),
                                                bool(args, "submitForReview")),
                                        auth.getName())));

        list.add(
                writeTool(
                        "uav_provider_register_uav",
                        "[Ghi] Đăng ký tàu bay UAV mới vào đội bay đối tác của tài khoản hiện tại.",
                        false,
                        null,
                        schema(
                                Map.of(
                                        "model",
                                        prop("string", "Dòng tàu bay UAV"),
                                        "serialNumber",
                                        prop("string", "Số serial tàu bay"),
                                        "manufacturer",
                                        prop("string", "Hãng sản xuất"),
                                        "registrationNumber",
                                        prop("string", "Số đăng ký tàu bay theo giấy chứng nhận"),
                                        "maxTakeoffWeightKg",
                                        prop("number", "Trọng lượng cất cánh tối đa (kg)")),
                                List.of(
                                        "model",
                                        "serialNumber",
                                        "manufacturer",
                                        "registrationNumber",
                                        "maxTakeoffWeightKg")),
                        (args, auth) ->
                                providerOps.registerProviderUav(
                                        new ProviderUavCreateRequest(
                                                requireStr(args, "model"),
                                                requireStr(args, "serialNumber"),
                                                requireStr(args, "manufacturer"),
                                                requireStr(args, "registrationNumber"),
                                                requireDecimal(args, "maxTakeoffWeightKg")),
                                        auth.getName())));

        list.add(
                writeTool(
                        "uav_provider_register_equipment",
                        "[Ghi] Đăng ký thiết bị/payload mới cho đội bay đối tác của tài khoản hiện tại.",
                        false,
                        null,
                        schema(
                                Map.of(
                                        "name",
                                        prop("string", "Tên thiết bị/payload"),
                                        "type",
                                        prop(
                                                "string",
                                                "Loại: BATTERY, CAMERA, KV260, SENSOR, ACCESSORY"),
                                        "serialNumber",
                                        prop("string", "Số serial (tùy chọn)"),
                                        "quantity",
                                        prop("integer", "Số lượng (>= 1)")),
                                List.of("name", "type")),
                        (args, auth) ->
                                providerOps.registerProviderEquipment(
                                        new ProviderEquipmentCreateRequest(
                                                requireStr(args, "name"),
                                                requireEnum(EquipmentType.class, args, "type"),
                                                str(args, "serialNumber"),
                                                Math.max(1, intVal(args, "quantity", 1))),
                                        auth.getName())));

        list.add(
                writeTool(
                        "uav_create_training_course",
                        "[Ghi] Tạo mới khóa học / tài liệu SOP đào tạo (kèm nội dung Markdown và checklist thực hành).",
                        false,
                        "USER_PERMISSION_MANAGE",
                        schema(
                                Map.ofEntries(
                                        Map.entry(
                                                "code",
                                                prop(
                                                        "string",
                                                        "Mã khóa học duy nhất (VD: SOP-OPS-01)")),
                                        Map.entry(
                                                "targetPortal",
                                                prop(
                                                        "string",
                                                        "Cổng áp dụng: CUSTOMER, OPERATIONS, ADMIN")),
                                        Map.entry(
                                                "category",
                                                prop(
                                                        "string",
                                                        "Danh mục (VD: SAFETY, FLIGHT_OPS, ONBOARDING)")),
                                        Map.entry(
                                                "level",
                                                prop(
                                                        "string",
                                                        "Cấp độ (VD: BASIC, INTERMEDIATE, ADVANCED)")),
                                        Map.entry(
                                                "estimatedMinutes",
                                                prop(
                                                        "integer",
                                                        "Thời lượng ước tính (phút, >= 1)")),
                                        Map.entry("title", prop("string", "Tiêu đề khóa học")),
                                        Map.entry(
                                                "summary",
                                                prop("string", "Mô tả tóm tắt ngắn gọn")),
                                        Map.entry(
                                                "contentMarkdown",
                                                prop("string", "Nội dung tổng quan dạng Markdown")),
                                        Map.entry(
                                                "isMandatory",
                                                prop("boolean", "true nếu bắt buộc hoàn thành")),
                                        Map.entry(
                                                "checklistSteps",
                                                Map.of(
                                                        "type",
                                                        "array",
                                                        "items",
                                                        Map.of("type", "string"),
                                                        "description",
                                                        "Danh sách các bước kiểm tra thực hành (checklist)"))),
                                List.of(
                                        "code",
                                        "targetPortal",
                                        "category",
                                        "level",
                                        "estimatedMinutes",
                                        "title",
                                        "summary",
                                        "contentMarkdown")),
                        (args, auth) -> {
                            if (training == null) {
                                throw SystemException.serviceUnavailable(
                                        "Dịch vụ đào tạo chưa sẵn sàng.");
                            }
                            return training.createDocument(
                                    UpsertTrainingDocumentRequest.builder()
                                            .code(requireStr(args, "code"))
                                            .targetPortal(requireStr(args, "targetPortal"))
                                            .category(requireStr(args, "category"))
                                            .level(requireStr(args, "level"))
                                            .versionTag(str(args, "versionTag"))
                                            .estimatedMinutes(
                                                    Math.max(
                                                            1,
                                                            intVal(args, "estimatedMinutes", 15)))
                                            .isMandatory(bool(args, "isMandatory"))
                                            .sortOrder(optionalInt(args, "sortOrder"))
                                            .active(true)
                                            .title(requireStr(args, "title"))
                                            .summary(requireStr(args, "summary"))
                                            .contentMarkdown(requireStr(args, "contentMarkdown"))
                                            .checklistSteps(stringList(args, "checklistSteps"))
                                            .build(),
                                    auth);
                        }));

        list.add(
                writeTool(
                        "uav_create_training_lesson",
                        "[Ghi] Thêm bài học mới (ARTICLE Markdown, VIDEO URL hoặc DOCUMENT URL) vào một khóa học có sẵn.",
                        false,
                        "USER_PERMISSION_MANAGE",
                        schema(
                                Map.of(
                                        "courseId",
                                        prop(
                                                "integer",
                                                "ID khóa học (lấy từ uav_list_training_courses hoặc uav_create_training_course)"),
                                        "sectionTitle",
                                        prop("string", "Tên chương / phần (tùy chọn)"),
                                        "title",
                                        prop("string", "Tiêu đề bài học"),
                                        "type",
                                        prop("string", "Loại bài: ARTICLE, VIDEO, DOCUMENT"),
                                        "durationMinutes",
                                        prop("integer", "Thời lượng (phút)"),
                                        "sortOrder",
                                        prop("integer", "Thứ tự bài học (tùy chọn)"),
                                        "bodyMarkdown",
                                        prop(
                                                "string",
                                                "Nội dung Markdown (bắt buộc khi type=ARTICLE)"),
                                        "videoUrl",
                                        prop("string", "Liên kết YouTube/Vimeo (khi type=VIDEO)"),
                                        "documentUrl",
                                        prop(
                                                "string",
                                                "Liên kết Google Docs/Drive (khi type=DOCUMENT)")),
                                List.of("courseId", "title", "type")),
                        (args, auth) -> {
                            if (trainingAdmin == null) {
                                throw SystemException.serviceUnavailable(
                                        "Dịch vụ soạn bài đào tạo chưa sẵn sàng.");
                            }
                            return trainingAdmin.createLesson(
                                    UpsertTrainingLessonRequest.builder()
                                            .courseId(requireLong(args, "courseId"))
                                            .sectionTitle(str(args, "sectionTitle"))
                                            .title(requireStr(args, "title"))
                                            .type(requireStr(args, "type"))
                                            .durationMinutes(optionalInt(args, "durationMinutes"))
                                            .sortOrder(optionalInt(args, "sortOrder"))
                                            .active(true)
                                            .bodyMarkdown(str(args, "bodyMarkdown"))
                                            .videoUrl(str(args, "videoUrl"))
                                            .documentUrl(str(args, "documentUrl"))
                                            .build());
                        }));

        // --- Admin-only write tools ---
        list.add(
                writeTool(
                        "uav_admin_create_service_offering",
                        "[Admin · Ghi] Tạo danh mục dịch vụ bay UAV chuẩn mới trên hệ thống.",
                        true,
                        "MISSION_CONFIRM",
                        schema(
                                Map.of(
                                        "code",
                                        prop("string", "Mã dịch vụ duy nhất (VD: SRV-LIDAR-01)"),
                                        "name",
                                        prop("string", "Tên dịch vụ UAV"),
                                        "description",
                                        prop("string", "Mô tả dịch vụ"),
                                        "defaultDurationMinutes",
                                        prop("integer", "Thời lượng mặc định (phút, >= 1)")),
                                List.of("code", "name", "defaultDurationMinutes")),
                        (args, auth) -> {
                            if (serviceOfferings == null) {
                                throw SystemException.serviceUnavailable(
                                        "Dịch vụ danh mục chưa sẵn sàng.");
                            }
                            return serviceOfferings.create(
                                    new ServiceOfferingRequest(
                                            requireStr(args, "code"),
                                            requireStr(args, "name"),
                                            str(args, "description"),
                                            Math.max(
                                                    1,
                                                    intVal(args, "defaultDurationMinutes", 60))));
                        }));

        list.add(
                writeTool(
                        "uav_admin_reply_support_thread",
                        "[Admin · Ghi] Gửi tin nhắn phản hồi trực tiếp cho hội thoại hỗ trợ khách hàng.",
                        true,
                        "SUPPORT_MANAGE",
                        schema(
                                Map.of(
                                        "threadId",
                                        prop(
                                                "integer",
                                                "ID hội thoại hỗ trợ (lấy từ uav_admin_list_support_threads)"),
                                        "content",
                                        prop("string", "Nội dung câu trả lời gửi tới khách hàng"),
                                        "status",
                                        prop(
                                                "string",
                                                "Trạng thái mới (tùy chọn: OPEN, PENDING, RESOLVED)")),
                                List.of("threadId", "content")),
                        (args, auth) -> {
                            if (support == null) {
                                throw SystemException.serviceUnavailable(
                                        "Dịch vụ hỗ trợ chưa sẵn sàng.");
                            }
                            return support.replyAsAdmin(
                                    requireLong(args, "threadId"),
                                    new SupportAdminReplyRequest(
                                            requireStr(args, "content"), str(args, "status")),
                                    auth);
                        }));

        list.add(
                writeTool(
                        "uav_admin_create_support_quick_reply",
                        "[Admin · Ghi] Tạo mẫu câu trả lời nhanh (Quick Reply) cho đội ngũ hỗ trợ khách hàng.",
                        true,
                        "SUPPORT_MANAGE",
                        schema(
                                Map.of(
                                        "title",
                                        prop("string", "Tên mẫu câu trả lời nhanh"),
                                        "topic",
                                        prop("string", "Chủ đề (VD: BILLING, BOOKING, TECHNICAL)"),
                                        "content",
                                        prop("string", "Nội dung mẫu câu trả lời"),
                                        "sortOrder",
                                        prop("integer", "Thứ tự hiển thị (tùy chọn)")),
                                List.of("title", "content")),
                        (args, auth) -> {
                            if (support == null) {
                                throw SystemException.serviceUnavailable(
                                        "Dịch vụ hỗ trợ chưa sẵn sàng.");
                            }
                            return support.createQuickReply(
                                    new SupportQuickReplyUpsertRequest(
                                            requireStr(args, "title"),
                                            str(args, "topic"),
                                            requireStr(args, "content"),
                                            optionalInt(args, "sortOrder")),
                                    auth);
                        }));

        return List.copyOf(list);
    }

    private static ToolDef readTool(
            String name,
            String description,
            boolean adminOnly,
            String permission,
            Map<String, Object> schema,
            BiFunction<Map<String, Object>, Authentication, Object> handler) {
        return new ToolDef(name, description, adminOnly, false, permission, schema, handler);
    }

    private static ToolDef writeTool(
            String name,
            String description,
            boolean adminOnly,
            String permission,
            Map<String, Object> schema,
            BiFunction<Map<String, Object>, Authentication, Object> handler) {
        return new ToolDef(name, description, adminOnly, true, permission, schema, handler);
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
            Authentication authentication, McpPortalScope portal, ToolDef tool) {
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
                    tool.write() ? AuditAction.CREATE : AuditAction.DOWNLOAD,
                    "MCP_TOOL",
                    tool.name(),
                    "portal=" + portal + ",mode=" + (tool.write() ? "WRITE" : "READ") + keyPart);
        } catch (RuntimeException ex) {
            log.debug("Skipping MCP audit record for {}: {}", tool.name(), ex.getMessage());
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

    private static String requireStr(Map<String, Object> args, String key) {
        String s = str(args, key);
        if (s == null) throw new IllegalArgumentException("Thiếu tham số bắt buộc: " + key);
        return s;
    }

    private static boolean bool(Map<String, Object> args, String key) {
        Object val = args.get(key);
        if (val instanceof Boolean b) return b;
        return val != null && Boolean.parseBoolean(String.valueOf(val));
    }

    private static int intVal(Map<String, Object> args, String key, int fallback) {
        Integer v = optionalInt(args, key);
        return v == null ? fallback : v;
    }

    private static Integer optionalInt(Map<String, Object> args, String key) {
        Object val = args.get(key);
        if (val == null) return null;
        if (val instanceof Number n) return n.intValue();
        if (val instanceof String s && !s.isBlank()) {
            try {
                return Integer.parseInt(s.trim());
            } catch (NumberFormatException ex) {
                throw new IllegalArgumentException("Tham số " + key + " phải là số nguyên hợp lệ.");
            }
        }
        return null;
    }

    private static Double doubleVal(Map<String, Object> args, String key) {
        Object val = args.get(key);
        if (val == null) return null;
        if (val instanceof Number n) return n.doubleValue();
        if (val instanceof String s && !s.isBlank()) {
            try {
                return Double.parseDouble(s.trim());
            } catch (NumberFormatException ex) {
                throw new IllegalArgumentException("Tham số " + key + " phải là số hợp lệ.");
            }
        }
        return null;
    }

    private static BigDecimal decimalVal(Map<String, Object> args, String key) {
        Object val = args.get(key);
        if (val == null) return null;
        if (val instanceof BigDecimal bd) return bd;
        if (val instanceof Number n) return BigDecimal.valueOf(n.doubleValue());
        if (val instanceof String s && !s.isBlank()) {
            try {
                return new BigDecimal(s.trim());
            } catch (NumberFormatException ex) {
                throw new IllegalArgumentException("Tham số " + key + " phải là số hợp lệ.");
            }
        }
        return null;
    }

    private static BigDecimal requireDecimal(Map<String, Object> args, String key) {
        BigDecimal v = decimalVal(args, key);
        if (v == null) throw new IllegalArgumentException("Thiếu tham số bắt buộc: " + key);
        return v;
    }

    private static Long optionalLong(Map<String, Object> args, String key) {
        Object val = args.get(key);
        if (val == null) return null;
        if (val instanceof Number n) return n.longValue();
        if (val instanceof String s && !s.isBlank()) {
            try {
                return Long.parseLong(s.trim());
            } catch (NumberFormatException ex) {
                throw new IllegalArgumentException("Tham số " + key + " phải là số nguyên hợp lệ.");
            }
        }
        return null;
    }

    private static long requireLong(Map<String, Object> args, String key) {
        Long v = optionalLong(args, key);
        if (v == null) throw new IllegalArgumentException("Thiếu tham số bắt buộc: " + key);
        return v;
    }

    /** Stock is counted from this number, so a missing or impossible one is refused, not guessed. */
    private static int requirePositiveInt(Map<String, Object> args, String key) {
        long v = requireLong(args, key);
        if (v < 1 || v > Integer.MAX_VALUE) {
            throw new IllegalArgumentException(
                    "Tham số " + key + " phải là số nguyên từ 1 trở lên.");
        }
        return (int) v;
    }

    private static List<String> stringList(Map<String, Object> args, String key) {
        Object val = args.get(key);
        if (!(val instanceof List<?> raw)) return List.of();
        List<String> out = new ArrayList<>();
        for (Object item : raw) {
            if (item != null && !String.valueOf(item).trim().isEmpty()) {
                out.add(String.valueOf(item).trim());
            }
        }
        return out;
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

    private static <E extends Enum<E>> E requireEnum(
            Class<E> type, Map<String, Object> args, String key) {
        E parsed = parseEnum(type, str(args, key));
        if (parsed == null) throw new IllegalArgumentException("Thiếu tham số bắt buộc: " + key);
        return parsed;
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
        private final boolean write;
        private final String permission;
        private final Map<String, Object> schema;
        private final BiFunction<Map<String, Object>, Authentication, Object> handler;

        ToolDef(
                String name,
                String description,
                boolean adminOnly,
                boolean write,
                String permission,
                Map<String, Object> schema,
                BiFunction<Map<String, Object>, Authentication, Object> handler) {
            this.name = name;
            this.description = description;
            this.adminOnly = adminOnly;
            this.write = write;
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

        boolean write() {
            return write;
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
