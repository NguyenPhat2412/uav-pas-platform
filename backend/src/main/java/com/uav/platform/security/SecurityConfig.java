package com.uav.platform.security;

import static com.uav.platform.common.constant.SecurityConstants.AUTHORIZATION_HEADER;
import static com.uav.platform.common.constant.SecurityConstants.BEARER_PREFIX;

import com.uav.platform.config.ApiRoutes;
import com.uav.platform.service.DeviceKeyService;
import com.uav.platform.service.McpKeyService;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletResponse;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.csrf.XorCsrfTokenRequestAttributeHandler;
import org.springframework.util.StringUtils;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    /** Unauthenticated read of public settings (contact details) for the marketing site. */
    public static final String PUBLIC_SITE_INFO = "/api/v1/public/site-info";

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final ObjectProvider<DeviceKeyService> deviceKeyService;
    private final ObjectProvider<McpKeyService> mcpKeyService;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    // java:S3330: OWASP double-submit CSRF cookie (XSRF-TOKEN) must be JS-readable (HttpOnly=false)
    // so the SPA can echo it in X-XSRF-TOKEN; auth JWT cookies remain strictly HttpOnly=true.
    // java:S4502: CSRF exemptions apply strictly to stateless public auth/webhook/device/Bearer
    // endpoints that are immune to ambient cookie CSRF; cookie-authenticated browser mutations
    // enforce X-XSRF-TOKEN validation.
    @Bean
    @SuppressWarnings({"java:S3330", "java:S4502"})
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            @Value("${app.cookie.domain:}") String cookieDomain,
            @Value("${app.cookie.secure:false}") boolean cookieSecure,
            @Value("${app.cookie.same-site:Lax}") String cookieSameSite)
            throws Exception {
        CookieCsrfTokenRepository csrfRepository = CookieCsrfTokenRepository.withHttpOnlyFalse();
        csrfRepository.setCookieCustomizer(
                builder -> {
                    builder.path("/");
                    builder.secure(cookieSecure);
                    if (StringUtils.hasText(cookieSameSite)) {
                        builder.sameSite(cookieSameSite.trim());
                    }
                    if (StringUtils.hasText(cookieDomain)) {
                        builder.domain(cookieDomain.trim());
                    }
                });
        XorCsrfTokenRequestAttributeHandler maskedHandler =
                new XorCsrfTokenRequestAttributeHandler();
        maskedHandler.setCsrfRequestAttributeName(null);
        var csrfHandler =
                new org.springframework.security.web.csrf.CsrfTokenRequestHandler() {
                    @Override
                    public void handle(
                            jakarta.servlet.http.HttpServletRequest request,
                            jakarta.servlet.http.HttpServletResponse response,
                            java.util.function.Supplier<
                                            org.springframework.security.web.csrf.CsrfToken>
                                    token) {
                        maskedHandler.handle(request, response, token);
                    }

                    @Override
                    public String resolveCsrfTokenValue(
                            jakarta.servlet.http.HttpServletRequest request,
                            org.springframework.security.web.csrf.CsrfToken token) {
                        // Preserve the raw cookie/header contract and masked form-token support.
                        return StringUtils.hasText(request.getHeader(token.getHeaderName()))
                                ? request.getHeader(token.getHeaderName())
                                : maskedHandler.resolveCsrfTokenValue(request, token);
                    }
                };

        http
                // Bearer-token clients are CSRF-immune; cookie-authenticated browsers must send
                // X-XSRF-TOKEN.
                .csrf(
                        csrf ->
                                csrf.csrfTokenRepository(csrfRepository)
                                        .csrfTokenRequestHandler(csrfHandler)
                                        .ignoringRequestMatchers(ApiRoutes.PUBLIC_AUTH_WHITELIST)
                                        .ignoringRequestMatchers(ApiRoutes.Webhook.WILDCARD)
                                        .ignoringRequestMatchers(
                                                ApiRoutes.Public.FULL_SUPPORT_WILDCARD)
                                        .ignoringRequestMatchers(
                                                ApiRoutes.Public.FULL_I18N_WILDCARD)
                                        .ignoringRequestMatchers(ApiRoutes.Realtime.WILDCARD)
                                        .ignoringRequestMatchers(
                                                ApiRoutes.Training.FULL_ASSET_CONTENT)
                                        .ignoringRequestMatchers(ApiRoutes.StorageGateway.WILDCARD)
                                        .ignoringRequestMatchers(
                                                ApiRoutes.Mcp.FULL_ENDPOINT,
                                                ApiRoutes.Mcp.FULL_CONNECT_WILDCARD)
                                        .ignoringRequestMatchers(
                                                ApiRoutes.Health.ENDPOINT,
                                                ApiRoutes.Health.LIVENESS)
                                        .ignoringRequestMatchers(ApiRoutes.SWAGGER_WHITELIST)
                                        .requireCsrfProtectionMatcher(
                                                request -> {
                                                    String method = request.getMethod();
                                                    if ("GET".equalsIgnoreCase(method)
                                                            || "HEAD".equalsIgnoreCase(method)
                                                            || "OPTIONS".equalsIgnoreCase(method)
                                                            || "TRACE".equalsIgnoreCase(method)) {
                                                        return false;
                                                    }
                                                    // Device-key requests are header-authenticated
                                                    // and their cookies are ignored, so CSRF does
                                                    // not apply.
                                                    if (DeviceKeyAuthenticationFilter
                                                            .isDeviceRequest(request)) {
                                                        return false;
                                                    }
                                                    String header =
                                                            request.getHeader(AUTHORIZATION_HEADER);
                                                    return !(StringUtils.hasText(header)
                                                            && header.trim()
                                                                    .regionMatches(
                                                                            true,
                                                                            0,
                                                                            BEARER_PREFIX,
                                                                            0,
                                                                            BEARER_PREFIX
                                                                                    .length()));
                                                }))
                .cors(Customizer.withDefaults())
                .sessionManagement(
                        session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(
                        exceptions ->
                                exceptions
                                        .authenticationEntryPoint(
                                                (request, response, exception) ->
                                                        response.sendError(
                                                                HttpServletResponse
                                                                        .SC_UNAUTHORIZED))
                                        .accessDeniedHandler(
                                                (request, response, exception) -> {
                                                    boolean isCsrf =
                                                            exception instanceof CsrfException;
                                                    if (isCsrf) {
                                                        var fresh =
                                                                csrfRepository.generateToken(
                                                                        request);
                                                        csrfRepository.saveToken(
                                                                fresh, request, response);
                                                        response.setHeader(
                                                                fresh.getHeaderName(),
                                                                fresh.getToken());
                                                    }
                                                    writeForbiddenJson(
                                                            response,
                                                            isCsrf
                                                                    ? "CSRF_INVALID"
                                                                    : "ACCESS_DENIED",
                                                            request.getRequestURI());
                                                }))
                .authorizeHttpRequests(
                        auth ->
                                auth.dispatcherTypeMatchers(DispatcherType.ERROR)
                                        .permitAll()
                                        .requestMatchers(ApiRoutes.Auth.FULL_ME)
                                        .authenticated()
                                        .requestMatchers(
                                                ApiRoutes.Health.ENDPOINT,
                                                ApiRoutes.Health.LIVENESS)
                                        .permitAll()
                                        .requestMatchers("/actuator/prometheus")
                                        .hasRole("ADMIN")
                                        .requestMatchers(ApiRoutes.SWAGGER_WHITELIST)
                                        .permitAll()
                                        .requestMatchers(ApiRoutes.PUBLIC_AUTH_WHITELIST)
                                        .permitAll()
                                        .requestMatchers(ApiRoutes.Webhook.WILDCARD)
                                        .permitAll()
                                        .requestMatchers(HttpMethod.GET, PUBLIC_SITE_INFO)
                                        .permitAll()
                                        .requestMatchers(
                                                HttpMethod.GET, ApiRoutes.Public.FULL_DISCOVERY)
                                        .permitAll()
                                        .requestMatchers(
                                                HttpMethod.GET,
                                                ApiRoutes.Marketplace.PUBLIC_WILDCARD)
                                        .permitAll()
                                        .requestMatchers(ApiRoutes.Public.FULL_SUPPORT_WILDCARD)
                                        .permitAll()
                                        .requestMatchers(ApiRoutes.Public.FULL_I18N_WILDCARD)
                                        .permitAll()
                                        .requestMatchers(ApiRoutes.Realtime.WILDCARD)
                                        .permitAll()
                                        .requestMatchers(
                                                HttpMethod.GET,
                                                ApiRoutes.Training.FULL_ASSET_CONTENT)
                                        .permitAll()
                                        .requestMatchers(
                                                HttpMethod.HEAD,
                                                ApiRoutes.Training.FULL_ASSET_CONTENT)
                                        .permitAll()
                                        .requestMatchers(
                                                HttpMethod.PUT,
                                                ApiRoutes.Training.FULL_ASSET_CONTENT)
                                        .permitAll()
                                        .requestMatchers(
                                                HttpMethod.GET, ApiRoutes.StorageGateway.WILDCARD)
                                        .permitAll()
                                        .requestMatchers(
                                                HttpMethod.HEAD, ApiRoutes.StorageGateway.WILDCARD)
                                        .permitAll()
                                        .requestMatchers(
                                                HttpMethod.PUT, ApiRoutes.StorageGateway.WILDCARD)
                                        .permitAll()
                                        .requestMatchers(
                                                HttpMethod.GET,
                                                ApiRoutes.Admin.FULL_STORAGE_POOL_OAUTH_CALLBACK)
                                        .permitAll()
                                        .anyRequest()
                                        .authenticated())
                .addFilterBefore(
                        jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                // MCP API keys are strictly scoped to /api/v1/mcp and hide cookies/JWT downstream.
                .addFilterBefore(
                        new McpKeyAuthenticationFilter(mcpKeyService),
                        JwtAuthenticationFilter.class)
                // Runs first: a device-key request is answered or narrowed before JWT/cookie auth.
                .addFilterBefore(
                        new DeviceKeyAuthenticationFilter(deviceKeyService),
                        McpKeyAuthenticationFilter.class);

        return http.build();
    }

    private static void writeForbiddenJson(HttpServletResponse response, String code, String path)
            throws IOException {
        if (response.isCommitted()) {
            return;
        }
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        String safePath = escapeJson(path == null ? "" : path);
        response.getWriter()
                .write(
                        "{\"status\":403,\"error\":\"Forbidden\",\"code\":\""
                                + code
                                + "\",\"message\":\""
                                + code
                                + "\",\"path\":\""
                                + safePath
                                + "\"}");
    }

    private static String escapeJson(String input) {
        StringBuilder sb = new StringBuilder(input.length());
        for (int i = 0; i < input.length(); i++) {
            char c = input.charAt(i);
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\b' -> sb.append("\\b");
                case '\f' -> sb.append("\\f");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (c < 0x20) {
                        sb.append(String.format("\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
                }
            }
        }
        return sb.toString();
    }
}
