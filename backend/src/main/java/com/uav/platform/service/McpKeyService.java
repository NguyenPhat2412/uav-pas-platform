package com.uav.platform.service;

import com.uav.platform.dto.record.McpPrincipal;
import com.uav.platform.dto.request.CreateMcpKeyRequest;
import com.uav.platform.dto.request.UpdateMcpAdminConfigRequest;
import com.uav.platform.dto.response.CreatedMcpKeyResponse;
import com.uav.platform.dto.response.McpKeyResponse;
import com.uav.platform.enums.McpPortalScope;

import org.springframework.security.core.Authentication;

import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Manages user-scoped MCP personal API keys and system-wide MCP switches. */
public interface McpKeyService {
    List<McpKeyResponse> listMyKeys(McpPortalScope portal, Authentication authentication);

    List<McpKeyResponse> listAllKeysForAdmin(Authentication authentication);

    CreatedMcpKeyResponse createKey(
            CreateMcpKeyRequest request, String baseUrl, Authentication authentication);

    McpKeyResponse revokeKey(Long id, Authentication authentication);

    Optional<McpPrincipal> authenticate(String rawKey);

    boolean isMcpEnabled();

    boolean isPortalEnabled(McpPortalScope portal);

    Set<String> disabledTools();

    void updateAdminConfig(UpdateMcpAdminConfigRequest request, Authentication authentication);
}
