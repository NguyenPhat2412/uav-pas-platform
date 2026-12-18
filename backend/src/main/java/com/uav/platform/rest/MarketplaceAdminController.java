package com.uav.platform.rest;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.config.ApiRoutes;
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
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.service.MarketplaceAdminService;
import com.uav.platform.service.MarketplaceDispatchService;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.util.List;

@RestController
@RequestMapping(ApiRoutes.Marketplace.ADMIN_BASE)
@RequiredArgsConstructor
public class MarketplaceAdminController {

    private final MarketplaceAdminService adminService;
    private final MarketplaceDispatchService dispatchService;

    @GetMapping(ApiRoutes.Marketplace.ADMIN_PROVIDERS)
    @PreAuthorize("@permissionService.has(authentication, 'MARKETPLACE_MODERATE')")
    public ResponseEntity<PageResponse<ProviderProfileResponse>> listProviders(
            @RequestParam(required = false) ProviderVerificationStatus status,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(
                adminService.listProviders(
                        status, keyword, PageRequest.of(Math.max(0, page), Math.max(1, size))));
    }

    @PatchMapping(ApiRoutes.Marketplace.ADMIN_PROVIDER_MODERATE)
    @PreAuthorize("@permissionService.has(authentication, 'MARKETPLACE_MODERATE')")
    public ResponseEntity<ProviderProfileResponse> moderateProvider(
            @PathVariable Long id,
            @Valid @RequestBody ProviderModerationRequest request,
            Authentication auth) {
        return ResponseEntity.ok(adminService.moderateProvider(id, request, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.ADMIN_PROVIDER_MODERATE)
    @PreAuthorize("@permissionService.has(authentication, 'MARKETPLACE_MODERATE')")
    public ResponseEntity<ProviderProfileResponse> moderateProviderPost(
            @PathVariable Long id,
            @Valid @RequestBody ProviderModerationRequest request,
            Authentication auth) {
        return ResponseEntity.ok(adminService.moderateProvider(id, request, auth.getName()));
    }

    @GetMapping(ApiRoutes.Marketplace.ADMIN_PROVIDER_DOCUMENTS)
    @PreAuthorize("@permissionService.has(authentication, 'MARKETPLACE_MODERATE')")
    public ResponseEntity<List<ProviderDocumentResponse>> listProviderDocuments(
            @PathVariable Long providerId) {
        return ResponseEntity.ok(adminService.listProviderDocuments(providerId));
    }

    @PatchMapping(ApiRoutes.Marketplace.ADMIN_PROVIDER_DOCUMENT_BY_ID)
    @PreAuthorize("@permissionService.has(authentication, 'MARKETPLACE_MODERATE')")
    public ResponseEntity<ProviderDocumentResponse> moderateProviderDocument(
            @PathVariable Long providerId,
            @PathVariable Long docId,
            @Valid @RequestBody ProviderDocumentModerationRequest request,
            Authentication auth) {
        return ResponseEntity.ok(
                adminService.moderateProviderDocument(providerId, docId, request, auth.getName()));
    }

    @GetMapping(ApiRoutes.Marketplace.ADMIN_PROVIDER_DOCUMENT_FILE)
    @PreAuthorize("@permissionService.has(authentication, 'MARKETPLACE_MODERATE')")
    public ResponseEntity<StreamingResponseBody> providerDocumentFile(
            @PathVariable Long providerId, @PathVariable Long docId, Authentication auth) {
        return adminService.streamProviderDocumentFile(providerId, docId, auth.getName());
    }

    @GetMapping(ApiRoutes.Marketplace.ADMIN_LISTINGS)
    @PreAuthorize("@permissionService.has(authentication, 'MARKETPLACE_MODERATE')")
    public ResponseEntity<PageResponse<MarketplaceListingResponse>> listListings(
            @RequestParam(required = false) ListingModerationStatus status,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(
                adminService.listListings(
                        status, keyword, PageRequest.of(Math.max(0, page), Math.max(1, size))));
    }

    @PatchMapping(ApiRoutes.Marketplace.ADMIN_LISTING_MODERATE)
    @PreAuthorize("@permissionService.has(authentication, 'MARKETPLACE_MODERATE')")
    public ResponseEntity<MarketplaceListingResponse> moderateListing(
            @PathVariable Long id,
            @Valid @RequestBody ListingModerationRequest request,
            Authentication auth) {
        return ResponseEntity.ok(adminService.moderateListing(id, request, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.ADMIN_LISTING_MODERATE)
    @PreAuthorize("@permissionService.has(authentication, 'MARKETPLACE_MODERATE')")
    public ResponseEntity<MarketplaceListingResponse> moderateListingPost(
            @PathVariable Long id,
            @Valid @RequestBody ListingModerationRequest request,
            Authentication auth) {
        return ResponseEntity.ok(adminService.moderateListing(id, request, auth.getName()));
    }

    @GetMapping(ApiRoutes.Marketplace.ADMIN_DISPATCH)
    @PreAuthorize("@permissionService.has(authentication, 'MARKETPLACE_MODERATE')")
    public ResponseEntity<PageResponse<DispatchQueueItemResponse>> listDispatchQueue(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(
                dispatchService.listDispatchQueue(
                        PageRequest.of(Math.max(0, page), Math.min(Math.max(size, 1), 50))));
    }

    @PostMapping(ApiRoutes.Marketplace.ADMIN_DISPATCH_BY_MISSION)
    @PreAuthorize("@permissionService.has(authentication, 'MARKETPLACE_MODERATE')")
    public ResponseEntity<MissionResponse> dispatchManual(
            @PathVariable Long missionId,
            @Valid @RequestBody ManualDispatchRequest request,
            Authentication auth) {
        return ResponseEntity.ok(
                dispatchService.dispatchManual(missionId, request, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.ADMIN_DISPATCH_MISSION_AUTO)
    @PreAuthorize("@permissionService.has(authentication, 'MARKETPLACE_MODERATE')")
    public ResponseEntity<MissionResponse> dispatchAutoForMission(
            @PathVariable Long missionId,
            @Valid @RequestBody(required = false) AutoDispatchRequest request,
            Authentication auth) {
        return ResponseEntity.ok(
                dispatchService.dispatchAuto(
                        missionId, request != null ? request.note() : null, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.ADMIN_DISPATCH_AUTO)
    @PreAuthorize("@permissionService.has(authentication, 'MARKETPLACE_MODERATE')")
    public ResponseEntity<MissionResponse> dispatchAutoBatch(
            @Valid @RequestBody(required = false) AutoDispatchRequest request,
            Authentication auth) {
        return ResponseEntity.ok(dispatchService.dispatchAutoNext(request, auth.getName()));
    }

    @GetMapping(ApiRoutes.Marketplace.ADMIN_STATS)
    @PreAuthorize("@permissionService.has(authentication, 'MARKETPLACE_MODERATE')")
    public ResponseEntity<MarketplaceAdminStatsResponse> getStats() {
        return ResponseEntity.ok(dispatchService.getStats());
    }

    @GetMapping(ApiRoutes.Marketplace.ADMIN_PAYOUTS)
    @PreAuthorize("@permissionService.has(authentication, 'PAYOUT_MANAGE')")
    public ResponseEntity<PageResponse<ProviderPayoutResponse>> listPayouts(
            @RequestParam(required = false) PayoutStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(
                adminService.listPayouts(
                        status, PageRequest.of(Math.max(0, page), Math.max(1, size))));
    }

    @GetMapping(ApiRoutes.Marketplace.ADMIN_PAYOUTS_SUMMARY)
    @PreAuthorize("@permissionService.has(authentication, 'PAYOUT_MANAGE')")
    public ResponseEntity<AdminPayoutSummaryResponse> getPayoutSummary() {
        return ResponseEntity.ok(adminService.getPayoutSummary());
    }

    @PostMapping(ApiRoutes.Marketplace.ADMIN_PAYOUTS)
    @PreAuthorize("@permissionService.has(authentication, 'PAYOUT_MANAGE')")
    public ResponseEntity<ProviderPayoutResponse> createPayout(
            @Valid @RequestBody AdminPayoutCreateRequest request, Authentication auth) {
        return ResponseEntity.ok(adminService.createPayout(request, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.ADMIN_PAYOUT_PROCESS)
    @PreAuthorize("@permissionService.has(authentication, 'PAYOUT_MANAGE')")
    public ResponseEntity<ProviderPayoutResponse> processPayout(
            @PathVariable Long id,
            @Valid @RequestBody PayoutProcessRequest request,
            Authentication auth) {
        return ResponseEntity.ok(adminService.processPayout(id, request, auth.getName()));
    }
}
