package com.uav.platform.service.impl;

import com.uav.platform.dao.IEquipmentDao;
import com.uav.platform.dao.IMarketplaceListingDao;
import com.uav.platform.dao.IServiceOfferingDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dto.request.MarketplaceListingUpsertRequest;
import com.uav.platform.dto.request.ProviderEquipmentCreateRequest;
import com.uav.platform.dto.request.ProviderUavCreateRequest;
import com.uav.platform.dto.response.MarketplaceListingResponse;
import com.uav.platform.dto.response.ProviderEquipmentResponse;
import com.uav.platform.dto.response.ProviderFleetSummaryResponse;
import com.uav.platform.dto.response.ProviderUavResponse;
import com.uav.platform.entity.Equipment;
import com.uav.platform.entity.MarketplaceListing;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.ServiceOffering;
import com.uav.platform.entity.Uav;
import com.uav.platform.enums.EquipmentStatus;
import com.uav.platform.enums.ListingModerationStatus;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.enums.UavStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MarketplaceMapper;
import com.uav.platform.service.SystemConfigService;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;

/**
 * Provider service-listing catalog and fleet (UAV & equipment) registration use-cases extracted
 * from {@link MarketplaceProviderServiceImpl}.
 */
final class ProviderCatalogAndFleetOperations {

    private final IMarketplaceListingDao listings;
    private final IServiceOfferingDao serviceOfferings;
    private final IUavDao uavs;
    private final IEquipmentDao equipmentDao;
    private final SystemConfigService systemConfig;
    private final MarketplaceMapper mapper;

    ProviderCatalogAndFleetOperations(
            IMarketplaceListingDao listings,
            IServiceOfferingDao serviceOfferings,
            IUavDao uavs,
            IEquipmentDao equipmentDao,
            SystemConfigService systemConfig,
            MarketplaceMapper mapper) {
        this.listings = listings;
        this.serviceOfferings = serviceOfferings;
        this.uavs = uavs;
        this.equipmentDao = equipmentDao;
        this.systemConfig = systemConfig;
        this.mapper = mapper;
    }

    List<MarketplaceListingResponse> listMyListings(ProviderProfile provider) {
        if (provider == null) return List.of();
        return listings.findByProviderIdOrderByCreatedAtDesc(provider.getId()).stream()
                .filter(l -> !l.isDeleted())
                .map(mapper::toListingResponse)
                .toList();
    }

    MarketplaceListingResponse createListing(
            ProviderProfile provider, MarketplaceListingUpsertRequest request) {
        if (provider.getVerificationStatus() == ProviderVerificationStatus.SUSPENDED) {
            throw SystemException.forbidden("Đối tác đang bị tạm đình chỉ.", "PROVIDER_SUSPENDED");
        }
        MarketplaceListing listing = new MarketplaceListing();
        listing.setProvider(provider);
        listing.setSlug(
                MarketplaceSlugOperations.uniqueSlug(
                        request.title(), "listing", listings::existsBySlug));
        applyListingFields(listing, request);
        listing.setModerationStatus(
                Boolean.TRUE.equals(request.submitForReview())
                        ? ListingModerationStatus.PENDING_REVIEW
                        : ListingModerationStatus.DRAFT);
        MarketplaceListing saved = listings.save(listing);
        return mapper.toListingResponse(saved);
    }

    MarketplaceListingResponse updateListing(
            ProviderProfile provider, Long listingId, MarketplaceListingUpsertRequest request) {
        MarketplaceListing listing = requireOwnedListing(listingId, provider);
        List<Object> visibleBefore = customerVisibleFields(listing);
        applyListingFields(listing, request);
        ListingModerationStatus status = listing.getModerationStatus();
        boolean live =
                status == ListingModerationStatus.PUBLISHED
                        || status == ListingModerationStatus.PAUSED;
        if (live && !visibleBefore.equals(customerVisibleFields(listing))) {
            // Live content edits go back through moderation; PAUSED included so pause-edit-resume
            // cannot bypass review.
            listing.setModerationStatus(ListingModerationStatus.PENDING_REVIEW);
        } else if (Boolean.TRUE.equals(request.submitForReview())
                && status != ListingModerationStatus.PUBLISHED) {
            listing.setModerationStatus(ListingModerationStatus.PENDING_REVIEW);
        }
        return mapper.toListingResponse(listings.save(listing));
    }

    private static List<Object> customerVisibleFields(MarketplaceListing l) {
        return Arrays.asList(
                l.getTitle(),
                l.getSummary(),
                l.getDescription(),
                l.getListingType(),
                l.getMissionType(),
                l.getPricingModel(),
                amount(l.getBasePriceVnd()),
                amount(l.getMinBookingUnits()),
                amount(l.getSecurityDepositVnd()),
                l.getProvince(),
                l.getServiceRadiusKm(),
                l.getEquipmentSpecs(),
                l.getDeliverablesSummary(),
                l.getCoverImageUrl(),
                l.getOnSiteSlaHours(),
                l.getDeliverySlaHours(),
                l.getCategoryService() != null ? l.getCategoryService().getId() : null);
    }

