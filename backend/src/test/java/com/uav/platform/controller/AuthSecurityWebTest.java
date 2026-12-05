package com.uav.platform.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.uav.platform.config.ApiRoutes;
import com.uav.platform.dto.request.RefreshTokenRequest;
import com.uav.platform.dto.response.AuthResponse;
import com.uav.platform.security.JwtTokenProvider;
import com.uav.platform.security.SecurityConfig;
import com.uav.platform.service.AuthOtpService;
import com.uav.platform.service.AuthService;
import com.uav.platform.service.DeviceKeyService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Security boundary around authentication endpoints: /auth/me and /auth/2fa/* require an active
 * session, /auth/login validates inputs before reaching AuthService, and /auth/refresh stays
 * reachable without CSRF or an active bearer token so expired sessions can rotate cleanly.
 */
@WebMvcTest(controllers = AuthController.class)
@Import(SecurityConfig.class)
class AuthSecurityWebTest {

    @Autowired private MockMvc mvc;

    @MockitoBean private AuthService authService;
    @MockitoBean private AuthOtpService authOtpService;
    @MockitoBean private DeviceKeyService deviceKeys;
    @MockitoBean private JwtTokenProvider jwtTokenProvider;

    @Test
    void anonymousCannotAccessAuthMe() throws Exception {
        mvc.perform(get(ApiRoutes.Auth.FULL_ME)).andExpect(status().isUnauthorized());

        verifyNoInteractions(authService);
    }

    @Test
    void authenticatedUserReadsOwnProfileThroughAuthMe() throws Exception {
        mvc.perform(get(ApiRoutes.Auth.FULL_ME).with(user("pilot1"))).andExpect(status().isOk());

        verify(authService).getCurrentUser("pilot1");
    }

    @Test
    void anonymousCannotInspect2faStatus() throws Exception {
        mvc.perform(get(ApiRoutes.Auth.BASE + ApiRoutes.Auth.TWO_FACTOR_STATUS))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(authOtpService);
    }

    @Test
    void loginWithBlankCredentialsReturnsBadRequestBeforeService() throws Exception {
        mvc.perform(
                        post(ApiRoutes.Auth.BASE + ApiRoutes.Auth.LOGIN)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"usernameOrEmail\":\"  \",\"password\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.usernameOrEmail").exists())
                .andExpect(jsonPath("$.fields.password").exists());

        verifyNoInteractions(authService);
    }

    @Test
    void refreshEndpointAllowsAnonymousTokenRotationWithoutCsrf() throws Exception {
        when(authService.refreshToken(any(RefreshTokenRequest.class)))
                .thenReturn(AuthResponse.of("new-access", "new-refresh", null));

        mvc.perform(
                        post(ApiRoutes.Auth.BASE + ApiRoutes.Auth.REFRESH)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"refreshToken\":\"rt-valid\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").value("new-access"))
                .andExpect(jsonPath("$.refreshToken").value("new-refresh"));

        verify(authService).refreshToken(new RefreshTokenRequest("rt-valid"));
    }
}
