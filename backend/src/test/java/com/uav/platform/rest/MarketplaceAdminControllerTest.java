package com.uav.platform.rest;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dto.request.AdminPayoutCreateRequest;
import com.uav.platform.dto.request.AutoDispatchRequest;
import com.uav.platform.dto.request.ListingModerationRequest;
import com.uav.platform.dto.request.ManualDispatchRequest;
import com.uav.platform.dto.request.PayoutProcessRequest;
import com.uav.platform.dto.request.ProviderDocumentModerationRequest;
import com.uav.platform.dto.request.ProviderModerationRequest;
import com.uav.platform.dto.response.AdminPayoutSummaryResponse;
import com.uav.platform.dto.response.DispatchQueueItemResponse;
import com.uav.platform.dto.response.MarketplaceAdminStatsResponse;
import com.uav.platform.dto.response.MarketplaceListingResponse;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.dto.response.ProviderDocumentResponse;
import com.uav.platform.dto.response.ProviderPayoutResponse;
import com.uav.platform.dto.response.ProviderProfileResponse;
import com.uav.platform.enums.ListingModerationStatus;
import com.uav.platform.enums.PayoutStatus;
import com.uav.platform.enums.ProviderDocumentStatus;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.service.MarketplaceAdminService;
import com.uav.platform.service.MarketplaceDispatchService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.math.BigDecimal;
import java.util.List;

class MarketplaceAdminControllerTest {

    private MarketplaceAdminService adminService;
    private MarketplaceDispatchService dispatchService;
    private Authentication auth;
    private MarketplaceAdminController controller;

    @BeforeEach
    void setUp() {
        adminService = mock(MarketplaceAdminService.class);
        dispatchService = mock(MarketplaceDispatchService.class);
        auth = mock(Authentication.class);
        when(auth.getName()).thenReturn("admin");
        controller = new MarketplaceAdminController(adminService, dispatchService);
    }

    @Test
    void getPayoutSummaryAndCreatePayoutDelegateToAdminService() {
        AdminPayoutSummaryResponse summary =
                new AdminPayoutSummaryResponse(
                        new BigDecimal("1000000"),
                        new BigDecimal("500000"),
                        new BigDecimal("200000"),
                        new BigDecimal("3000000"),
                        List.of());
        when(adminService.getPayoutSummary()).thenReturn(summary);

        ResponseEntity<AdminPayoutSummaryResponse> summaryRes = controller.getPayoutSummary();
        assertEquals(HttpStatus.OK, summaryRes.getStatusCode());
        assertSame(summary, summaryRes.getBody());

        AdminPayoutCreateRequest createReq =
                new AdminPayoutCreateRequest(
                        10L, new BigDecimal("500000"), "UNC-123", "Direct payout");
        ProviderPayoutResponse payoutRes = mock(ProviderPayoutResponse.class);
        when(adminService.createPayout(createReq, "admin")).thenReturn(payoutRes);

        ResponseEntity<ProviderPayoutResponse> created = controller.createPayout(createReq, auth);
        assertEquals(HttpStatus.OK, created.getStatusCode());
        assertSame(payoutRes, created.getBody());
        verify(adminService).createPayout(createReq, "admin");
    }

    @Test
    void listAndProcessPayoutsDelegateWithClampedPaging() {
        PageResponse<ProviderPayoutResponse> page = PageResponse.from(null);
        when(adminService.listPayouts(PayoutStatus.PENDING, PageRequest.of(0, 1))).thenReturn(page);

        ResponseEntity<PageResponse<ProviderPayoutResponse>> listed =
                controller.listPayouts(PayoutStatus.PENDING, -1, 0);
        assertEquals(HttpStatus.OK, listed.getStatusCode());
        assertSame(page, listed.getBody());

        PayoutProcessRequest procReq = new PayoutProcessRequest(true, "UNC-999", "ok");
        ProviderPayoutResponse procRes = mock(ProviderPayoutResponse.class);
        when(adminService.processPayout(7L, procReq, "admin")).thenReturn(procRes);

        ResponseEntity<ProviderPayoutResponse> processed =
                controller.processPayout(7L, procReq, auth);
        assertEquals(HttpStatus.OK, processed.getStatusCode());
        assertSame(procRes, processed.getBody());
    }

