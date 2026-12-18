package com.uav.platform.service.impl;

import com.uav.platform.config.ApiRoutes;
import com.uav.platform.dao.IMcpApiKeyDao;
import com.uav.platform.dao.ISystemConfigurationDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.record.McpPrincipal;
import com.uav.platform.dto.request.CreateMcpKeyRequest;
import com.uav.platform.dto.request.UpdateMcpAdminConfigRequest;
import com.uav.platform.dto.response.CreatedMcpKeyResponse;
import com.uav.platform.dto.response.McpKeyResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.McpApiKey;
import com.uav.platform.entity.SystemConfiguration;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.DeviceKeyStatus;
import com.uav.platform.enums.McpPortalScope;
import com.uav.platform.enums.SettingValueType;
import com.uav.platform.enums.UserRole;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.McpKeyService;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service("mcpKeyService")
public class McpKeyServiceImpl implements McpKeyService {
    static final Duration TOUCH_INTERVAL = Duration.ofMinutes(1);
    private static final int MAX_ACTIVE_KEYS_PER_USER_PORTAL = 10;

    public static final String KEY_MCP_ENABLED = "mcp.enabled";
    public static final String KEY_ADMIN_ENABLED = "mcp.admin.enabled";
    public static final String KEY_OPERATIONS_ENABLED = "mcp.operations.enabled";
    public static final String KEY_DISABLED_TOOLS = "mcp.disabled_tools";

    private final IMcpApiKeyDao keys;
    private final IUserDao users;
    private final AuditLogService audit;
    private final ISystemConfigurationDao settings;

    public McpKeyServiceImpl(IMcpApiKeyDao keys, IUserDao users, AuditLogService audit) {
        this(keys, users, audit, null);
    }

    @Autowired
    public McpKeyServiceImpl(
            IMcpApiKeyDao keys,
            IUserDao users,
            AuditLogService audit,
            @Autowired(required = false) ISystemConfigurationDao settings) {
        this.keys = keys;
        this.users = users;
        this.audit = audit;
        this.settings = settings;
    }

