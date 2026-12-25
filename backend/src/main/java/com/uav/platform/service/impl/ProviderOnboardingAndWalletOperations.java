package com.uav.platform.service.impl;

import com.uav.platform.dao.IMediaAssetDao;
import com.uav.platform.dao.IProviderDocumentDao;
import com.uav.platform.dao.IProviderPayoutDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IProviderWalletDao;
import com.uav.platform.dao.IWalletTransactionDao;
import com.uav.platform.dto.request.PayoutCreateRequest;
import com.uav.platform.dto.request.ProviderDocumentCreateRequest;
import com.uav.platform.dto.request.ProviderOnboardingRequest;
import com.uav.platform.dto.response.ProviderDocumentResponse;
import com.uav.platform.dto.response.ProviderPayoutResponse;
import com.uav.platform.dto.response.ProviderProfileResponse;
import com.uav.platform.dto.response.ProviderWalletResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.MediaAsset;
import com.uav.platform.entity.ProviderDocument;
import com.uav.platform.entity.ProviderPayout;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.ProviderWallet;
import com.uav.platform.entity.WalletTransaction;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.ProviderDocumentStatus;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MarketplaceMapper;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.MediaService;
import com.uav.platform.service.SystemConfigService;

import lombok.extern.slf4j.Slf4j;

import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * Isolated provider onboarding, KYC document management, and wallet/payout workflow extracted from
 * {@link MarketplaceProviderServiceImpl}.
 */
@Slf4j
final class ProviderOnboardingAndWalletOperations {

    private final IProviderProfileDao providers;
    private final IProviderDocumentDao documents;
    private final IProviderWalletDao wallets;
    private final IProviderPayoutDao payouts;
    private final IWalletTransactionDao ledger;
    private final MediaService mediaService;
    private final IMediaAssetDao mediaAssets;
    private final MarketplaceEscrowService escrowService;
    private final SystemConfigService systemConfig;
    private final AuditLogService audit;
    private final MarketplaceMapper mapper;

    ProviderOnboardingAndWalletOperations(
            IProviderProfileDao providers,
            IProviderDocumentDao documents,
            IProviderWalletDao wallets,
            IProviderPayoutDao payouts,
            IWalletTransactionDao ledger,
            MediaService mediaService,
            IMediaAssetDao mediaAssets,
            MarketplaceEscrowService escrowService,
            SystemConfigService systemConfig,
            AuditLogService audit,
            MarketplaceMapper mapper) {
        this.providers = providers;
        this.documents = documents;
        this.wallets = wallets;
        this.payouts = payouts;
        this.ledger = ledger;
        this.mediaService = mediaService;
        this.mediaAssets = mediaAssets;
        this.escrowService = escrowService;
        this.systemConfig = systemConfig;
        this.audit = audit;
        this.mapper = mapper;
    }

    Optional<ProviderProfileResponse> findMyProfile(String username) {
        return providers
                .findByUserUsername(username)
                .map(
                        profile ->
                                mapper.toProfileResponse(
                                        profile,
                                        documents.findByProviderIdOrderByCreatedAtDesc(
                                                profile.getId())));
    }

    ProviderProfileResponse upsertMyProfile(
            ProviderOnboardingRequest request, AppUser user, String username) {
        ProviderProfile profile =
                providers
                        .findByUserId(user.getId())
                        .orElseGet(
                                () -> {
                                    ProviderProfile created = new ProviderProfile();
                                    created.setUser(user);
                                    created.setSlug(
                                            MarketplaceSlugOperations.uniqueSlug(
                                                    request.displayName(),
                                                    "provider",
                                                    providers::existsBySlug));
                                    return created;
                                });
        if (profile.getVerificationStatus() == ProviderVerificationStatus.SUSPENDED) {
            throw SystemException.forbidden(
                    "Tài khoản đối tác đang bị tạm đình chỉ, vui lòng liên hệ quản trị viên.",
                    "PROVIDER_SUSPENDED");
        }
        int defaultRadius =
                SystemConfigurationOperations.intOrDefault(
                        systemConfig, "marketplace.default_service_radius_km", 100);
        ProviderVerificationStatus statusBefore = profile.getVerificationStatus();
        MarketplaceProviderOperations.applyProfileFields(profile, request, defaultRadius);
        List<ProviderDocument> currentDocs =
                profile.getId() == null
                        ? List.of()
                        : documents.findByProviderIdOrderByCreatedAtDesc(profile.getId());
        if (profile.getVerificationStatus() == ProviderVerificationStatus.VERIFIED
                && Boolean.TRUE.equals(request.submitForReview())
                && !MarketplaceProviderOperations.unapprovedRequiredDocuments(profile, currentDocs)
                        .isEmpty()) {
            profile.setVerificationStatus(ProviderVerificationStatus.PENDING_REVIEW);
        }
        if (profile.getVerificationStatus() == ProviderVerificationStatus.PENDING_REVIEW
                && (statusBefore != ProviderVerificationStatus.PENDING_REVIEW
                        || Boolean.TRUE.equals(request.submitForReview()))) {
            // Same gate as submitForVerification: clients submit KYC through this upsert path.
            MarketplaceProviderOperations.requireSubmittable(profile, currentDocs);
            // Clear previous rejection feedback once the partner updates and resubmits for review.
            profile.setReviewNote(null);
        }

        ProviderProfile saved = providers.save(profile);
        if (wallets.findByProviderId(saved.getId()).isEmpty()) {
            ProviderWallet wallet = new ProviderWallet();
            wallet.setProvider(saved);
            wallets.save(wallet);
        }
        audit.record(
                user.getId(),
                username,
                AuditAction.UPDATE,
                "PROVIDER_PROFILE",
                saved.getId().toString(),
                saved.getSlug());
        return mapper.toProfileResponse(
                saved, documents.findByProviderIdOrderByCreatedAtDesc(saved.getId()));
    }

