package com.uav.platform.security;

import static com.uav.platform.common.constant.SecurityConstants.AUTHORIZATION_HEADER;
import static com.uav.platform.common.constant.SecurityConstants.BEARER_PREFIX;

import com.uav.platform.config.ApiRoutes;
import com.uav.platform.dto.record.McpPrincipal;
import com.uav.platform.service.McpKeyService;
import com.uav.platform.service.impl.McpKeyOperations;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Optional;

/**
 * Authenticates external MCP clients carrying {@code Authorization: Bearer uav_mcp_...}.
 *
 * <p>An MCP API key may ONLY reach {@code /api/v1/mcp}: any attempt to call regular REST endpoints
 * (or MCP key management endpoints) with an MCP key is rejected with 403, and browser cookies are
 * masked so sessions can never mix with MCP credentials.
 */
public class McpKeyAuthenticationFilter extends OncePerRequestFilter {

    private final ObjectProvider<McpKeyService> mcpKeyService;

    public McpKeyAuthenticationFilter(ObjectProvider<McpKeyService> mcpKeyService) {
        this.mcpKeyService = mcpKeyService;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String rawToken = extractMcpBearer(request);
        if (rawToken == null) {
            chain.doFilter(request, response);
            return;
        }
        String path = pathWithinApplication(request);
        if (!ApiRoutes.Mcp.FULL_ENDPOINT.equals(path)) {
            reject(response, HttpServletResponse.SC_FORBIDDEN, "MCP_KEY_FORBIDDEN");
            return;
        }
        McpKeyService service = mcpKeyService.getIfAvailable();
        Optional<McpPrincipal> principal =
                service == null ? Optional.empty() : service.authenticate(rawToken);
        if (principal.isEmpty()) {
            reject(response, HttpServletResponse.SC_UNAUTHORIZED, "MCP_KEY_INVALID");
            return;
        }
        McpPrincipal mcp = principal.get();
        List<SimpleGrantedAuthority> authorities =
                mcp.role() != null
                        ? List.of(new SimpleGrantedAuthority(mcp.role().name()))
                        : List.of();
        UsernamePasswordAuthenticationToken auth =
                new UsernamePasswordAuthenticationToken(mcp.username(), null, authorities);
        auth.setDetails(mcp);
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        try {
            chain.doFilter(new McpOnlyRequest(request), response);
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    private static String extractMcpBearer(HttpServletRequest request) {
        String header = request.getHeader(AUTHORIZATION_HEADER);
        if (!StringUtils.hasText(header)) return null;
        String trimmed = header.trim();
        if (!trimmed.regionMatches(true, 0, BEARER_PREFIX, 0, BEARER_PREFIX.length())) {
            return null;
        }
        String token = trimmed.substring(BEARER_PREFIX.length()).trim();
        return McpKeyOperations.isMcpKeyCandidate(token) ? token : null;
    }

    private static String pathWithinApplication(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String context = request.getContextPath();
        if (context != null && !context.isEmpty() && uri.startsWith(context)) {
            uri = uri.substring(context.length());
        }
        return uri;
    }

    private static void reject(HttpServletResponse response, int status, String code)
            throws IOException {
        SecurityContextHolder.clearContext();
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setHeader("Cache-Control", "no-store");
        String error = status == HttpServletResponse.SC_UNAUTHORIZED ? "Unauthorized" : "Forbidden";
        response.getWriter()
                .write(
                        "{\"status\":"
                                + status
                                + ",\"error\":\""
                                + error
                                + "\",\"code\":\""
                                + code
                                + "\"}");
    }

    /** Hides browser cookies and Authorization header from JwtAuthenticationFilter downstream. */
    private static final class McpOnlyRequest extends HttpServletRequestWrapper {
        McpOnlyRequest(HttpServletRequest request) {
            super(request);
        }

        @Override
        public Cookie[] getCookies() {
            return null;
        }

        @Override
        public String getHeader(String name) {
            if (AUTHORIZATION_HEADER.equalsIgnoreCase(name)) return null;
            return super.getHeader(name);
        }
    }
}
