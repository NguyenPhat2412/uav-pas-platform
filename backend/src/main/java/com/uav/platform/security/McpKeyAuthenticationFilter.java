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
 * Authenticates external MCP clients carrying either:
 *
 * <ul>
 *   <li>{@code Authorization: Bearer uav_mcp_...} on {@code /api/v1/mcp}, or
 *   <li>a 1-click tokenized URL {@code /api/v1/mcp/connect/uav_mcp_...} for Claude Custom
 *       Connectors.
 * </ul>
 *
 * <p>An MCP API key may ONLY reach the MCP protocol endpoint; attempts to call any other REST route
 * are rejected with 403, and browser cookies are hidden so sessions can never mix with MCP keys.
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
        String path = pathWithinApplication(request);
        String bearerToken = extractMcpBearer(request);
        String pathToken = extractPathToken(path);

        if (bearerToken == null && pathToken == null) {
            chain.doFilter(request, response);
            return;
        }
        boolean allowedPath = ApiRoutes.Mcp.FULL_ENDPOINT.equals(path) || pathToken != null;
        if (!allowedPath) {
            reject(response, HttpServletResponse.SC_FORBIDDEN, "MCP_KEY_FORBIDDEN");
            return;
        }
        String rawToken = pathToken != null ? pathToken : bearerToken;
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

    private static String extractPathToken(String path) {
        if (path == null || !path.startsWith(ApiRoutes.Mcp.FULL_CONNECT_PREFIX)) {
            return null;
        }
        String token = path.substring(ApiRoutes.Mcp.FULL_CONNECT_PREFIX.length()).trim();
        if (token.isEmpty() || token.contains("/")) {
            return null;
        }
        return token;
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
