package com.uav.platform.rest;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.uav.platform.config.ApiRoutes;
import com.uav.platform.dto.request.MediaUploadRequest;
import com.uav.platform.security.JwtTokenProvider;
import com.uav.platform.security.SecurityConfig;
import com.uav.platform.service.DeviceKeyService;
import com.uav.platform.service.MarketplaceProviderFleetService;
import com.uav.platform.service.MarketplaceProviderService;
import com.uav.platform.service.ProviderDocumentMediaService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/** HTTP rules for a provider's private KYC documents, through the real {@link SecurityConfig}. */
@WebMvcTest(MarketplaceProviderController.class)
@Import(SecurityConfig.class)
class MarketplaceProviderDocumentsWebTest {

    private static final String BASE = ApiRoutes.Marketplace.PROVIDER_BASE;
    private static final String UPLOAD_URL = BASE + ApiRoutes.Marketplace.DOCUMENT_UPLOAD_URL;
    private static final String DOCUMENTS = BASE + ApiRoutes.Marketplace.DOCUMENTS;
    private static final String VALID_UPLOAD =
            """
            {"originalName":"giay-phep.jpg","contentType":"image/jpeg","size":2048,"type":"IMAGE"}
            """;

    @Autowired private MockMvc mvc;

    @MockitoBean private MarketplaceProviderService providerService;
    @MockitoBean private MarketplaceProviderFleetService fleetService;
    @MockitoBean private ProviderDocumentMediaService documentMediaService;
    @MockitoBean private DeviceKeyService deviceKeys;
    @MockitoBean private JwtTokenProvider jwtTokenProvider;

    @Test
    void anonymousCannotListDocuments() throws Exception {
        mvc.perform(get(DOCUMENTS)).andExpect(status().isUnauthorized());

        verifyNoInteractions(fleetService);
    }

    @Test
    void cookieSessionWithoutCsrfTokenCannotRequestUploadUrl() throws Exception {
        mvc.perform(
                        post(UPLOAD_URL)
                                .with(user("alice"))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(VALID_UPLOAD))
                .andExpect(status().isForbidden());

        verifyNoInteractions(documentMediaService);
    }

    @Test
    void uploadUrlIsIssuedForTheSignedInUserNotForAnIdInTheBody() throws Exception {
        when(documentMediaService.requestUploadUrl(any(), eq("alice"))).thenReturn(null);

        mvc.perform(
                        post(UPLOAD_URL)
                                .with(user("alice"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(VALID_UPLOAD))
                .andExpect(status().isCreated());

        verify(documentMediaService)
                .requestUploadUrl(
                        eq(
                                new MediaUploadRequest(
                                        "giay-phep.jpg",
                                        "image/jpeg",
                                        2048,
                                        com.uav.platform.enums.MediaType.IMAGE,
                                        null,
                                        null)),
                        eq("alice"));
    }

    @Test
    void zeroByteUploadIsRejectedWithAFieldErrorBeforeTheService() throws Exception {
        mvc.perform(
                        post(UPLOAD_URL)
                                .with(user("alice"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        """
                                        {"originalName":"a.jpg","contentType":"image/jpeg","size":0,"type":"IMAGE"}
                                        """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.size").exists());

        verifyNoInteractions(documentMediaService);
    }

    @Test
    void documentWithoutTitleIsRejectedWithTheVietnameseFieldMessage() throws Exception {
        mvc.perform(
                        post(DOCUMENTS)
                                .with(user("alice"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"documentType\":\"PILOT_CERTIFICATE\",\"title\":\" \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.title").value("Nhập tên tài liệu."));

        verifyNoInteractions(providerService);
    }

    @Test
    void discardDocumentUploadReturnsNoContentForSignedInOwnerWithCsrf() throws Exception {
        mvc.perform(delete(BASE + "/documents/uploads/88").with(user("alice")).with(csrf()))
                .andExpect(status().isNoContent());

        verify(documentMediaService).discardUpload(88L, "alice");
    }

    @Test
    void listingCoverUploadAndConfirmRequireAuthAndDelegateToSignedInUser() throws Exception {
        String coverUploadUrl = BASE + ApiRoutes.Marketplace.LISTING_COVER_UPLOAD_URL;
        String coverConfirmUrl = BASE + "/listings/cover-upload/120/confirm";

        mvc.perform(
                        post(coverUploadUrl)
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(VALID_UPLOAD))
                .andExpect(status().isUnauthorized());

        when(documentMediaService.requestCoverUploadUrl(any(), eq("alice")))
                .thenReturn(
                        new com.uav.platform.dto.response.SignedMediaUrlResponse(
                                120L, "https://r2.example/put", "upload", 900));
        mvc.perform(
                        post(coverUploadUrl)
                                .with(user("alice"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(VALID_UPLOAD))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.mediaId").value(120))
                .andExpect(jsonPath("$.operation").value("upload"));

        when(documentMediaService.confirmCoverUpload(120L, "alice"))
                .thenReturn(
                        new com.uav.platform.dto.response.SignedMediaUrlResponse(
                                120L, "/api/v1/public/marketplace/covers/120", "public", 0));
        mvc.perform(post(coverConfirmUrl).with(user("alice")).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mediaId").value(120))
                .andExpect(jsonPath("$.url").value("/api/v1/public/marketplace/covers/120"))
                .andExpect(jsonPath("$.operation").value("public"));
    }
}
