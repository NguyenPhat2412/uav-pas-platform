package com.uav.platform.rest;

import com.uav.platform.config.ApiRoutes;
import com.uav.platform.dto.request.CreateListingFromTemplateRequest;
import com.uav.platform.dto.request.MarketplaceListingUpsertRequest;
import com.uav.platform.dto.request.MediaUploadRequest;
import com.uav.platform.dto.request.MissionBidCreateRequest;
import com.uav.platform.dto.request.PayoutCreateRequest;
import com.uav.platform.dto.request.ProviderDocumentCreateRequest;
import com.uav.platform.dto.request.ProviderEquipmentCreateRequest;
import com.uav.platform.dto.request.ProviderOnboardingRequest;
import com.uav.platform.dto.request.ProviderOrderActionRequest;
import com.uav.platform.dto.request.ProviderOrderAssignRequest;
import com.uav.platform.dto.request.ProviderOrderCompleteRequest;
import com.uav.platform.dto.request.ProviderPilotPatchRequest;
import com.uav.platform.dto.request.ProviderPilotUpsertRequest;
import com.uav.platform.dto.request.ProviderUavCreateRequest;
import com.uav.platform.dto.request.ProviderUavUpdateRequest;
import com.uav.platform.dto.response.MarketplaceListingResponse;
import com.uav.platform.dto.response.MediaAssetResponse;
import com.uav.platform.dto.response.MissionBidResponse;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.dto.response.ProviderDocumentResponse;
import com.uav.platform.dto.response.ProviderEquipmentResponse;
import com.uav.platform.dto.response.ProviderFleetSummaryResponse;
import com.uav.platform.dto.response.ProviderPayoutResponse;
import com.uav.platform.dto.response.ProviderPilotResponse;
import com.uav.platform.dto.response.ProviderProfileResponse;
import com.uav.platform.dto.response.ProviderUavResponse;
import com.uav.platform.dto.response.ProviderWalletResponse;
import com.uav.platform.dto.response.SignedMediaUrlResponse;
import com.uav.platform.service.MarketplaceProviderFleetService;
import com.uav.platform.service.MarketplaceProviderService;
import com.uav.platform.service.ProviderDocumentMediaService;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping(ApiRoutes.Marketplace.PROVIDER_BASE)
@RequiredArgsConstructor
public class MarketplaceProviderController {

    private final MarketplaceProviderService providerService;
    private final MarketplaceProviderFleetService fleetService;
    private final ProviderDocumentMediaService documentMediaService;

