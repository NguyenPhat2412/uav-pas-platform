package com.uav.platform.security;

import static com.uav.platform.common.constant.SecurityConstants.ANONYMOUS_USER;
import static com.uav.platform.common.constant.SecurityConstants.AUTHORIZATION_HEADER;
import static com.uav.platform.common.constant.SecurityConstants.BEARER_PREFIX;

import com.uav.platform.common.dto.response.MessageResponse;
import com.uav.platform.dto.request.LogoutRequest;
import com.uav.platform.dto.request.RefreshTokenRequest;
import com.uav.platform.dto.response.AuthResponse;
import com.uav.platform.error.SystemException;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.net.URI;
import java.time.Duration;

@Component
public class AuthCookieHelper {

    public static final String ACCESS_TOKEN_COOKIE = "uav_access_token";
    public static final String REFRESH_TOKEN_COOKIE = "uav_refresh_token";
    public static final String SESSION_PRESENCE_COOKIE = "uav_session_present";

    private final boolean secure;
    private final String sameSite;
    private final String domain;

    public AuthCookieHelper(
            @Value("${app.cookie.secure:false}") boolean secure,
            @Value("${app.cookie.same-site:Lax}") String sameSite,
            @Value("${app.cookie.domain:}") String domain) {
        this.secure = secure;
        this.sameSite = sameSite;
        this.domain = domain;
    }

    private String portalSuffix(HttpServletRequest request) {
        if (domain != null && !domain.isBlank()) return "";
        HttpServletRequest req = request != null ? request : currentRequest();
        if (req == null) return "";
        String origin = req.getHeader(HttpHeaders.ORIGIN);
        if (origin == null || origin.isBlank()) origin = req.getHeader(HttpHeaders.REFERER);
        if (origin == null || origin.isBlank()) return "";
        try {
            URI uri = URI.create(origin.trim());
            String host = uri.getHost();
            if (!"localhost".equalsIgnoreCase(host) && !"127.0.0.1".equals(host)) return "";
            return switch (uri.getPort()) {
                case 3100 -> "_customer";
                case 3200 -> "_operations";
                case 3300 -> "_admin";
                default -> "";
            };
        } catch (IllegalArgumentException ignored) {
            return "";
        }
    }

    private static HttpServletRequest currentRequest() {
        var attrs = RequestContextHolder.getRequestAttributes();
        return attrs instanceof ServletRequestAttributes sra ? sra.getRequest() : null;
    }

    public ResponseCookie createAccessTokenCookie(String token, long maxAgeSeconds) {
        ResponseCookie.ResponseCookieBuilder builder =
                ResponseCookie.from(ACCESS_TOKEN_COOKIE + portalSuffix(null), token)
                        .httpOnly(true)
                        .secure(secure)
                        .sameSite(sameSite)
                        .path("/")
                        .maxAge(Duration.ofSeconds(maxAgeSeconds));

        if (domain != null && !domain.isBlank()) {
            builder.domain(domain.trim());
        }
        return builder.build();
    }

    public ResponseCookie createRefreshTokenCookie(String refreshToken, long maxAgeSeconds) {
        ResponseCookie.ResponseCookieBuilder builder =
                ResponseCookie.from(REFRESH_TOKEN_COOKIE + portalSuffix(null), refreshToken)
                        .httpOnly(true)
                        .secure(secure)
                        .sameSite(sameSite)
                        .path("/api/v1/auth")
                        .maxAge(Duration.ofSeconds(maxAgeSeconds));

        if (domain != null && !domain.isBlank()) {
            builder.domain(domain.trim());
        }
        return builder.build();
    }

    public ResponseCookie clearAccessTokenCookie() {
        ResponseCookie.ResponseCookieBuilder builder =
                ResponseCookie.from(ACCESS_TOKEN_COOKIE + portalSuffix(null), "")
                        .httpOnly(true)
                        .secure(secure)
                        .sameSite(sameSite)
                        .path("/")
                        .maxAge(0);

        if (domain != null && !domain.isBlank()) {
            builder.domain(domain.trim());
        }
        return builder.build();
    }

    public ResponseCookie clearRefreshTokenCookie() {
        ResponseCookie.ResponseCookieBuilder builder =
                ResponseCookie.from(REFRESH_TOKEN_COOKIE + portalSuffix(null), "")
                        .httpOnly(true)
                        .secure(secure)
                        .sameSite(sameSite)
                        .path("/api/v1/auth")
                        .maxAge(0);

        if (domain != null && !domain.isBlank()) {
            builder.domain(domain.trim());
        }
        return builder.build();
    }

    // Non-sensitive boolean presence indicator ("1") allowing the SPA to detect an active session
    // without exposing the HttpOnly JWT access/refresh cookies to JavaScript.
    @SuppressWarnings("java:S3330")
    public ResponseCookie createSessionPresenceCookie(long maxAgeSeconds) {
        ResponseCookie.ResponseCookieBuilder builder =
                ResponseCookie.from(SESSION_PRESENCE_COOKIE + portalSuffix(null), "1")
                        .httpOnly(false)
                        .secure(secure)
                        .sameSite(sameSite)
                        .path("/")
                        .maxAge(Duration.ofSeconds(maxAgeSeconds));

        if (domain != null && !domain.isBlank()) {
            builder.domain(domain.trim());
        }
        return builder.build();
    }