    ProviderProfileResponse submitForVerification(ProviderProfile provider, String username) {
        if (provider.getVerificationStatus() == ProviderVerificationStatus.SUSPENDED) {
            throw SystemException.forbidden(
                    "Tài khoản đối tác đang bị tạm đình chỉ, vui lòng liên hệ quản trị viên.",
                    "PROVIDER_SUSPENDED");
        }
        if (provider.getVerificationStatus() == ProviderVerificationStatus.VERIFIED) {
            throw SystemException.conflict(
                    "Hồ sơ đối tác đã được xác minh.", "PROVIDER_ALREADY_VERIFIED");
        }
        List<ProviderDocument> docs =
                documents.findByProviderIdOrderByCreatedAtDesc(provider.getId());
        MarketplaceProviderOperations.requireSubmittable(provider, docs);
        provider.setVerificationStatus(ProviderVerificationStatus.PENDING_REVIEW);
        provider.setReviewNote(null);
        ProviderProfile saved = providers.save(provider);
        audit.record(
                saved.getUser() != null ? saved.getUser().getId() : null,
                username,
                AuditAction.UPDATE,
                "PROVIDER_PROFILE",
                saved.getId().toString(),
                "SUBMIT_VERIFICATION");
        return mapper.toProfileResponse(saved, docs);
    }

    ProviderDocumentResponse addDocument(
            ProviderProfile provider, ProviderDocumentCreateRequest request, String username) {
        if (provider.getVerificationStatus() == ProviderVerificationStatus.SUSPENDED) {
            throw SystemException.forbidden(
                    "Tài khoản đối tác đang bị tạm đình chỉ, không thể cập nhật hồ sơ.",
                    "PROVIDER_SUSPENDED");
        }
        // New documents must carry an uploaded file; external fileUrl links are legacy-only (read).
        if (request.mediaAssetId() == null) {
            throw SystemException.badRequest(
                            "Vui lòng tải ảnh hoặc tệp PDF của giấy tờ.", "DOCUMENT_FILE_REQUIRED")
                    .at("mediaAssetId");
        }
        MarketplaceProviderOperations.requireExpiryRecorded(
                request.documentType(), request.expiresOn());
        ProviderDocument doc = new ProviderDocument();
        doc.setExpiresOn(request.expiresOn());
        doc.setProvider(provider);
        doc.setDocumentType(request.documentType());
        doc.setTitle(request.title().trim());
        doc.setDocumentNumber(MarketplaceProviderOperations.trimOrNull(request.documentNumber()));
        MediaAsset media =
                mediaAssets
                        .findById(request.mediaAssetId())
                        .orElseThrow(
                                () ->
                                        SystemException.notFound("MEDIA_NOT_FOUND")
                                                .at("mediaAssetId"));
        if (media.isDeleted() || !Objects.equals(media.getUploadedBy(), username)) {
            throw SystemException.forbidden(
                            "Không có quyền đính kèm tệp tài liệu của người dùng khác.",
                            "MEDIA_ACCESS_DENIED")
                    .at("mediaAssetId");
        }
        if (!ProviderDocumentMediaServiceImpl.LINKED_ENTITY_TYPE.equals(media.getLinkedEntityType())
                || !String.valueOf(provider.getId()).equals(media.getLinkedEntityId())) {
            throw SystemException.forbidden(
                            "Tệp đính kèm không phải tệp hồ sơ pháp lý của đối tác này.",
                            "MEDIA_ACCESS_DENIED")
                    .at("mediaAssetId");
        }
        if (documents.existsByMediaAssetId(media.getId())) {
            throw SystemException.conflict(
                            "Tệp đã được đính kèm vào một hồ sơ pháp lý khác.",
                            "DOCUMENT_MEDIA_IN_USE")
                    .at("mediaAssetId");
        }
        if (!media.isConfirmed()) {
            throw SystemException.conflict(
                            "Tệp tài liệu chưa hoàn tất xác nhận tải lên. Vui lòng thử lại.",
                            "MEDIA_NOT_CONFIRMED")
                    .at("mediaAssetId");
        }
        doc.setMediaAsset(media);
        doc.setStatus(ProviderDocumentStatus.PENDING);
        return mapper.toDocumentResponse(documents.save(doc));
    }