    @Override
    @Transactional(readOnly = true)
    public List<McpKeyResponse> listMyKeys(McpPortalScope portal, Authentication authentication) {
        AppUser user = requireCurrentUser(authentication);
        enforcePortalEligibility(user, portal);
        LocalDateTime now = LocalDateTime.now();
        List<McpApiKey> found =
                portal == null
                        ? keys.findByUserIdOrderByCreatedAtDescIdDesc(user.getId())
                        : keys.findByUserIdAndPortalOrderByCreatedAtDescIdDesc(
                                user.getId(), portal);
        return found.stream().map(k -> toResponse(k, user.getUsername(), now)).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<McpKeyResponse> listAllKeysForAdmin(Authentication authentication) {
        AppUser admin = requireCurrentUser(authentication);
        if (admin.getRole() != UserRole.ROLE_ADMIN) {
            throw SystemException.forbidden(
                    "Chỉ Quản trị hệ thống mới được xem toàn bộ khóa MCP.", "MCP_ADMIN_FORBIDDEN");
        }
        LocalDateTime now = LocalDateTime.now();
        List<McpApiKey> all = keys.findAllByOrderByCreatedAtDescIdDesc();
        Map<Long, String> usernames = new HashMap<>();
        for (McpApiKey k : all) {
            usernames.computeIfAbsent(
                    k.getUserId(),
                    uid -> users.findById(uid).map(AppUser::getUsername).orElse("user#" + uid));
        }
        return all.stream()
                .map(k -> toResponse(k, usernames.getOrDefault(k.getUserId(), ""), now))
                .toList();
    }

    @Override
    @Transactional
    public CreatedMcpKeyResponse createKey(
            CreateMcpKeyRequest request, String baseUrl, Authentication authentication) {
        AppUser user = requireCurrentUser(authentication);
        enforcePortalEligibility(user, request.portal());
        if (!isMcpEnabled() || !isPortalEnabled(request.portal())) {
            throw SystemException.forbidden(
                    "Kết nối MCP hiện đang bị quản trị viên tạm tắt cho cổng này.",
                    "MCP_PORTAL_DISABLED");
        }
        LocalDateTime now = LocalDateTime.now();
        long activeCount =
                keys
                        .findByUserIdAndPortalOrderByCreatedAtDescIdDesc(
                                user.getId(), request.portal())
                        .stream()
                        .filter(k -> McpKeyOperations.status(k, now) == DeviceKeyStatus.ACTIVE)
                        .count();
        if (activeCount >= MAX_ACTIVE_KEYS_PER_USER_PORTAL) {
            throw SystemException.badRequest(
                    "Bạn đã đạt giới hạn 10 khóa MCP đang hoạt động cho cổng này. Hãy thu hồi khóa cũ trước.",
                    "MCP_KEY_LIMIT_REACHED");
        }
        LocalDateTime expiresAt =
                request.expiresInDays() == null ? null : now.plusDays(request.expiresInDays());
        String serializedTools = serializeToolList(request.allowedTools());
        String secret = McpKeyOperations.generate();
        McpApiKey saved =
                keys.save(
                        McpKeyOperations.create(
                                user.getId(),
                                request.name().trim(),
                                request.portal(),
                                McpKeyOperations.visiblePrefix(secret),
                                McpKeyOperations.sha256Hex(secret),
                                McpKeyOperations.SCOPE_READ,
                                serializedTools,
                                now,
                                expiresAt));
        audit.record(
                user.getId(),
                user.getUsername(),
                AuditAction.CREATE,
                "MCP_API_KEY",
                saved.getId().toString(),
                "portal="
                        + saved.getPortal()
                        + ",prefix="
                        + saved.getKeyPrefix()
                        + ",tools="
                        + (serializedTools == null ? "ALL" : serializedTools));
        String connectUrl = buildConnectUrl(baseUrl, secret);
        return new CreatedMcpKeyResponse(
                toResponse(saved, user.getUsername(), now), secret, connectUrl);
    }

    @Override
    @Transactional
    public McpKeyResponse revokeKey(Long id, Authentication authentication) {
        AppUser user = requireCurrentUser(authentication);
        McpApiKey key =
                keys.findById(id)
                        .orElseThrow(
                                () ->
                                        SystemException.notFound(
                                                "Không tìm thấy khóa MCP.", "MCP_KEY_NOT_FOUND"));
        boolean isOwner = key.getUserId().equals(user.getId());
        boolean isAdmin = user.getRole() == UserRole.ROLE_ADMIN;
        if (!isOwner && !isAdmin) {
            throw SystemException.forbidden(
                    "Bạn không có quyền thu hồi khóa MCP này.", "MCP_KEY_FORBIDDEN");
        }
        LocalDateTime now = LocalDateTime.now();
        if (key.getRevokedAt() == null) {
            key.setRevokedAt(now);
            keys.save(key);
            audit.record(
                    user.getId(),
                    user.getUsername(),
                    AuditAction.REVOKE,
                    "MCP_API_KEY",
                    key.getId().toString(),
                    "portal=" + key.getPortal() + ",prefix=" + key.getKeyPrefix());
        }
        String ownerName =
                isOwner
                        ? user.getUsername()
                        : users.findById(key.getUserId())
                                .map(AppUser::getUsername)
                                .orElse("user#" + key.getUserId());
        return toResponse(key, ownerName, now);
    }

    @Override
    @Transactional
    public Optional<McpPrincipal> authenticate(String rawKey) {
        if (!McpKeyOperations.wellFormed(rawKey)) return Optional.empty();
        if (!isMcpEnabled()) return Optional.empty();
        String hash = McpKeyOperations.sha256Hex(rawKey);
        Optional<McpApiKey> found = keys.findByKeyHash(hash);
        if (found.isEmpty()) return Optional.empty();
        McpApiKey key = found.get();
        if (!McpKeyOperations.hashesEqual(key.getKeyHash(), hash)) return Optional.empty();
        if (!isPortalEnabled(key.getPortal())) return Optional.empty();
        LocalDateTime now = LocalDateTime.now();
        if (McpKeyOperations.status(key, now) != DeviceKeyStatus.ACTIVE) return Optional.empty();

        AppUser owner = users.findById(key.getUserId()).orElse(null);
        if (owner == null
                || !UserAccountServiceImpl.isEnabled(owner)
                || !UserAccountServiceImpl.isAccountNonLocked(owner)) {
            return Optional.empty();
        }
        if (key.getPortal() == McpPortalScope.ADMIN && owner.getRole() != UserRole.ROLE_ADMIN) {
            return Optional.empty();
        }
        keys.touch(key.getId(), now, now.minus(TOUCH_INTERVAL));
        return Optional.of(
                new McpPrincipal(
                        key.getId(),
                        owner.getId(),
                        owner.getUsername(),
                        owner.getRole(),
                        key.getPortal(),
                        parseCsvSet(key.getScopes(), McpKeyOperations.SCOPE_READ),
                        parseCsvSet(key.getAllowedTools(), null)));
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isMcpEnabled() {
        return readBool(KEY_MCP_ENABLED, true);
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isPortalEnabled(McpPortalScope portal) {
        if (portal == McpPortalScope.ADMIN) return readBool(KEY_ADMIN_ENABLED, true);
        return readBool(KEY_OPERATIONS_ENABLED, true);
    }

    @Override
    @Transactional(readOnly = true)
    public Set<String> disabledTools() {
        return parseCsvSet(readSetting(KEY_DISABLED_TOOLS, ""), null);
    }

    @Override
    @Transactional
    public void updateAdminConfig(
            UpdateMcpAdminConfigRequest request, Authentication authentication) {
        AppUser admin = requireCurrentUser(authentication);
        if (admin.getRole() != UserRole.ROLE_ADMIN) {
            throw SystemException.forbidden(
                    "Chỉ Quản trị hệ thống mới được cấu hình MCP.", "MCP_ADMIN_FORBIDDEN");
        }
        String disabledCsv = serializeToolList(request.disabledTools());
        upsertSetting(
                KEY_MCP_ENABLED,
                String.valueOf(request.enabled()),
                SettingValueType.BOOLEAN,
                "Bật hoặc tắt máy chủ MCP toàn hệ thống",
                admin.getUsername());
        upsertSetting(
                KEY_ADMIN_ENABLED,
                String.valueOf(request.adminEnabled()),
                SettingValueType.BOOLEAN,
                "Cho phép kết nối MCP ở cổng Quản trị",
                admin.getUsername());
        upsertSetting(
                KEY_OPERATIONS_ENABLED,
                String.valueOf(request.operationsEnabled()),
                SettingValueType.BOOLEAN,
                "Cho phép kết nối MCP ở cổng Vận hành",
                admin.getUsername());
        upsertSetting(
                KEY_DISABLED_TOOLS,
                disabledCsv == null ? "" : disabledCsv,
                SettingValueType.STRING,
                "Danh sách công cụ MCP bị tạm tắt",
                admin.getUsername());
        audit.record(
                admin.getId(),
                admin.getUsername(),
                AuditAction.UPDATE,
                "MCP_CONFIG",
                "SYSTEM",
                "enabled="
                        + request.enabled()
                        + ",admin="
                        + request.adminEnabled()
                        + ",ops="
                        + request.operationsEnabled()
                        + ",disabled="
                        + (disabledCsv == null ? "NONE" : disabledCsv));
    }

    private boolean readBool(String key, boolean fallback) {
        String val = readSetting(key, String.valueOf(fallback));
        return Boolean.parseBoolean(val.trim());
    }

    private String readSetting(String key, String fallback) {
        if (settings == null) return fallback;
        try {
            return settings.findByConfigKey(key)
                    .map(SystemConfiguration::getConfigValue)
                    .orElse(fallback);
        } catch (RuntimeException ex) {
            return fallback;
        }
    }

    private void upsertSetting(
            String key, String value, SettingValueType type, String description, String actor) {
        if (settings == null) return;
        SystemConfiguration cfg =
                settings.findByConfigKey(key)
                        .orElseGet(
                                () -> {
                                    SystemConfiguration fresh = new SystemConfiguration();
                                    fresh.setConfigKey(key);
                                    fresh.setCategory("INTEGRATION");
                                    fresh.setDescription(description);
                                    fresh.setValueType(type);
                                    fresh.setPublicSetting(false);
                                    return fresh;
                                });
        cfg.setConfigValue(value);
        cfg.setUpdatedBy(actor);
        settings.save(cfg);
    }

    private AppUser requireCurrentUser(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            throw SystemException.unauthorized("Vui lòng đăng nhập.");
        }
        return users.findByUsername(authentication.getName())
                .orElseThrow(() -> SystemException.unauthorized("Không tìm thấy tài khoản."));
    }

    private void enforcePortalEligibility(AppUser user, McpPortalScope portal) {
        if (portal == McpPortalScope.ADMIN && user.getRole() != UserRole.ROLE_ADMIN) {
            throw SystemException.forbidden(
                    "Chỉ tài khoản Quản trị hệ thống mới được quản lý khóa MCP cổng Admin.",
                    "MCP_ADMIN_FORBIDDEN");
        }
    }

    private static String buildConnectUrl(String baseUrl, String secret) {
        String cleanBase = baseUrl == null ? "" : baseUrl.replaceAll("/+$", "");
        return cleanBase + ApiRoutes.Mcp.FULL_CONNECT_PREFIX + secret;
    }

    private static String serializeToolList(List<String> tools) {
        if (tools == null || tools.isEmpty()) return null;
        Set<String> clean = new LinkedHashSet<>();
        for (String t : tools) {
            if (StringUtils.hasText(t)) clean.add(t.trim());
        }
        return clean.isEmpty() ? null : String.join(",", clean);
    }

    private static Set<String> parseCsvSet(String raw, String defaultSingle) {
        if (!StringUtils.hasText(raw)) {
            return defaultSingle == null ? Set.of() : Set.of(defaultSingle);
        }
        return Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toUnmodifiableSet());
    }

    private static List<String> parseCsvList(String raw) {
        if (!StringUtils.hasText(raw)) return List.of();
        return Arrays.stream(raw.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    private static McpKeyResponse toResponse(
            McpApiKey key, String ownerUsername, LocalDateTime now) {
        return new McpKeyResponse(
                key.getId(),
                key.getName(),
                ownerUsername,
                key.getPortal(),
                key.getKeyPrefix(),
                key.getScopes(),
                parseCsvList(key.getAllowedTools()),
                McpKeyOperations.status(key, now),
                key.getCreatedAt(),
                key.getLastUsedAt(),
                key.getExpiresAt(),
                key.getRevokedAt());
    }
}
