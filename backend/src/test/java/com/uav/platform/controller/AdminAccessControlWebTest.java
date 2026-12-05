package com.uav.platform.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.uav.platform.config.ApiRoutes;
import com.uav.platform.dto.request.RoleUpdateRequest;
import com.uav.platform.enums.PermissionCode;
import com.uav.platform.enums.UserRole;
import com.uav.platform.security.JwtTokenProvider;
import com.uav.platform.security.SecurityConfig;
import com.uav.platform.service.DeviceKeyService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.UserService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/**
 * RBAC and CSRF enforcement for admin user management and permission mutation endpoints.
 * Unauthenticated callers get 401, users missing the required permission get 403 before touching
 * services, and cookie-session mutations without CSRF are rejected.
 */
@WebMvcTest(controllers = {UserController.class, PermissionController.class})
@Import(SecurityConfig.class)
class AdminAccessControlWebTest {

    private static final String LOCK_USER = ApiRoutes.Users.BASE + ApiRoutes.Users.LOCK;
    private static final String USER_ROLE = ApiRoutes.Users.BASE + ApiRoutes.Users.ROLE;
    private static final String PERMISSIONS_ME =
            ApiRoutes.Permissions.BASE + ApiRoutes.Permissions.ME;
    private static final String USER_PERMISSION =
            ApiRoutes.Permissions.BASE + ApiRoutes.Permissions.BY_USER_CODE;

    @Autowired private MockMvc mvc;

    @MockitoBean(name = "permissionService")
    private PermissionService permissions;

    @MockitoBean private UserService userService;
    @MockitoBean private DeviceKeyService deviceKeys;
    @MockitoBean private JwtTokenProvider jwtTokenProvider;

    @Test
    void anonymousCannotListUsersOrReadPermissions() throws Exception {
        mvc.perform(get(ApiRoutes.Users.BASE)).andExpect(status().isUnauthorized());
        mvc.perform(get(PERMISSIONS_ME)).andExpect(status().isUnauthorized());

        verifyNoInteractions(userService, permissions);
    }

    @Test
    void customerWithoutUserViewCannotListUsers() throws Exception {
        when(permissions.has(any(), eq("USER_VIEW"))).thenReturn(false);

        mvc.perform(get(ApiRoutes.Users.BASE).with(user("customer")))
                .andExpect(status().isForbidden());

        verifyNoInteractions(userService);
    }

    @Test
    void adminWithUserViewListsUsers() throws Exception {
        when(permissions.has(any(), eq("USER_VIEW"))).thenReturn(true);

        mvc.perform(get(ApiRoutes.Users.BASE).with(user("admin"))).andExpect(status().isOk());

        verify(userService).getUsers(any());
    }

    @Test
    void customerWithoutUserLockCannotLockUser() throws Exception {
        when(permissions.has(any(), eq("USER_LOCK"))).thenReturn(false);

        mvc.perform(post(LOCK_USER, 5).with(user("customer")).with(csrf()))
                .andExpect(status().isForbidden());

        verifyNoInteractions(userService);
    }

    @Test
    void cookieSessionLockMutationWithoutCsrfIsRejected() throws Exception {
        when(permissions.has(any(), eq("USER_LOCK"))).thenReturn(true);

        mvc.perform(post(LOCK_USER, 5).with(user("admin")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("CSRF_INVALID"));

        // Even before JWT/cookie auth populates SecurityContext, missing CSRF must return 403
        // CSRF_INVALID (never 401), so browsers do not enter an /auth/refresh loop.
        mvc.perform(post(LOCK_USER, 5))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("CSRF_INVALID"));

        verifyNoInteractions(userService);
    }

    @Test
    void userWithoutPermissionManageCannotChangeRoleOrGrantPermission() throws Exception {
        when(permissions.has(any(), eq("USER_PERMISSION_MANAGE"))).thenReturn(false);

        mvc.perform(
                        put(USER_ROLE, 5)
                                .with(user("operator"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"role\":\"ROLE_ADMIN\"}"))
                .andExpect(status().isForbidden());

        mvc.perform(
                        put(USER_PERMISSION, 5, PermissionCode.USER_VIEW)
                                .param("granted", "true")
                                .with(user("operator"))
                                .with(csrf()))
                .andExpect(status().isForbidden());

        verifyNoInteractions(userService);
        verify(permissions, never()).setUserPermission(any(), any(), any(Boolean.class), any());
    }

    @Test
    void roleUpdateWithoutRoleReturnsBadRequestBeforeService() throws Exception {
        when(permissions.has(any(), eq("USER_PERMISSION_MANAGE"))).thenReturn(true);

        mvc.perform(
                        put(USER_ROLE, 5)
                                .with(user("admin"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.role").exists());

        verifyNoInteractions(userService);
    }

    @Test
    void adminWithPermissionManageUpdatesRoleAndGrantsPermission() throws Exception {
        when(permissions.has(any(), eq("USER_PERMISSION_MANAGE"))).thenReturn(true);

        mvc.perform(
                        put(USER_ROLE, 5)
                                .with(user("admin"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"role\":\"ROLE_OPERATOR\"}"))
                .andExpect(status().isOk());

        mvc.perform(
                        put(USER_PERMISSION, 5, PermissionCode.USER_VIEW)
                                .param("granted", "true")
                                .with(user("admin"))
                                .with(csrf()))
                .andExpect(status().isNoContent());

        verify(userService)
                .updateRole(eq(5L), eq(new RoleUpdateRequest(UserRole.ROLE_OPERATOR)), eq("admin"));
        verify(permissions)
                .setUserPermission(eq(5L), eq(PermissionCode.USER_VIEW), eq(true), eq("admin"));
    }

    @Test
    void signedInCustomerCanReadOwnPermissionCodes() throws Exception {
        mvc.perform(get(PERMISSIONS_ME).with(user("customer"))).andExpect(status().isOk());

        verify(permissions).current(any());
    }
}
