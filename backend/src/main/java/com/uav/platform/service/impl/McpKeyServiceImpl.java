package com.uav.platform.service.impl;

import com.uav.platform.dao.IMcpApiKeyDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.record.McpPrincipal;
import com.uav.platform.dto.request.CreateMcpKeyRequest;
import com.uav.platform.dto.response.CreatedMcpKeyResponse;
import com.uav.platform.dto.response.McpKeyResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.McpApiKey;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.DeviceKeyStatus;
import com.uav.platform.enums.McpPortalScope;
import com.uav.platform.enums.UserRole;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.McpKeyService;

import lombok.RequiredArgsConstructor;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service("mcpKeyService")
@RequiredArgsConstructor
public class McpKeyServiceImpl implements McpKeyService {
    static final Duration TOUCH_INTERVAL = Duration.ofMinutes(1);
    private static final int MAX_ACTIVE_KEYS_PER_USER_PORTAL = 10;

    private final IMcpApiKeyDao keys;
    private final IUserDao users;
    private final AuditLogService audit;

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
        return found.stream().map(k -> toResponse(k, now)).toList();
    }

    @Override
    @Transactional
    public CreatedMcpKeyResponse createKey(
            CreateMcpKeyRequest request, Authentication authentication) {
        AppUser user = requireCurrentUser(authentication);
        enforcePortalEligibility(user, request.portal());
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
                                now,
                                expiresAt));
        audit.record(
                user.getId(),
                user.getUsername(),
                AuditAction.CREATE,
                "MCP_API_KEY",
                saved.getId().toString(),
                "portal=" + saved.getPortal() + ",prefix=" + saved.getKeyPrefix());
        return new CreatedMcpKeyResponse(toResponse(saved, now), secret);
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
        return toResponse(key, now);
    }

    @Override
    @Transactional
    public Optional<McpPrincipal> authenticate(String rawKey) {
        if (!McpKeyOperations.wellFormed(rawKey)) return Optional.empty();
        String hash = McpKeyOperations.sha256Hex(rawKey);
        Optional<McpApiKey> found = keys.findByKeyHash(hash);
        if (found.isEmpty()) return Optional.empty();
        McpApiKey key = found.get();
        if (!McpKeyOperations.hashesEqual(key.getKeyHash(), hash)) return Optional.empty();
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
                        parseScopes(key.getScopes())));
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

    private static Set<String> parseScopes(String raw) {
        if (raw == null || raw.isBlank()) return Set.of(McpKeyOperations.SCOPE_READ);
        return Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toUnmodifiableSet());
    }

    private static McpKeyResponse toResponse(McpApiKey key, LocalDateTime now) {
        return new McpKeyResponse(
                key.getId(),
                key.getName(),
                key.getPortal(),
                key.getKeyPrefix(),
                key.getScopes(),
                McpKeyOperations.status(key, now),
                key.getCreatedAt(),
                key.getLastUsedAt(),
                key.getExpiresAt(),
                key.getRevokedAt());
    }
}