    private static BigDecimal amount(BigDecimal value) {
        return value == null ? null : value.stripTrailingZeros();
    }

    MarketplaceListingResponse toggleListingPause(ProviderProfile provider, Long listingId) {
        MarketplaceListing listing = requireOwnedListing(listingId, provider);
        if (listing.getModerationStatus() == ListingModerationStatus.PUBLISHED) {
            listing.setModerationStatus(ListingModerationStatus.PAUSED);
        } else if (listing.getModerationStatus() == ListingModerationStatus.PAUSED) {
            if (provider.getVerificationStatus() != ProviderVerificationStatus.VERIFIED) {
                throw SystemException.conflict(
                        "Hồ sơ đối tác phải ở trạng thái Đã xác minh mới có thể mở lại tin đăng.",
                        "PROVIDER_NOT_VERIFIED");
            }
            listing.setModerationStatus(ListingModerationStatus.PUBLISHED);
        } else {
            throw SystemException.conflict(
                    "Chỉ tin đăng Đang hiển thị hoặc Tạm dừng mới đổi trạng thái được.",
                    "INVALID_LISTING_STATE");
        }
        return mapper.toListingResponse(listings.save(listing));
    }

    ProviderFleetSummaryResponse getMyFleet(ProviderProfile provider) {
        if (provider == null) return new ProviderFleetSummaryResponse(List.of(), List.of());
        var myUavs =
                uavs.findByProviderIdOrderByIdDesc(provider.getId()).stream()
                        .filter(u -> u.getStatus() != UavStatus.INACTIVE)
                        .map(mapper::toUavResponse)
                        .toList();
        var myEquipment =
                equipmentDao.findByProviderIdOrderByIdDesc(provider.getId()).stream()
                        .filter(e -> e.getStatus() != EquipmentStatus.INACTIVE)
                        .map(mapper::toEquipmentResponse)
                        .toList();
        return new ProviderFleetSummaryResponse(myUavs, myEquipment);
    }

    ProviderUavResponse registerProviderUav(
            ProviderProfile provider, ProviderUavCreateRequest request) {
        String serial = request.serialNumber().trim();
        if (uavs.existsBySerialNumber(serial)) {
            throw SystemException.conflict("Số serial UAV đã tồn tại trên hệ thống.")
                    .at("serialNumber");
        }
        Uav uav = new Uav(request.model().trim(), serial, request.manufacturer().trim());
        uav.setRegistrationNumber(request.registrationNumber().trim());
        uav.setMaxTakeoffWeightKg(request.maxTakeoffWeightKg());
        uav.setProvider(provider);
        uav.setStatus(UavStatus.AVAILABLE);
        return mapper.toUavResponse(uavs.save(uav));
    }

    ProviderEquipmentResponse registerProviderEquipment(
            ProviderProfile provider, ProviderEquipmentCreateRequest request) {
        String serial = MarketplaceProviderOperations.trimOrNull(request.serialNumber());
        if (serial != null && equipmentDao.existsBySerialNumber(serial)) {
            throw SystemException.conflict("Số serial thiết bị đã tồn tại.").at("serialNumber");
        }
        Equipment eq = new Equipment(request.name().trim(), request.type(), serial, null);
        eq.setProvider(provider);
        eq.setQuantity(request.quantity());
        eq.setAvailableQuantity(request.quantity());
        eq.setReservedQuantity(0);
        eq.setStatus(EquipmentStatus.ACTIVE);
        return mapper.toEquipmentResponse(equipmentDao.save(eq));
    }

    private void applyListingFields(
            MarketplaceListing listing, MarketplaceListingUpsertRequest request) {
        if (request.categoryServiceId() != null) {
            ServiceOffering cat =
                    serviceOfferings
                            .findById(request.categoryServiceId())
                            .orElseThrow(
                                    () ->
                                            SystemException.notFound("SERVICE_NOT_FOUND")
                                                    .at("categoryServiceId"));
            listing.setCategoryService(cat);
        } else {
            listing.setCategoryService(null);
        }
        int defaultRadius =
                SystemConfigurationOperations.intOrDefault(
                        systemConfig, "marketplace.default_service_radius_km", 100);
        MarketplaceProviderOperations.applyListingCoreFields(listing, request, defaultRadius);
    }

    private MarketplaceListing requireOwnedListing(Long listingId, ProviderProfile provider) {
        return listings.findWithDetailsById(listingId)
                .filter(l -> !l.isDeleted())
                .filter(
                        l ->
                                l.getProvider() != null
                                        && Objects.equals(
                                                l.getProvider().getId(), provider.getId()))
                .orElseThrow(() -> SystemException.notFound("LISTING_NOT_FOUND"));
    }
}
