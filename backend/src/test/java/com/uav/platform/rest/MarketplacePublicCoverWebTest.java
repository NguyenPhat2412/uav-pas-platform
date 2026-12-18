package com.uav.platform.rest;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.uav.platform.config.ApiRoutes;
import com.uav.platform.error.SystemException;
import com.uav.platform.security.JwtTokenProvider;
import com.uav.platform.security.SecurityConfig;
import com.uav.platform.service.DeviceKeyService;
import com.uav.platform.service.MarketplaceCatalogService;
import com.uav.platform.service.ProviderDocumentMediaService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/** Public listing cover redirect rules through the real {@link SecurityConfig}. */
@WebMvcTest(MarketplacePublicController.class)
@Import(SecurityConfig.class)
class MarketplacePublicCoverWebTest {

    private static final String BASE = ApiRoutes.Marketplace.PUBLIC_BASE;

    @Autowired private MockMvc mvc;

    @MockitoBean private MarketplaceCatalogService catalogService;
    @MockitoBean private ProviderDocumentMediaService documentMediaService;
    @MockitoBean private DeviceKeyService deviceKeys;
    @MockitoBean private JwtTokenProvider jwtTokenProvider;

    @Test
    void anonymousRequestRedirectsToSignedCoverUrlWithCacheControl() throws Exception {
        when(documentMediaService.publicCoverSignedUrl(120L))
                .thenReturn("https://r2.example/cover-get?sig=abc");

        mvc.perform(get(BASE + "/covers/120"))
                .andExpect(status().isFound())
                .andExpect(
                        header().string(
                                        HttpHeaders.LOCATION,
                                        "https://r2.example/cover-get?sig=abc"))
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "public, max-age=300"));
    }

    @Test
    void missingOrNonCoverMediaReturnsNotFound() throws Exception {
        when(documentMediaService.publicCoverSignedUrl(999L))
                .thenThrow(SystemException.notFound("MEDIA_NOT_FOUND"));

        mvc.perform(get(BASE + "/covers/999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("MEDIA_NOT_FOUND"));
    }
}
