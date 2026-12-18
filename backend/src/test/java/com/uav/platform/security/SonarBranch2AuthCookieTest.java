package com.uav.platform.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.uav.platform.common.dto.response.MessageResponse;
import com.uav.platform.dto.request.LogoutRequest;
import com.uav.platform.dto.request.RefreshTokenRequest;
import com.uav.platform.dto.response.AuthResponse;
import com.uav.platform.error.SystemException;

import jakarta.servlet.http.Cookie;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.core.Authentication;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

class SonarBranch2AuthCookieTest {

    @AfterEach
    void cleanup() {
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    void cookieCreationAndClearing_withAndWithoutDomainAndPortalSuffixes() {
        // With domain set -> skips portalSuffix and adds domain to all 6 cookie builders
        AuthCookieHelper withDomain = new AuthCookieHelper(true, "None", " example.com ");
        assertThat(withDomain.createAccessTokenCookie("tok", 60).getDomain())
                .isEqualTo("example.com");
        assertThat(withDomain.createRefreshTokenCookie("ref", 60).getDomain())
                .isEqualTo("example.com");
        assertThat(withDomain.clearAccessTokenCookie().getDomain()).isEqualTo("example.com");
        assertThat(withDomain.clearRefreshTokenCookie().getDomain()).isEqualTo("example.com");
        assertThat(withDomain.createSessionPresenceCookie(60).getDomain()).isEqualTo("example.com");
        assertThat(withDomain.clearSessionPresenceCookie().getDomain()).isEqualTo("example.com");

        // Null domain + non-ServletRequestAttributes -> suffix is ""
        RequestContextHolder.setRequestAttributes(mock(RequestAttributes.class));
        AuthCookieHelper nullDomain = new AuthCookieHelper(false, "Lax", null);
        assertThat(nullDomain.createAccessTokenCookie("t", 10).getName())
                .isEqualTo(AuthCookieHelper.ACCESS_TOKEN_COOKIE);

        // Blank domain + Origin / Referer ports 3100, 3200, 3300, default, external host, bad URI
        AuthCookieHelper helper = new AuthCookieHelper(false, "Lax", "   ");

        MockHttpServletRequest req3100 = new MockHttpServletRequest();
        req3100.addHeader(HttpHeaders.ORIGIN, "http://localhost:3100");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(req3100));
        assertThat(helper.createAccessTokenCookie("t", 10).getName()).endsWith("_customer");

        MockHttpServletRequest req3200 = new MockHttpServletRequest();
        req3200.addHeader(HttpHeaders.ORIGIN, "   ");
        req3200.addHeader(HttpHeaders.REFERER, "http://127.0.0.1:3200/ops");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(req3200));
        assertThat(helper.createRefreshTokenCookie("r", 10).getName()).endsWith("_operations");

