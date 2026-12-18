package com.uav.platform.service;

import com.uav.platform.dto.record.McpPrincipal;
import com.uav.platform.dto.request.CreateMcpKeyRequest;
import com.uav.platform.dto.response.CreatedMcpKeyResponse;
import com.uav.platform.dto.response.McpKeyResponse;
import com.uav.platform.enums.McpPortalScope;

import org.springframework.security.core.Authentication;

import java.util.List;
import java.util.Optional;

/** Manages user-scoped personal API keys for external MCP clients (e.g. Claude Desktop). */
public interface McpKeyService {
    List<McpKeyResponse> listMyKeys(McpPortalScope portal, Authentication authentication);

    CreatedMcpKeyResponse createKey(CreateMcpKeyRequest request, Authentication authentication);

    McpKeyResponse revokeKey(Long id, Authentication authentication);

    Optional<McpPrincipal> authenticate(String rawKey);
}
