package com.uav.platform.service.impl;

import com.uav.platform.common.util.Hashing;
import com.uav.platform.common.util.SecureTokens;
import com.uav.platform.entity.McpApiKey;
import com.uav.platform.enums.DeviceKeyStatus;
import com.uav.platform.enums.McpPortalScope;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;

/** Key material rules for MCP personal API keys: generation, hashing and status evaluation. */
public final class McpKeyOperations {
    public static final String KEY_PREFIX = "uav_mcp_";
    public static final String SCOPE_READ = "MCP_READ";

    /** 32 random bytes, base64url without padding (43 characters). */
    static final int RANDOM_BYTES = 32;

    static final int ENCODED_LENGTH = 43;
    static final int VISIBLE_PREFIX = 8;

    private McpKeyOperations() {}

    public static String generate() {
        return KEY_PREFIX + SecureTokens.base64Url(RANDOM_BYTES);
    }

    /** Fast shape check so non-MCP Bearer tokens (JWTs, etc.) never hit the MCP key table. */
    public static boolean isMcpKeyCandidate(String token) {
        return token != null && token.startsWith(KEY_PREFIX);
    }

    public static boolean wellFormed(String key) {
        if (key == null || key.length() != KEY_PREFIX.length() + ENCODED_LENGTH) return false;
        if (!key.startsWith(KEY_PREFIX)) return false;
        for (int i = KEY_PREFIX.length(); i < key.length(); i++) {
            char c = key.charAt(i);
            if (!(Character.isLetterOrDigit(c) && c < 128) && c != '-' && c != '_') return false;
        }
        return true;
    }

    /** Non-secret fragment displayed in lists: uav_mcp_ + first 8 random chars. */
    public static String visiblePrefix(String key) {
        return KEY_PREFIX
                + key.substring(KEY_PREFIX.length(), KEY_PREFIX.length() + VISIBLE_PREFIX);
    }

    public static String sha256Hex(String key) {
        return Hashing.sha256Hex(key);
    }

    public static boolean hashesEqual(String a, String b) {
        if (a == null || b == null) return false;
        return MessageDigest.isEqual(
                a.getBytes(StandardCharsets.US_ASCII), b.getBytes(StandardCharsets.US_ASCII));
    }

    public static DeviceKeyStatus status(McpApiKey key, LocalDateTime now) {
        if (key.getRevokedAt() != null) return DeviceKeyStatus.REVOKED;
        if (key.getExpiresAt() != null && !key.getExpiresAt().isAfter(now))
            return DeviceKeyStatus.EXPIRED;
        return DeviceKeyStatus.ACTIVE;
    }

    static McpApiKey create(
            Long userId,
            String name,
            McpPortalScope portal,
            String keyPrefix,
            String keyHash,
            String scopes,
            String allowedTools,
            LocalDateTime createdAt,
            LocalDateTime expiresAt) {
        McpApiKey k = new McpApiKey();
        k.setUserId(userId);
        k.setName(name);
        k.setPortal(portal);
        k.setKeyPrefix(keyPrefix);
        k.setKeyHash(keyHash);
        k.setScopes(scopes);
        k.setAllowedTools(allowedTools);
        k.setCreatedAt(createdAt);
        k.setExpiresAt(expiresAt);
        return k;
    }
}