    @GetMapping(ApiRoutes.Marketplace.ME)
    public ResponseEntity<ProviderProfileResponse> getMyProfile(Authentication auth) {
        return providerService
                .findMyProfile(auth.getName())
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PutMapping(ApiRoutes.Marketplace.ME)
    public ResponseEntity<ProviderProfileResponse> upsertMyProfile(
            @Valid @RequestBody ProviderOnboardingRequest request, Authentication auth) {
        return ResponseEntity.ok(providerService.upsertMyProfile(request, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.ME)
    public ResponseEntity<ProviderProfileResponse> createMyProfile(
            @Valid @RequestBody ProviderOnboardingRequest request, Authentication auth) {
        return ResponseEntity.ok(providerService.upsertMyProfile(request, auth.getName()));
    }

    @PatchMapping(ApiRoutes.Marketplace.ME)
    public ResponseEntity<ProviderProfileResponse> patchMyProfile(
            @Valid @RequestBody ProviderOnboardingRequest request, Authentication auth) {
        return ResponseEntity.ok(providerService.upsertMyProfile(request, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.SUBMIT_VERIFICATION)
    public ResponseEntity<ProviderProfileResponse> submitForVerification(Authentication auth) {
        return ResponseEntity.ok(providerService.submitForVerification(auth.getName()));
    }

    @GetMapping(ApiRoutes.Marketplace.DOCUMENTS)
    public ResponseEntity<List<ProviderDocumentResponse>> listDocuments(Authentication auth) {
        return ResponseEntity.ok(fleetService.listMyDocuments(auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.DOCUMENT_UPLOAD_URL)
    public ResponseEntity<SignedMediaUrlResponse> requestDocumentUploadUrl(
            @Valid @RequestBody MediaUploadRequest request, Authentication auth) {
        return ResponseEntity.status(201)
                .body(documentMediaService.requestUploadUrl(request, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.DOCUMENT_UPLOAD_CONFIRM)
    public ResponseEntity<MediaAssetResponse> confirmDocumentUpload(
            @PathVariable Long mediaId, Authentication auth) {
        return ResponseEntity.ok(documentMediaService.confirmUpload(mediaId, auth.getName()));
    }

    @DeleteMapping(ApiRoutes.Marketplace.DOCUMENT_UPLOAD_BY_MEDIA_ID)
    public ResponseEntity<Void> discardDocumentUpload(
            @PathVariable Long mediaId, Authentication auth) {
        documentMediaService.discardUpload(mediaId, auth.getName());
        return ResponseEntity.noContent().build();
    }

    @GetMapping(ApiRoutes.Marketplace.DOCUMENT_DOWNLOAD_URL)
    public ResponseEntity<SignedMediaUrlResponse> getDocumentDownloadUrl(
            @PathVariable Long id, Authentication auth) {
        return ResponseEntity.ok(documentMediaService.downloadUrl(id, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.DOCUMENTS)
    public ResponseEntity<ProviderDocumentResponse> addDocument(
            @Valid @RequestBody ProviderDocumentCreateRequest request, Authentication auth) {
        return ResponseEntity.status(201)
                .body(providerService.addDocument(request, auth.getName()));
    }

    @DeleteMapping(ApiRoutes.Marketplace.DOCUMENT_BY_ID)
    public ResponseEntity<Void> deleteDocument(@PathVariable Long id, Authentication auth) {
        providerService.deleteDocument(id, auth.getName());
        return ResponseEntity.noContent().build();
    }

    @GetMapping(ApiRoutes.Marketplace.LISTINGS)
    public ResponseEntity<List<MarketplaceListingResponse>> listMyListings(Authentication auth) {
        return ResponseEntity.ok(providerService.listMyListings(auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.LISTING_COVER_UPLOAD_URL)
    public ResponseEntity<SignedMediaUrlResponse> requestListingCoverUploadUrl(
            @Valid @RequestBody MediaUploadRequest request, Authentication auth) {
        return ResponseEntity.status(201)
                .body(documentMediaService.requestCoverUploadUrl(request, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.LISTING_COVER_UPLOAD_CONFIRM)
    public ResponseEntity<SignedMediaUrlResponse> confirmListingCoverUpload(
            @PathVariable Long mediaId, Authentication auth) {
        return ResponseEntity.ok(documentMediaService.confirmCoverUpload(mediaId, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.LISTINGS)
    public ResponseEntity<MarketplaceListingResponse> createListing(
            @Valid @RequestBody MarketplaceListingUpsertRequest request, Authentication auth) {
        return ResponseEntity.status(201)
                .body(providerService.createListing(request, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.LISTINGS_FROM_TEMPLATE)
    public ResponseEntity<MarketplaceListingResponse> createListingFromTemplate(
            @Valid @RequestBody CreateListingFromTemplateRequest request, Authentication auth) {
        return ResponseEntity.status(201)
                .body(fleetService.createListingFromTemplate(request, auth.getName()));
    }

    @PutMapping(ApiRoutes.Marketplace.LISTING_BY_ID)
    public ResponseEntity<MarketplaceListingResponse> updateListing(
            @PathVariable Long id,
            @Valid @RequestBody MarketplaceListingUpsertRequest request,
            Authentication auth) {
        return ResponseEntity.ok(providerService.updateListing(id, request, auth.getName()));
    }

    @PatchMapping(ApiRoutes.Marketplace.LISTING_BY_ID)
    public ResponseEntity<MarketplaceListingResponse> patchListing(
            @PathVariable Long id,
            @Valid @RequestBody MarketplaceListingUpsertRequest request,
            Authentication auth) {
        return ResponseEntity.ok(providerService.updateListing(id, request, auth.getName()));
    }

    @DeleteMapping(ApiRoutes.Marketplace.LISTING_BY_ID)
    public ResponseEntity<Void> deleteListing(@PathVariable Long id, Authentication auth) {
        fleetService.deleteListing(id, auth.getName());
        return ResponseEntity.noContent().build();
    }

    @PatchMapping(ApiRoutes.Marketplace.LISTING_PAUSE)
    public ResponseEntity<MarketplaceListingResponse> toggleListingPause(
            @PathVariable Long id, Authentication auth) {
        return ResponseEntity.ok(providerService.toggleListingPause(id, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.LISTING_PAUSE)
    public ResponseEntity<MarketplaceListingResponse> toggleListingPausePost(
            @PathVariable Long id, Authentication auth) {
        return ResponseEntity.ok(providerService.toggleListingPause(id, auth.getName()));
    }

    @GetMapping(ApiRoutes.Marketplace.FLEET)
    public ResponseEntity<ProviderFleetSummaryResponse> getMyFleet(Authentication auth) {
        return ResponseEntity.ok(providerService.getMyFleet(auth.getName()));
    }

    @GetMapping(ApiRoutes.Marketplace.FLEET_UAVS)
    public ResponseEntity<List<ProviderUavResponse>> listMyUavs(Authentication auth) {
        return ResponseEntity.ok(fleetService.listMyUavs(auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.FLEET_UAVS)
    public ResponseEntity<ProviderUavResponse> registerUav(
            @Valid @RequestBody ProviderUavCreateRequest request, Authentication auth) {
        return ResponseEntity.status(201)
                .body(providerService.registerProviderUav(request, auth.getName()));
    }

    @PatchMapping(ApiRoutes.Marketplace.FLEET_UAV_BY_ID)
    public ResponseEntity<ProviderUavResponse> updateUav(
            @PathVariable Long id,
            @Valid @RequestBody ProviderUavUpdateRequest request,
            Authentication auth) {
        return ResponseEntity.ok(fleetService.updateMyUav(id, request, auth.getName()));
    }

    @DeleteMapping(ApiRoutes.Marketplace.FLEET_UAV_BY_ID)
    public ResponseEntity<Void> deleteUav(@PathVariable Long id, Authentication auth) {
        fleetService.deleteMyUav(id, auth.getName());
        return ResponseEntity.noContent().build();
    }

    @PostMapping(ApiRoutes.Marketplace.FLEET_EQUIPMENT)
    public ResponseEntity<ProviderEquipmentResponse> registerEquipment(
            @Valid @RequestBody ProviderEquipmentCreateRequest request, Authentication auth) {
        return ResponseEntity.status(201)
                .body(providerService.registerProviderEquipment(request, auth.getName()));
    }

    @DeleteMapping(ApiRoutes.Marketplace.FLEET_EQUIPMENT_BY_ID)
    public ResponseEntity<Void> deleteEquipment(@PathVariable Long id, Authentication auth) {
        fleetService.deleteMyEquipment(id, auth.getName());
        return ResponseEntity.noContent().build();
    }

    @GetMapping(ApiRoutes.Marketplace.PILOTS)
    public ResponseEntity<List<ProviderPilotResponse>> listPilots(Authentication auth) {
        return ResponseEntity.ok(fleetService.listMyPilots(auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.PILOTS)
    public ResponseEntity<ProviderPilotResponse> createPilot(
            @Valid @RequestBody ProviderPilotUpsertRequest request, Authentication auth) {
        return ResponseEntity.status(201).body(fleetService.createPilot(request, auth.getName()));
    }

    @PatchMapping(ApiRoutes.Marketplace.PILOT_BY_ID)
    public ResponseEntity<ProviderPilotResponse> updatePilot(
            @PathVariable Long id,
            @Valid @RequestBody ProviderPilotPatchRequest request,
            Authentication auth) {
        return ResponseEntity.ok(fleetService.updatePilot(id, request, auth.getName()));
    }

    @DeleteMapping(ApiRoutes.Marketplace.PILOT_BY_ID)
    public ResponseEntity<Void> deletePilot(@PathVariable Long id, Authentication auth) {
        fleetService.deletePilot(id, auth.getName());
        return ResponseEntity.noContent().build();
    }

    @GetMapping(ApiRoutes.Marketplace.ORDERS)
    public ResponseEntity<List<MissionResponse>> listMyOrders(Authentication auth) {
        return ResponseEntity.ok(providerService.listMyOrders(auth.getName()));
    }

    @GetMapping(ApiRoutes.Marketplace.ORDER_BY_ID)
    public ResponseEntity<MissionResponse> getMyOrder(
            @PathVariable Long missionId, Authentication auth) {
        return ResponseEntity.ok(fleetService.getMyOrder(missionId, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.ORDER_RESPOND)
    public ResponseEntity<MissionResponse> respondToOrder(
            @PathVariable Long missionId,
            @RequestBody(required = false) ProviderOrderActionRequest request,
            Authentication auth) {
        return ResponseEntity.ok(
                providerService.respondToOrder(missionId, request, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.ORDER_ASSIGN)
    public ResponseEntity<MissionResponse> assignOrder(
            @PathVariable Long missionId,
            @RequestBody(required = false) ProviderOrderAssignRequest request,
            Authentication auth) {
        return ResponseEntity.ok(fleetService.assignOrder(missionId, request, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.ORDER_START)
    public ResponseEntity<MissionResponse> startOrder(
            @PathVariable Long missionId, Authentication auth) {
        return ResponseEntity.ok(providerService.startOrder(missionId, auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.ORDER_COMPLETE)
    public ResponseEntity<MissionResponse> completeOrder(
            @PathVariable Long missionId,
            @RequestBody(required = false) ProviderOrderCompleteRequest request,
            Authentication auth) {
        return ResponseEntity.ok(providerService.completeOrder(missionId, request, auth.getName()));
    }

    @GetMapping(ApiRoutes.Marketplace.OPEN_RFQ)
    public ResponseEntity<List<MissionResponse>> listOpenRfqs(Authentication auth) {
        return ResponseEntity.ok(providerService.listOpenRfqs(auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.SUBMIT_BID)
    public ResponseEntity<MissionBidResponse> submitBid(
            @PathVariable Long missionId,
            @Valid @RequestBody MissionBidCreateRequest request,
            Authentication auth) {
        return ResponseEntity.status(201)
                .body(providerService.submitRfqBid(missionId, request, auth.getName()));
    }

    @GetMapping(ApiRoutes.Marketplace.MY_BIDS)
    public ResponseEntity<List<MissionBidResponse>> listMyBids(Authentication auth) {
        return ResponseEntity.ok(providerService.listMyBids(auth.getName()));
    }

    @GetMapping(ApiRoutes.Marketplace.WALLET)
    public ResponseEntity<ProviderWalletResponse> getMyWallet(Authentication auth) {
        return ResponseEntity.ok(providerService.getMyWallet(auth.getName()));
    }

    @PostMapping(ApiRoutes.Marketplace.PAYOUTS)
    public ResponseEntity<ProviderPayoutResponse> requestPayout(
            @Valid @RequestBody PayoutCreateRequest request, Authentication auth) {
        return ResponseEntity.status(201)
                .body(providerService.requestPayout(request, auth.getName()));
    }
}