    // Clears the non-sensitive JS-readable session presence indicator cookie.
    @SuppressWarnings("java:S3330")
    public ResponseCookie clearSessionPresenceCookie() {
        ResponseCookie.ResponseCookieBuilder builder =
                ResponseCookie.from(SESSION_PRESENCE_COOKIE + portalSuffix(null), "")
                        .httpOnly(false)
                        .secure(secure)
                        .sameSite(sameSite)
                        .path("/")
                        .maxAge(0);

        if (domain != null && !domain.isBlank()) {
            builder.domain(domain.trim());
        }
        return builder.build();
    }

    private String resolvePortalCookie(HttpServletRequest request, String baseName) {
        if (request == null || request.getCookies() == null) {
            return null;
        }
        String suffix = portalSuffix(request);
        String exact = baseName + suffix;
        for (Cookie cookie : request.getCookies()) {
            if (exact.equals(cookie.getName())
                    && cookie.getValue() != null
                    && !cookie.getValue().isBlank()) {
                return cookie.getValue();
            }
        }
        // On localhost multi-port dev (:3100 / :3200 / :3300), mirror production SSO by falling
        // back to an active sibling portal cookie when the target portal has no separate session.
        if (!suffix.isEmpty()) {
            for (String fallbackSuffix : new String[] {"_admin", "_operations", "_customer", ""}) {
                if (fallbackSuffix.equals(suffix)) continue;
                String candidate = baseName + fallbackSuffix;
                for (Cookie cookie : request.getCookies()) {
                    if (candidate.equals(cookie.getName())
                            && cookie.getValue() != null
                            && !cookie.getValue().isBlank()) {
                        return cookie.getValue();
                    }
                }
            }
        }
        return null;
    }

    public String resolveAccessToken(HttpServletRequest request) {
        return resolvePortalCookie(request, ACCESS_TOKEN_COOKIE);
    }

    public String resolveRefreshToken(HttpServletRequest request) {
        return resolvePortalCookie(request, REFRESH_TOKEN_COOKIE);
    }

    public static ResponseEntity<AuthResponse> okWithCookies(
            AuthCookieHelper helper, AuthResponse response) {
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok();
        if (helper != null) {
            if (response.accessToken() != null) {
                builder.header(
                        HttpHeaders.SET_COOKIE,
                        helper.createAccessTokenCookie(response.accessToken(), 86400).toString());
                builder.header(
                        HttpHeaders.SET_COOKIE,
                        helper.createSessionPresenceCookie(604800).toString());
            }
            if (response.refreshToken() != null) {
                builder.header(
                        HttpHeaders.SET_COOKIE,
                        helper.createRefreshTokenCookie(response.refreshToken(), 604800)
                                .toString());
            }
        }
        return builder.body(response);
    }

    public static RefreshTokenRequest requireRefreshRequest(
            AuthCookieHelper helper, HttpServletRequest httpRequest, RefreshTokenRequest request) {
        String tokenString = request != null ? request.refreshToken() : null;
        if ((tokenString == null || tokenString.isBlank()) && helper != null) {
            tokenString = helper.resolveRefreshToken(httpRequest);
        }
        if (tokenString == null || tokenString.isBlank()) {
            throw SystemException.badRequest("Refresh token is required");
        }
        return new RefreshTokenRequest(tokenString);
    }

    public static String extractAccessToken(AuthCookieHelper helper, HttpServletRequest request) {
        String authHeader = request != null ? request.getHeader(AUTHORIZATION_HEADER) : null;
        if (authHeader != null
                && authHeader
                        .trim()
                        .regionMatches(true, 0, BEARER_PREFIX, 0, BEARER_PREFIX.length())) {
            return authHeader.trim().substring(7).trim();
        }
        return helper != null ? helper.resolveAccessToken(request) : null;
    }

    public static String extractRefreshToken(
            AuthCookieHelper helper, HttpServletRequest request, LogoutRequest logoutRequest) {
        String refreshToken = logoutRequest != null ? logoutRequest.refreshToken() : null;
        if ((refreshToken == null || refreshToken.isBlank()) && helper != null) {
            return helper.resolveRefreshToken(request);
        }
        return refreshToken;
    }

    public static ResponseEntity<MessageResponse> okClearedCookies(
            AuthCookieHelper helper, String message) {
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok();
        if (helper != null) {
            builder.header(HttpHeaders.SET_COOKIE, helper.clearAccessTokenCookie().toString());
            builder.header(HttpHeaders.SET_COOKIE, helper.clearRefreshTokenCookie().toString());
            builder.header(HttpHeaders.SET_COOKIE, helper.clearSessionPresenceCookie().toString());
        }
        return builder.body(new MessageResponse(message));
    }

    public static String requireAuthenticatedUsername(Authentication authentication) {
        if (authentication == null
                || !authentication.isAuthenticated()
                || ANONYMOUS_USER.equals(authentication.getName())) {
            throw SystemException.unauthorized("Authentication required");
        }
        return authentication.getName();
    }
}
