package com.uav.platform.mapper;

import com.uav.platform.dto.response.MarketplaceListingResponse;
import com.uav.platform.dto.response.MarketplaceReviewResponse;
import com.uav.platform.dto.response.MissionBidResponse;
import com.uav.platform.dto.response.ProviderBadgeResponse;
import com.uav.platform.dto.response.ProviderDocumentResponse;
import com.uav.platform.dto.response.ProviderEquipmentResponse;
import com.uav.platform.dto.response.ProviderPayoutResponse;
import com.uav.platform.dto.response.ProviderPilotResponse;
import com.uav.platform.dto.response.ProviderProfileResponse;
import com.uav.platform.dto.response.ProviderUavResponse;
import com.uav.platform.dto.response.WalletTransactionResponse;
import com.uav.platform.entity.Equipment;
import com.uav.platform.entity.MarketplaceListing;
import com.uav.platform.entity.MediaAsset;
import com.uav.platform.entity.MissionBid;
import com.uav.platform.entity.MissionReview;
import com.uav.platform.entity.ProviderDocument;
import com.uav.platform.entity.ProviderPayout;
import com.uav.platform.entity.ProviderPilot;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.Uav;
import com.uav.platform.entity.WalletTransaction;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.service.ObjectStorageService;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

@Component
public class MarketplaceMapper {

    @Autowired(required = false)
    private ObjectProvider<ObjectStorageService> objectStorage;

    public void setObjectStorage(ObjectProvider<ObjectStorageService> objectStorage) {
        this.objectStorage = objectStorage;
    }

    public ProviderDocumentResponse toDocumentResponse(ProviderDocument doc) {
        MediaAsset media = doc.getMediaAsset();
        boolean storedMedia = media != null && !media.isDeleted() && media.isConfirmed();
        return new ProviderDocumentResponse(
                doc.getId(),
                doc.getDocumentType(),
                doc.getTitle(),
                doc.getDocumentNumber(),
                doc.getExpiresOn(),
                doc.getFileUrl(),
                media != null ? media.getId() : null,
                resolveDocumentDownloadUrl(doc, media),
                storedMedia ? media.getContentType() : null,
                storedMedia ? media.getOriginalName() : null,
                doc.getStatus(),
                doc.getReviewerNote(),
                doc.getCreatedAt(),
                doc.getUpdatedAt());
    }

    private String resolveDocumentDownloadUrl(ProviderDocument doc, MediaAsset media) {
        if (media != null
                && !media.isDeleted()
                && media.isConfirmed()
                && media.getObjectKey() != null
                && !media.getObjectKey().isBlank()
                && objectStorage != null) {
            ObjectStorageService storage = objectStorage.getIfAvailable();
            if (storage != null) {
                try {
                    String signed = storage.createSignedDownloadUrl(media.getObjectKey());
                    if (signed != null && !signed.isBlank()) {
                        return signed;
                    }
                } catch (RuntimeException ignored) {
                    // Fall back to direct fileUrl if storage signing is unavailable.
                }
            }
        }
        return doc.getFileUrl();
    }

    public ProviderProfileResponse toProfileResponse(
            ProviderProfile profile, List<ProviderDocument> documents) {
        return new ProviderProfileResponse(
                profile.getId(),
                profile.getUser() != null ? profile.getUser().getId() : null,
                profile.getUser() != null ? profile.getUser().getUsername() : null,
                profile.getSlug(),
                profile.getDisplayName(),
                profile.getProviderType(),
                profile.getTaxOrIdNumber(),
                profile.getFlightLicenseNumber(),
                profile.getBio(),
                profile.getProvince(),
                profile.getServiceRadiusKm(),
                profile.getContactPhone(),
                profile.getBankName(),
                profile.getBankAccountNumber(),
                profile.getBankAccountHolder(),
                profile.getVerificationStatus(),
                profile.getReviewNote(),
                profile.getVerifiedAt(),
                profile.getVerifiedBy(),
                profile.getCommissionRateOverride(),
                profile.getRatingAvg(),
                profile.getReviewCount(),
                profile.getCompletedMissionsCount(),
                profile.getCreatedAt(),
                documents == null
                        ? List.of()
                        : documents.stream().map(this::toDocumentResponse).toList());
    }

