package com.uav.platform.rest;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.uav.platform.config.ApiRoutes;
import com.uav.platform.dto.record.McpPrincipal;
import com.uav.platform.dto.response.McpRpcResponse;
import com.uav.platform.enums.McpPortalScope;
import com.uav.platform.enums.UserRole;
import com.uav.platform.security.JwtTokenProvider;
import com.uav.platform.security.SecurityConfig;
import com.uav.platform.service.DeviceKeyService;
import com.uav.platform.service.McpKeyService;
import com.uav.platform.service.McpProtocolService;
import com.uav.platform.service.impl.McpKeyOperations;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Map;
import java.util.Optional;
import java.util.Set;

/** HTTP-layer security rules for /api/v1/mcp through the real SecurityConfig filter chain. */
@WebMvcTest(controllers = McpController.class)
@Import(SecurityConfig.class)
class McpSecurityWebTest {

    @Autowired private MockMvc mvc;

    @MockitoBean private McpProtocolService protocol;
    @MockitoBean private McpKeyService mcpKeys;
    @MockitoBean private DeviceKeyService deviceKeys;
    @MockitoBean private JwtTokenProvider jwtTokenProvider;

    @Test
    void validMcpBearerKeyAuthenticatesOnlyMcpEndpoint() throws Exception {
        String key = McpKeyOperations.generate();
        when(mcpKeys.authenticate(key))
                .thenReturn(
                        Optional.of(
                                new McpPrincipal(
                                        1L,
                                        10L,
                                        "ops_lead",
                                        UserRole.ROLE_COMMANDER,
                                        McpPortalScope.OPERATIONS,
                                        Set.of("MCP_READ"))));
        when(protocol.handleMessage(any(), any())).thenReturn(McpRpcResponse.ok(1, Map.of()));

        mvc.perform(
                        post(ApiRoutes.Mcp.FULL_ENDPOINT)
                                .header("Authorization", "Bearer " + key)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"ping\"}"))
                .andExpect(status().isOk())
                .andExpect(header().exists("Mcp-Session-Id"))
                .andExpect(jsonPath("$.jsonrpc").value("2.0"));

        // 1-click tokenized connect URL works directly without Authorization header
        mvc.perform(
                        post(ApiRoutes.Mcp.FULL_CONNECT_PREFIX + key)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"ping\"}"))
                .andExpect(status().isOk())
                .andExpect(header().exists("Mcp-Session-Id"))
                .andExpect(jsonPath("$.jsonrpc").value("2.0"));

        // MCP keys must NEVER be allowed to access key management or other REST APIs.
        mvc.perform(get(ApiRoutes.Mcp.FULL_KEYS).header("Authorization", "Bearer " + key))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("MCP_KEY_FORBIDDEN"));
    }

    @Test
    void invalidMcpKeyIsUnauthorizedAndGetReturnsMethodNotAllowed() throws Exception {
        String badKey = McpKeyOperations.generate();
        when(mcpKeys.authenticate(badKey)).thenReturn(Optional.empty());

        mvc.perform(
                        post(ApiRoutes.Mcp.FULL_ENDPOINT)
                                .header("Authorization", "Bearer " + badKey)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"ping\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("MCP_KEY_INVALID"));

        String goodKey = McpKeyOperations.generate();
        when(mcpKeys.authenticate(goodKey))
                .thenReturn(
                        Optional.of(
                                new McpPrincipal(
                                        2L,
                                        1L,
                                        "admin",
                                        UserRole.ROLE_ADMIN,
                                        McpPortalScope.ADMIN,
                                        Set.of("MCP_READ"))));
        mvc.perform(get(ApiRoutes.Mcp.FULL_ENDPOINT).header("Authorization", "Bearer " + goodKey))
                .andExpect(status().isMethodNotAllowed());
    }
}