        MockHttpServletRequest req3300 = new MockHttpServletRequest();
        req3300.addHeader(HttpHeaders.REFERER, "http://localhost:3300/admin");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(req3300));
        assertThat(helper.createSessionPresenceCookie(10).getName()).endsWith("_admin");

        MockHttpServletRequest reqOtherPort = new MockHttpServletRequest();
        reqOtherPort.addHeader(HttpHeaders.ORIGIN, "http://localhost:9999");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(reqOtherPort));
        assertThat(helper.clearAccessTokenCookie().getName())
                .isEqualTo(AuthCookieHelper.ACCESS_TOKEN_COOKIE);

        MockHttpServletRequest reqExternal = new MockHttpServletRequest();
        reqExternal.addHeader(HttpHeaders.ORIGIN, "https://app.uav.example:3100");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(reqExternal));
        assertThat(helper.clearRefreshTokenCookie().getName())
                .isEqualTo(AuthCookieHelper.REFRESH_TOKEN_COOKIE);

        MockHttpServletRequest reqBadUri = new MockHttpServletRequest();
        reqBadUri.addHeader(HttpHeaders.ORIGIN, "http://bad host:3100");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(reqBadUri));
        assertThat(helper.clearSessionPresenceCookie().getName())
                .isEqualTo(AuthCookieHelper.SESSION_PRESENCE_COOKIE);

        MockHttpServletRequest reqNoHeaders = new MockHttpServletRequest();
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(reqNoHeaders));
        ResponseCookie c = helper.createAccessTokenCookie("t", 10);
        assertThat(c.getDomain()).isNull();
    }

    @Test
    void resolveTokens_andStaticHelpers() {
        AuthCookieHelper helper = new AuthCookieHelper(false, "Lax", "");

        // resolveAccessToken & resolveRefreshToken edge cases
        assertThat(helper.resolveAccessToken(null)).isNull();
        assertThat(helper.resolveRefreshToken(null)).isNull();

        MockHttpServletRequest noCookies = new MockHttpServletRequest();
        assertThat(helper.resolveAccessToken(noCookies)).isNull();
        assertThat(helper.resolveRefreshToken(noCookies)).isNull();

        MockHttpServletRequest otherCookie = new MockHttpServletRequest();
        otherCookie.setCookies(new Cookie("unrelated", "x"));
        assertThat(helper.resolveAccessToken(otherCookie)).isNull();
        assertThat(helper.resolveRefreshToken(otherCookie)).isNull();

        MockHttpServletRequest matchingCookies = new MockHttpServletRequest();
        matchingCookies.addHeader(HttpHeaders.ORIGIN, "http://localhost:3100");
        matchingCookies.setCookies(
                new Cookie("other", "0"),
                new Cookie(AuthCookieHelper.ACCESS_TOKEN_COOKIE + "_customer", "acc-1"),
                new Cookie(AuthCookieHelper.REFRESH_TOKEN_COOKIE + "_customer", "ref-1"));
        assertThat(helper.resolveAccessToken(matchingCookies)).isEqualTo("acc-1");
        assertThat(helper.resolveRefreshToken(matchingCookies)).isEqualTo("ref-1");

        // okWithCookies: null helper, null tokens, both tokens
        AuthResponse fullAuth =
                new AuthResponse("acc", "Bearer", "ref", null, false, null, null, null, null);
        AuthResponse noTokens =
                new AuthResponse(null, "Bearer", null, null, true, "EMAIL", "ch", "a@b", null);
        assertThat(
                        AuthCookieHelper.okWithCookies(null, fullAuth)
                                .getHeaders()
                                .get(HttpHeaders.SET_COOKIE))
                .isNull();
        assertThat(
                        AuthCookieHelper.okWithCookies(helper, noTokens)
                                .getHeaders()
                                .get(HttpHeaders.SET_COOKIE))
                .isNull();
        assertThat(
                        AuthCookieHelper.okWithCookies(helper, fullAuth)
                                .getHeaders()
                                .get(HttpHeaders.SET_COOKIE))
                .hasSize(3);

        // requireRefreshRequest: from body, from cookie, blank body + null helper, missing cookie
        assertThat(
                        AuthCookieHelper.requireRefreshRequest(
                                        helper,
                                        matchingCookies,
                                        new RefreshTokenRequest("body-ref"))
                                .refreshToken())
                .isEqualTo("body-ref");
        assertThat(
                        AuthCookieHelper.requireRefreshRequest(
                                        helper, matchingCookies, new RefreshTokenRequest("  "))
                                .refreshToken())
                .isEqualTo("ref-1");
        assertThat(
                        AuthCookieHelper.requireRefreshRequest(helper, matchingCookies, null)
                                .refreshToken())
                .isEqualTo("ref-1");
        assertThatThrownBy(
                        () -> AuthCookieHelper.requireRefreshRequest(null, matchingCookies, null))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(
                        () ->
                                AuthCookieHelper.requireRefreshRequest(
                                        helper, noCookies, new RefreshTokenRequest(" ")))
                .isInstanceOf(SystemException.class);

        // extractAccessToken: Bearer header, non-Bearer header + cookie fallback, null request,
        // null helper
        MockHttpServletRequest bearerReq = new MockHttpServletRequest();
        bearerReq.addHeader(HttpHeaders.AUTHORIZATION, "  bearer   jwt-val  ");
        assertThat(AuthCookieHelper.extractAccessToken(helper, bearerReq)).isEqualTo("jwt-val");

        MockHttpServletRequest basicReq = new MockHttpServletRequest();
        basicReq.addHeader(HttpHeaders.AUTHORIZATION, "Basic abc");
        basicReq.setCookies(new Cookie(AuthCookieHelper.ACCESS_TOKEN_COOKIE, "cookie-jwt"));
        assertThat(AuthCookieHelper.extractAccessToken(helper, basicReq)).isEqualTo("cookie-jwt");
        assertThat(AuthCookieHelper.extractAccessToken(null, basicReq)).isNull();
        assertThat(AuthCookieHelper.extractAccessToken(helper, null)).isNull();

        // extractRefreshToken
        assertThat(
                        AuthCookieHelper.extractRefreshToken(
                                helper, matchingCookies, new LogoutRequest("logout-ref")))
                .isEqualTo("logout-ref");
        assertThat(
                        AuthCookieHelper.extractRefreshToken(
                                helper, matchingCookies, new LogoutRequest("  ")))
                .isEqualTo("ref-1");
        assertThat(AuthCookieHelper.extractRefreshToken(helper, matchingCookies, null))
                .isEqualTo("ref-1");
        assertThat(AuthCookieHelper.extractRefreshToken(null, matchingCookies, null)).isNull();

        // okClearedCookies
        ResponseEntity<MessageResponse> clearedNull =
                AuthCookieHelper.okClearedCookies(null, "bye");
        assertThat(clearedNull.getHeaders().get(HttpHeaders.SET_COOKIE)).isNull();
        ResponseEntity<MessageResponse> cleared = AuthCookieHelper.okClearedCookies(helper, "bye");
        assertThat(cleared.getHeaders().get(HttpHeaders.SET_COOKIE)).hasSize(3);

        // requireAuthenticatedUsername
        assertThatThrownBy(() -> AuthCookieHelper.requireAuthenticatedUsername(null))
                .isInstanceOf(SystemException.class);
        Authentication unauth = mock(Authentication.class);
        when(unauth.isAuthenticated()).thenReturn(false);
        assertThatThrownBy(() -> AuthCookieHelper.requireAuthenticatedUsername(unauth))
                .isInstanceOf(SystemException.class);
        Authentication anon = mock(Authentication.class);
        when(anon.isAuthenticated()).thenReturn(true);
        when(anon.getName()).thenReturn("anonymousUser");
        assertThatThrownBy(() -> AuthCookieHelper.requireAuthenticatedUsername(anon))
                .isInstanceOf(SystemException.class);
        Authentication ok = mock(Authentication.class);
        when(ok.isAuthenticated()).thenReturn(true);
        when(ok.getName()).thenReturn("alice");
        assertThat(AuthCookieHelper.requireAuthenticatedUsername(ok)).isEqualTo("alice");
    }
}