    public ProviderBadgeResponse toProviderBadge(MarketplaceListing listing) {
        var provider = listing.getProvider();
        boolean verified =
                provider == null
                        || provider.getVerificationStatus() == ProviderVerificationStatus.VERIFIED;
        BigDecimal rating =
                listing.getReviewCount() > 0 || provider == null
                        ? listing.getRatingAvg()
                        : (provider.getRatingAvg() != null
                                ? provider.getRatingAvg()
                                : BigDecimal.ZERO);
        int reviews =
                listing.getReviewCount() > 0 || provider == null
                        ? listing.getReviewCount()
                        : provider.getReviewCount();
        return new ProviderBadgeResponse(
                verified, rating != null ? rating : BigDecimal.ZERO, reviews);
    }

    /** Full listing projection for Admin moderation and Seller Studio. */
    public MarketplaceListingResponse toListingResponse(MarketplaceListing listing) {
        var provider = listing.getProvider();
        var category = listing.getCategoryService();
        return new MarketplaceListingResponse(
                listing.getId(),
                provider != null ? provider.getId() : null,
                provider != null ? provider.getSlug() : null,
                provider != null ? provider.getDisplayName() : "Đối tác đã xác minh UAV PAS",
                provider != null ? provider.getVerificationStatus() : null,
                provider == null,
                category != null ? category.getId() : null,
                category != null ? category.getCode() : null,
                category != null ? category.getName() : null,
                listing.getSlug(),
                listing.getTitle(),
                listing.getSummary(),
                listing.getDescription(),
                listing.getListingType(),
                listing.getMissionType(),
                listing.getPricingModel(),
                listing.getBasePriceVnd(),
                listing.getMinBookingUnits(),
                listing.getSecurityDepositVnd(),
                listing.getProvince(),
                listing.getServiceRadiusKm(),
                listing.getEquipmentSpecs(),
                listing.getDeliverablesSummary(),
                listing.getCoverImageUrl(),
                listing.getOnSiteSlaHours(),
                listing.getDeliverySlaHours(),
                listing.getModerationStatus(),
                listing.getModerationNote(),
                listing.getRatingAvg(),
                listing.getReviewCount(),
                listing.getBookingCount(),
                listing.isFeatured(),
                listing.getCreatedAt(),
                toProviderBadge(listing));
    }

    /** Anonymized listing projection for public/customer marketplace: hides fleet name and slug. */
    public MarketplaceListingResponse toPublicListingResponse(MarketplaceListing listing) {
        var provider = listing.getProvider();
        var category = listing.getCategoryService();
        return new MarketplaceListingResponse(
                listing.getId(),
                null,
                null,
                null,
                provider != null
                        ? provider.getVerificationStatus()
                        : ProviderVerificationStatus.VERIFIED,
                true,
                category != null ? category.getId() : null,
                category != null ? category.getCode() : null,
                category != null ? category.getName() : null,
                listing.getSlug(),
                listing.getTitle(),
                listing.getSummary(),
                listing.getDescription(),
                listing.getListingType(),
                listing.getMissionType(),
                listing.getPricingModel(),
                listing.getBasePriceVnd(),
                listing.getMinBookingUnits(),
                listing.getSecurityDepositVnd(),
                listing.getProvince(),
                listing.getServiceRadiusKm(),
                listing.getEquipmentSpecs(),
                listing.getDeliverablesSummary(),
                listing.getCoverImageUrl(),
                listing.getOnSiteSlaHours(),
                listing.getDeliverySlaHours(),
                listing.getModerationStatus(),
                null,
                listing.getRatingAvg(),
                listing.getReviewCount(),
                listing.getBookingCount(),
                listing.isFeatured(),
                listing.getCreatedAt(),
                toProviderBadge(listing));
    }

    public MarketplaceReviewResponse toReviewResponse(MissionReview review) {
        var mission = review.getMission();
        var customer = review.getCustomer();
        String customerName =
                customer != null
                                && customer.getFullName() != null
                                && !customer.getFullName().isBlank()
                        ? customer.getFullName()
                        : (customer != null ? customer.getUsername() : "Khách hàng đã xác thực");
        return new MarketplaceReviewResponse(
                review.getId(),
                mission != null ? mission.getId() : null,
                mission != null ? mission.getTitle() : null,
                customerName,
                review.getOverallRating(),
                review.getDataQualityRating(),
                review.getTimelinessRating(),
                review.isDeliverablesAccepted(),
                review.getComment(),
                review.getUpdatedAt());
    }