    @Test
    void providerAndListingModerationEndpointsDelegateProperly() {
        PageResponse<ProviderProfileResponse> providerPage = PageResponse.from(null);
        when(adminService.listProviders(
                        ProviderVerificationStatus.PENDING_REVIEW, "sky", PageRequest.of(0, 20)))
                .thenReturn(providerPage);
        assertSame(
                providerPage,
                controller
                        .listProviders(ProviderVerificationStatus.PENDING_REVIEW, "sky", 0, 20)
                        .getBody());

        ProviderModerationRequest provReq =
                new ProviderModerationRequest(ProviderVerificationStatus.VERIFIED, "ok", null);
        ProviderProfileResponse provRes = mock(ProviderProfileResponse.class);
        when(adminService.moderateProvider(5L, provReq, "admin")).thenReturn(provRes);
        assertSame(provRes, controller.moderateProvider(5L, provReq, auth).getBody());
        assertSame(provRes, controller.moderateProviderPost(5L, provReq, auth).getBody());

        List<ProviderDocumentResponse> docs = List.of();
        when(adminService.listProviderDocuments(5L)).thenReturn(docs);
        assertSame(docs, controller.listProviderDocuments(5L).getBody());

        ProviderDocumentModerationRequest docReq =
                new ProviderDocumentModerationRequest(ProviderDocumentStatus.APPROVED, "ok", null);
        ProviderDocumentResponse docRes = mock(ProviderDocumentResponse.class);
        when(adminService.moderateProviderDocument(5L, 9L, docReq, "admin")).thenReturn(docRes);
        assertSame(docRes, controller.moderateProviderDocument(5L, 9L, docReq, auth).getBody());

        ResponseEntity<StreamingResponseBody> fileRes = ResponseEntity.ok(out -> {});
        when(adminService.streamProviderDocumentFile(5L, 9L, "admin")).thenReturn(fileRes);
        assertSame(fileRes, controller.providerDocumentFile(5L, 9L, auth));

        PageResponse<MarketplaceListingResponse> listingPage = PageResponse.from(null);
        when(adminService.listListings(
                        ListingModerationStatus.PENDING_REVIEW, "lidar", PageRequest.of(1, 10)))
                .thenReturn(listingPage);
        assertSame(
                listingPage,
                controller
                        .listListings(ListingModerationStatus.PENDING_REVIEW, "lidar", 1, 10)
                        .getBody());

        ListingModerationRequest listReq =
                new ListingModerationRequest(ListingModerationStatus.PUBLISHED, "ok", true);
        MarketplaceListingResponse listRes = mock(MarketplaceListingResponse.class);
        when(adminService.moderateListing(8L, listReq, "admin")).thenReturn(listRes);
        assertSame(listRes, controller.moderateListing(8L, listReq, auth).getBody());
        assertSame(listRes, controller.moderateListingPost(8L, listReq, auth).getBody());
    }

    @Test
    void dispatchAndStatsEndpointsDelegateProperly() {
        PageResponse<DispatchQueueItemResponse> queue = PageResponse.from(null);
        when(dispatchService.listDispatchQueue(PageRequest.of(0, 50))).thenReturn(queue);
        assertSame(queue, controller.listDispatchQueue(0, 100).getBody());

        ManualDispatchRequest manualReq = mock(ManualDispatchRequest.class);
        MissionResponse missionRes = mock(MissionResponse.class);
        when(dispatchService.dispatchManual(4L, manualReq, "admin")).thenReturn(missionRes);
        assertSame(missionRes, controller.dispatchManual(4L, manualReq, auth).getBody());

        AutoDispatchRequest autoReq = new AutoDispatchRequest(null, "fast");
        when(dispatchService.dispatchAuto(4L, "fast", "admin")).thenReturn(missionRes);
        assertSame(missionRes, controller.dispatchAutoForMission(4L, autoReq, auth).getBody());

        when(dispatchService.dispatchAuto(4L, null, "admin")).thenReturn(missionRes);
        assertSame(missionRes, controller.dispatchAutoForMission(4L, null, auth).getBody());

        when(dispatchService.dispatchAutoNext(eq(autoReq), eq("admin"))).thenReturn(missionRes);
        assertSame(missionRes, controller.dispatchAutoBatch(autoReq, auth).getBody());

        MarketplaceAdminStatsResponse stats = mock(MarketplaceAdminStatsResponse.class);
        when(dispatchService.getStats()).thenReturn(stats);
        assertSame(stats, controller.getStats().getBody());
    }
}
