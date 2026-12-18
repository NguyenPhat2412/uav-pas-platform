package com.uav.platform.entity;

import com.uav.platform.enums.McpPortalScope;

import jakarta.persistence.*;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * User-scoped personal API key for external MCP clients (e.g. Claude Desktop). Only the SHA-256
 * digest of the secret is persisted; permissions are always resolved dynamically from the owning
 * user's live RBAC grants and the key's portal scope.
 */
@Entity
@Table(name = "mcp_api_keys")
@Getter
@Setter
@NoArgsConstructor
public class McpApiKey {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 120)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private McpPortalScope portal;

    @Column(name = "key_prefix", nullable = false, length = 20)
    private String keyPrefix;

    @Column(name = "key_hash", nullable = false, unique = true, length = 64)
    private String keyHash;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String scopes;

    /** Optional comma-separated allowlist of MCP tool names; null/blank permits all user-authorized tools. */
    @Column(name = "allowed_tools", columnDefinition = "TEXT")
    private String allowedTools;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "last_used_at")
    private LocalDateTime lastUsedAt;

    @Column(name = "expires_at")
    private LocalDateTime expiresAt;

    @Column(name = "revoked_at")
    private LocalDateTime revokedAt;

    @PrePersist
    void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
    }
}