    public ProviderUavResponse toUavResponse(Uav uav) {
        return new ProviderUavResponse(
                uav.getId(),
                uav.getModel(),
                uav.getSerialNumber(),
                uav.getManufacturer(),
                uav.getRegistrationNumber(),
                uav.getMaxTakeoffWeightKg(),
                uav.getStatus(),
                uav.getCreatedAt());
    }

    public ProviderEquipmentResponse toEquipmentResponse(Equipment eq) {
        return new ProviderEquipmentResponse(
                eq.getId(),
                eq.getName(),
                eq.getType(),
                eq.getSerialNumber(),
                eq.getQuantity(),
                eq.getAvailableQuantity(),
                eq.getStatus(),
                eq.getCreatedAt());
    }

    public ProviderPilotResponse toPilotResponse(ProviderPilot pilot, long completedMissionsCount) {
        Long pilotUserId = pilot.getPilotUser() != null ? pilot.getPilotUser().getId() : null;
        return new ProviderPilotResponse(
                pilot.getId(),
                pilot.getProvider() != null ? pilot.getProvider().getId() : null,
                pilotUserId,
                pilotUserId,
                pilot.getFullName(),
                pilot.getEmail(),
                pilot.getPhone(),
                pilot.getLicenseNumber(),
                pilot.getLicenseClass(),
                pilot.getLicenseExpiresOn(),
                pilot.getSpecialization(),
                pilot.getPilotStatus(),
                pilot.getAssignedUav() != null ? pilot.getAssignedUav().getId() : null,
                pilot.getAssignedUav() != null ? pilot.getAssignedUav().getModel() : null,
                completedMissionsCount,
                pilot.getCreatedAt());
    }

    public WalletTransactionResponse toWalletTransactionResponse(WalletTransaction tx) {
        return new WalletTransactionResponse(
                tx.getId(),
                tx.getInvoice() != null ? tx.getInvoice().getId() : null,
                tx.getPayout() != null ? tx.getPayout().getId() : null,
                tx.getTransactionType(),
                tx.getGrossAmountVnd(),
                tx.getFeeAmountVnd(),
                tx.getNetAmountVnd(),
                tx.getBalanceAfterVnd(),
                tx.getDescription(),
                tx.getCreatedAt());
    }

    public ProviderPayoutResponse toPayoutResponse(ProviderPayout payout) {
        var provider = payout.getProvider();
        return new ProviderPayoutResponse(
                payout.getId(),
                payout.getCode(),
                provider != null ? provider.getId() : null,
                provider != null ? provider.getDisplayName() : null,
                payout.getAmountVnd(),
                payout.getBankName(),
                payout.getBankAccountNumber(),
                payout.getBankAccountHolder(),
                payout.getStatus(),
                payout.getProviderNote(),
                payout.getAdminNote(),
                payout.getBankTransferRef(),
                payout.getProcessedBy(),
                payout.getProcessedAt(),
                payout.getCreatedAt());
    }

    public MissionBidResponse toBidResponse(MissionBid bid) {
        var mission = bid.getMission();
        var provider = bid.getProvider();
        return new MissionBidResponse(
                bid.getId(),
                mission != null ? mission.getId() : null,
                mission != null ? mission.getCode() : null,
                mission != null ? mission.getTitle() : null,
                provider != null ? provider.getId() : null,
                provider != null ? provider.getSlug() : null,
                provider != null ? provider.getDisplayName() : null,
                provider != null ? provider.getRatingAvg() : null,
                provider != null ? provider.getCompletedMissionsCount() : 0,
                bid.getProposedPriceVnd(),
                bid.getEstimatedDeliveryHours(),
                bid.getProposalNote(),
                bid.getProposedUavModel(),
                bid.getStatus(),
                bid.getRespondedAt(),
                bid.getCreatedAt());
    }
}