    void deleteDocument(ProviderProfile provider, Long documentId, String username) {
        if (provider.getVerificationStatus() == ProviderVerificationStatus.SUSPENDED) {
            throw SystemException.forbidden(
                    "Tài khoản đối tác đang bị tạm đình chỉ, không thể xóa hồ sơ.",
                    "PROVIDER_SUSPENDED");
        }
        ProviderDocument doc =
                documents
                        .findByIdAndProviderId(documentId, provider.getId())
                        .orElseThrow(() -> SystemException.notFound("DOCUMENT_NOT_FOUND"));
        if (doc.getStatus() == ProviderDocumentStatus.APPROVED) {
            throw SystemException.conflict(
                    "Không thể xóa giấy tờ đã được phê duyệt.", "DOCUMENT_LOCKED");
        }
        Long mediaId = doc.getMediaAsset() != null ? doc.getMediaAsset().getId() : null;
        documents.delete(doc);
        if (mediaId != null && mediaService != null) {
            Runnable cleanup =
                    () -> {
                        try {
                            mediaService.delete(mediaId, username);
                        } catch (RuntimeException ex) {
                            log.debug(
                                    "Deferring cleanup for deleted document mediaAssetId={}: {}",
                                    mediaId,
                                    ex.getMessage());
                        }
                    };
            if (TransactionSynchronizationManager.isSynchronizationActive()) {
                TransactionSynchronizationManager.registerSynchronization(
                        new TransactionSynchronization() {
                            @Override
                            public void afterCommit() {
                                cleanup.run();
                            }
                        });
            } else {
                cleanup.run();
            }
        }
    }

    ProviderWalletResponse getMyWallet(ProviderProfile provider) {
        ProviderWallet wallet =
                wallets.findByProviderId(provider.getId())
                        .orElseGet(
                                () -> {
                                    ProviderWallet empty = new ProviderWallet();
                                    empty.setProvider(provider);
                                    return empty;
                                });
        List<WalletTransaction> txs =
                wallet.getId() == null
                        ? List.of()
                        : ledger.findTop50ByWalletIdOrderByCreatedAtDescIdDesc(wallet.getId());
        var myPayouts =
                payouts.findByProviderIdOrderByCreatedAtDesc(provider.getId()).stream()
                        .map(mapper::toPayoutResponse)
                        .toList();
        return MarketplaceProviderOperations.buildWalletResponse(
                provider,
                wallet,
                escrowService.effectivePlatformFeeRate(provider.getId()),
                txs.stream().map(mapper::toWalletTransactionResponse).toList(),
                myPayouts);
    }

    ProviderPayoutResponse requestPayout(ProviderProfile provider, PayoutCreateRequest request) {
        MarketplaceProviderOperations.requireBankInfo(provider);
        if (wallets.findByProviderId(provider.getId()).isEmpty()) {
            ProviderWallet created = new ProviderWallet();
            created.setProvider(provider);
            wallets.saveAndFlush(created);
        }
        ProviderWallet wallet = wallets.findByProviderIdForUpdate(provider.getId()).orElseThrow();
        BigDecimal minPayout =
                BigDecimal.valueOf(
                        SystemConfigurationOperations.longOrDefault(
                                systemConfig, "marketplace.min_payout_vnd", 100_000L));
        BigDecimal maxPayout =
                BigDecimal.valueOf(
                        SystemConfigurationOperations.longOrDefault(
                                systemConfig, "marketplace.max_payout_vnd", 500_000_000L));
        BigDecimal amount =
                MarketplaceProviderOperations.validatePayoutAmount(
                        wallet, request, minPayout, maxPayout);

        wallet.setAvailableBalanceVnd(wallet.getAvailableBalanceVnd().subtract(amount));
        wallet.setPendingPayoutVnd(wallet.getPendingPayoutVnd().add(amount));
        wallets.save(wallet);

        ProviderPayout saved =
                payouts.save(
                        MarketplaceProviderOperations.buildPayout(
                                provider, amount, request.providerNote()));
        ledger.save(MarketplaceProviderOperations.buildPayoutLedgerTx(wallet, saved, amount));
        return mapper.toPayoutResponse(saved);
    }
}
