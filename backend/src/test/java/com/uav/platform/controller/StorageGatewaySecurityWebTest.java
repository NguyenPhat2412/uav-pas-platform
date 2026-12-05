package com.uav.platform.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.uav.platform.config.ApiRoutes;
import com.uav.platform.error.SystemException;
import com.uav.platform.security.JwtTokenProvider;
import com.uav.platform.security.SecurityConfig;
import com.uav.platform.service.DeviceKeyService;
import com.uav.platform.service.StorageGatewayService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/**
 * HTTP-layer rules for the signed storage gateway, run through the real {@link SecurityConfig}.
 * The gateway is permitAll and CSRF-exempt on purpose (browsers PUT straight to it with a signed
 * URL), so the signature check in the service is the only gate: these tests prove requests reach
 * it, and that a refused signature comes back as 403 with its error code.
 */
@WebMvcTest(controllers = {StorageGatewayController.class, DeviceKeyController.class})
@Import(SecurityConfig.class)
class StorageGatewaySecurityWebTest {

    private static final String UPLOAD =
            ApiRoutes.StorageGateway.BASE + ApiRoutes.StorageGateway.UPLOAD;
    private static final String DOWNLOAD =
            ApiRoutes.StorageGateway.BASE + ApiRoutes.StorageGateway.DOWNLOAD;

    @Autowired private MockMvc mvc;

    @MockitoBean private StorageGatewayService gateway;
    @MockitoBean private DeviceKeyService deviceKeys;
    @MockitoBean private JwtTokenProvider jwtTokenProvider;

    @Test
    void anonymousSignedUploadWithoutCsrfReachesSignatureCheck() throws Exception {
        mvc.perform(
                        put(UPLOAD)
                                .param("node", "n1")
                                .param("key", "image/abc.jpg")
                                .param("ct", "image/jpeg")
                                .param("size", "3")
                                .param("exp", "123")
                                .param("sig", "good")
                                .content(new byte[] {1, 2, 3}))
                .andExpect(status().isNoContent());

        verify(gateway)
                .uploadSigned(
                        eq("n1"),
                        eq("image/abc.jpg"),
                        eq("image/jpeg"),
                        eq(3L),
                        eq(123L),
                        eq("good"),
                        isNull(),
                        any());
    }

    @Test
    void refusedUploadSignatureIsForbiddenWithItsErrorCode() throws Exception {
        doThrow(SystemException.forbidden("expired", "STORAGE_UPLOAD_FORBIDDEN"))
                .when(gateway)
                .uploadSigned(any(), any(), any(), any(Long.class), any(), any(), any(), any());

        mvc.perform(
                        put(UPLOAD)
                                .param("node", "n1")
                                .param("key", "image/abc.jpg")
                                .param("ct", "image/jpeg")
                                .param("size", "3")
                                .param("exp", "1")
                                .param("sig", "forged")
                                .content(new byte[] {1, 2, 3}))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("STORAGE_UPLOAD_FORBIDDEN"));
    }

    @Test
    void uploadWithoutSignatureParametersIsRejectedBeforeTheService() throws Exception {
        mvc.perform(put(UPLOAD).param("node", "n1").param("key", "image/abc.jpg"))
                .andExpect(status().is4xxClientError());

        verifyNoInteractions(gateway);
    }

    @Test
    void refusedDownloadSignatureIsForbidden() throws Exception {
        doThrow(SystemException.forbidden("expired", "STORAGE_DOWNLOAD_FORBIDDEN"))
                .when(gateway)
                .downloadSigned(any(), any(), any(Boolean.class), any(), any());

        mvc.perform(get(DOWNLOAD).param("key", "image/abc.jpg").param("exp", "1").param("sig", "x"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("STORAGE_DOWNLOAD_FORBIDDEN"));
    }

    @Test
    void adminEndpointNextToTheGatewayStillRequiresSignIn() throws Exception {
        mvc.perform(get(ApiRoutes.Admin.DEVICE_KEYS)).andExpect(status().isUnauthorized());

        verifyNoInteractions(deviceKeys);
    }
}
