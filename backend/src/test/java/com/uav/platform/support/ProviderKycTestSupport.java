package com.uav.platform.support;

import com.uav.platform.dao.IMediaAssetDao;
import com.uav.platform.dto.request.ProviderDocumentCreateRequest;
import com.uav.platform.dto.request.ProviderDocumentModerationRequest;
import com.uav.platform.dto.request.ProviderOnboardingRequest;
import com.uav.platform.dto.response.ProviderDocumentResponse;
import com.uav.platform.dto.response.ProviderProfileResponse;
import com.uav.platform.entity.MediaAsset;
import com.uav.platform.enums.MediaType;
import com.uav.platform.enums.ProviderDocumentStatus;
import com.uav.platform.enums.ProviderDocumentType;
import com.uav.platform.service.MarketplaceAdminService;
import com.uav.platform.service.MarketplaceProviderService;
import com.uav.platform.service.impl.ProviderDocumentMediaServiceImpl;

import org.springframework.test.util.AopTestUtils;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * Drives the real KYC flow for integration tests: save a draft profile, upload every required
 * document, submit for review, then have an admin approve each document so the profile can be
 * moved to VERIFIED.
 */
public final class ProviderKycTestSupport {

    private static final List<ProviderDocumentType> ALL_REQUIRED =
            List.of(
                    ProviderDocumentType.IDENTITY_CARD,
                    ProviderDocumentType.BUSINESS_LICENSE,
                    ProviderDocumentType.PILOT_CERTIFICATE,
                    ProviderDocumentType.UAV_REGISTRATION,
                    ProviderDocumentType.INSURANCE_POLICY,
                    ProviderDocumentType.PLATFORM_FEE_AGREEMENT,
                    ProviderDocumentType.TAX_SETTLEMENT_DOSSIER);

    private ProviderKycTestSupport() {}

    /**
     * Persists a confirmed KYC media asset as if the provider had finished the signed upload
     * (upload-url, PUT, upload-confirm) and returns its id for {@code addDocument}.
     */
    public static Long uploadedDocumentMedia(
            MarketplaceProviderService providerService,
            Long providerId,
            String username,
            String fileName) {
        // shortcut: borrows the service's media DAO so existing callers keep their signature.
        IMediaAssetDao mediaAssets =
                (IMediaAssetDao)
                        ReflectionTestUtils.getField(
                                AopTestUtils.<Object>getUltimateTargetObject(providerService),
                                "mediaAssets");
        MediaAsset media =
                new MediaAsset(
                        fileName,
                        "provider-documents/" + providerId + "/" + UUID.randomUUID() + ".pdf",
                        "application/pdf",
                        1024L,
                        MediaType.DOCUMENT,
                        ProviderDocumentMediaServiceImpl.LINKED_ENTITY_TYPE,
                        String.valueOf(providerId),
                        username,
                        "test");
        media.setConfirmed(true);
        return TestTx.call(() -> mediaAssets.save(media)).getId();
    }

    /** Returns the PENDING_REVIEW profile whose required documents are all APPROVED. */
    public static ProviderProfileResponse submitWithApprovedDocuments(
            MarketplaceProviderService providerService,
            MarketplaceAdminService adminService,
            String adminUsername,
            ProviderOnboardingRequest request,
            String username) {
        ProviderProfileResponse draft =
                providerService.upsertMyProfile(
                        new ProviderOnboardingRequest(
                                request.displayName(),
                                request.providerType(),
                                request.taxOrIdNumber(),
                                request.flightLicenseNumber(),
                                request.bio(),
                                request.province(),
                                request.serviceRadiusKm(),
                                request.contactPhone(),
                                request.bankName(),
                                request.bankAccountNumber(),
                                request.bankAccountHolder(),
                                false),
                        username);
        for (ProviderDocumentType type : ALL_REQUIRED) {
            providerService.addDocument(
                    new ProviderDocumentCreateRequest(
                            type,
                            "Hồ sơ " + type.name(),
                            null,
                            java.time.LocalDate.now().plusYears(1),
                            null,
                            uploadedDocumentMedia(
                                    providerService,
                                    draft.id(),
                                    username,
                                    type.name().toLowerCase(Locale.ROOT) + ".pdf")),
                    username);
        }
        ProviderProfileResponse submitted = providerService.upsertMyProfile(request, username);
        for (ProviderDocumentResponse doc : adminService.listProviderDocuments(draft.id())) {
            adminService.moderateProviderDocument(
                    draft.id(),
                    doc.id(),
                    new ProviderDocumentModerationRequest(
                            ProviderDocumentStatus.APPROVED, null, null),
                    adminUsername);
        }
        return submitted;
    }
}
