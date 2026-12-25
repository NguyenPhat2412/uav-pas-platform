package com.uav.platform.service.impl;

import static com.uav.platform.specification.MarketplaceSpecifications.*;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dao.IMarketplaceListingDao;
import com.uav.platform.dao.IProviderDocumentDao;
import com.uav.platform.dao.IProviderPayoutDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IProviderWalletDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.IWalletTransactionDao;
import com.uav.platform.dao.base.HibernateSpecification;
import com.uav.platform.dto.record.ObjectStream;
import com.uav.platform.dto.request.AdminPayoutCreateRequest;
import com.uav.platform.dto.request.ListingModerationRequest;
import com.uav.platform.dto.request.PayoutProcessRequest;
import com.uav.platform.dto.request.ProviderDocumentModerationRequest;
import com.uav.platform.dto.request.ProviderModerationRequest;
import com.uav.platform.dto.response.AdminPayoutSummaryResponse;
import com.uav.platform.dto.response.MarketplaceListingResponse;
import com.uav.platform.dto.response.ProviderDocumentResponse;
import com.uav.platform.dto.response.ProviderPayoutResponse;
import com.uav.platform.dto.response.ProviderProfileResponse;
import com.uav.platform.entity.MarketplaceListing;
import com.uav.platform.entity.MediaAsset;
import com.uav.platform.entity.ProviderDocument;
import com.uav.platform.entity.ProviderPayout;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.ProviderWallet;
import com.uav.platform.entity.WalletTransaction;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.ListingModerationStatus;
import com.uav.platform.enums.PayoutStatus;
import com.uav.platform.enums.ProviderDocumentStatus;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.enums.WalletTransactionType;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MarketplaceMapper;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MarketplaceAdminService;
import com.uav.platform.service.ObjectStorageService;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Transactional
public class MarketplaceAdminServiceImpl implements MarketplaceAdminService {

    private final IProviderProfileDao providers;
    private final IProviderDocumentDao documents;
    private final IMarketplaceListingDao listings;
    private final IProviderWalletDao wallets;
    private final IProviderPayoutDao payouts;
    private final IWalletTransactionDao ledger;
    private final IUserDao users;
    private final AuditLogService audit;
    private final MarketplaceMapper mapper;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private org.springframework.beans.factory.ObjectProvider<
                    com.uav.platform.service.NotificationService>
            notifications;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private NotificationEventOperations notificationEvents;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private org.springframework.beans.factory.ObjectProvider<ObjectStorageService> objectStorage;

    private void notifyProvider(
            ProviderProfile provider,
            String title,
            String content,
            com.uav.platform.enums.NotificationType type,
            String refType,
            Long refId) {
        if (provider == null || provider.getUser() == null || provider.getUser().getId() == null)
            return;
        if (notificationEvents != null) {
            notificationEvents.notifyUser(
                    provider.getUser().getId(), title, content, type, refType, refId);
            return;
        }
        if (notifications == null) return;
        var svc = notifications.getIfAvailable();
        if (svc == null) return;
        try {
            svc.sendNotification(
                    new com.uav.platform.dto.request.CreateNotificationRequest(
                            provider.getUser().getId(), title, content, type, refType, refId));
        } catch (RuntimeException ignored) {
            // Best-effort realtime notification.
        }
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ProviderProfileResponse> listProviders(
            ProviderVerificationStatus status, String keyword, Pageable pageable) {
        HibernateSpecification<ProviderProfile> spec =
                HibernateSpecification.allOf(providerStatus(status), providerKeyword(keyword));
        Pageable sorted =
                PageRequest.of(
                        pageable.getPageNumber(),
                        Math.min(Math.max(pageable.getPageSize(), 1), 50),
                        Sort.by(Sort.Order.desc("updatedAt"), Sort.Order.desc("id")));
        var page = providers.findAll(spec, sorted);
        List<Long> providerIds = page.getContent().stream().map(ProviderProfile::getId).toList();
        var docsByProvider =
                providerIds.isEmpty()
                        ? java.util.Map.<Long, List<ProviderDocument>>of()
                        : documents.findByProviderIdInOrderByCreatedAtDesc(providerIds).stream()
                                .collect(
                                        java.util.stream.Collectors.groupingBy(
                                                d -> d.getProvider().getId(),
                                                java.util.LinkedHashMap::new,
                                                java.util.stream.Collectors.toList()));
        return PageResponse.from(
                page,
                profile ->
                        mapper.toProfileResponse(
                                profile, docsByProvider.getOrDefault(profile.getId(), List.of())));
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProviderDocumentResponse> listProviderDocuments(Long providerId) {
        if (!providers.existsById(providerId)) {
            throw SystemException.notFound("PROVIDER_NOT_FOUND");
        }
        return documents.findByProviderIdOrderByCreatedAtDesc(providerId).stream()
                .map(mapper::toDocumentResponse)
                .toList();
    }

    @Override
    public ProviderDocumentResponse moderateProviderDocument(
            Long providerId,
            Long documentId,
            ProviderDocumentModerationRequest request,
            String adminUsername) {
        ProviderProfile provider =
                providers
                        .findById(providerId)
                        .orElseThrow(() -> SystemException.notFound("PROVIDER_NOT_FOUND"));
        ProviderDocument doc =
                documents
                        .findByIdAndProviderId(documentId, providerId)
                        .orElseThrow(() -> SystemException.notFound("DOCUMENT_NOT_FOUND"));
        String cleanNote = trimOrNull(request.reviewerNote());
        if (request.status() == ProviderDocumentStatus.REJECTED && cleanNote == null) {
            throw SystemException.badRequest(
                            "Vui lòng nhập lý do từ chối tài liệu.", "REVIEWER_NOTE_REQUIRED")
                    .at("reviewerNote");
        }
        if (request.expiresOn() != null) {
            doc.setExpiresOn(request.expiresOn());
        }
        if (request.status() == ProviderDocumentStatus.APPROVED) {
            MarketplaceProviderOperations.requireExpiryRecorded(
                    doc.getDocumentType(), doc.getExpiresOn());
            if (doc.getExpiresOn() != null && doc.getExpiresOn().isBefore(LocalDate.now())) {
                throw SystemException.conflict(
                                "Giấy tờ này đã hết hạn, không thể duyệt.", "DOCUMENT_EXPIRED")
                        .at("expiresOn");
            }
        }
        doc.setStatus(request.status());
        doc.setReviewerNote(truncate(cleanNote, 500));
        ProviderDocument saved = documents.save(doc);
        if (saved.getStatus() == ProviderDocumentStatus.REJECTED
                && provider.getVerificationStatus() == ProviderVerificationStatus.VERIFIED) {
            List<ProviderDocument> allDocs =
                    documents.findByProviderIdOrderByCreatedAtDesc(providerId);
            if (!MarketplaceProviderOperations.unapprovedRequiredDocuments(provider, allDocs)
                    .isEmpty()) {
                provider.setVerificationStatus(ProviderVerificationStatus.REJECTED);
                provider.setVerifiedAt(null);
                provider.setVerifiedBy(null);
                if (cleanNote != null) {
                    provider.setReviewNote(truncate(cleanNote, 500));
                }
                providers.save(provider);
                pausePublishedListings(provider.getId());
            }
        }
        recordAudit(
                adminUsername,
                "PROVIDER_DOCUMENT",
                saved.getId().toString(),
                "providerId="
                        + providerId
                        + ",type="
                        + saved.getDocumentType().name()
                        + ",status="
                        + saved.getStatus().name());
        String label =
                MarketplaceProviderOperations.documentLabels(
                        List.of(saved.getDocumentType().name()));
        if (saved.getStatus() == ProviderDocumentStatus.APPROVED) {
            notifyProvider(
                    provider,
                    "Giấy tờ đã được duyệt: " + label,
                    "\""
                            + saved.getTitle()
                            + "\" đã được quản trị viên duyệt."
                            + noteSuffix(saved.getReviewerNote()),
                    com.uav.platform.enums.NotificationType.SYSTEM,
                    "PROVIDER",
                    provider.getId());
        } else if (saved.getStatus() == ProviderDocumentStatus.REJECTED) {
            notifyProvider(
                    provider,
                    "Giấy tờ cần nộp lại: " + label,
                    reasonOrDefault(saved.getReviewerNote(), "")
                            + " Vui lòng tải lại ảnh hoặc tệp PDF của giấy tờ trong hồ sơ đối tác.",
                    com.uav.platform.enums.NotificationType.SYSTEM,
                    "PROVIDER",
                    provider.getId());
        }
        return mapper.toDocumentResponse(saved);
    }

    @Override
    public ResponseEntity<StreamingResponseBody> streamProviderDocumentFile(
            Long providerId, Long documentId, String adminUsername) {
        ProviderDocument doc =
                documents
                        .findByIdAndProviderId(documentId, providerId)
                        .orElseThrow(() -> SystemException.notFound("DOCUMENT_NOT_FOUND"));
        MediaAsset media = doc.getMediaAsset();
        if (media == null
                || media.isDeleted()
                || !media.isConfirmed()
                || !StringUtils.hasText(media.getObjectKey())) {
            throw SystemException.notFound(
                    "Giấy tờ này không có tệp lưu trên hệ thống.", "DOCUMENT_FILE_NOT_STORED");
        }
        ObjectStorageService storage =
                objectStorage == null ? null : objectStorage.getIfAvailable();
        if (storage == null) {
            throw SystemException.serviceUnavailable(
                    "Kho lưu trữ tệp chưa sẵn sàng.", "STORAGE_UNAVAILABLE");
        }
        audit.record(
                null,
                adminUsername,
                AuditAction.DOWNLOAD,
                "PROVIDER_DOCUMENT",
                doc.getId().toString(),
                media.getObjectKey());
        ObjectStream stream;
        try {
            stream = storage.openStream(media.getObjectKey(), null);
        } catch (RuntimeException ex) {
            throw SystemException.serviceUnavailable(
                    "Không thể đọc tệp giấy tờ từ kho lưu trữ.", "DOCUMENT_FILE_UNAVAILABLE");
        }

        String contentType =
                media.getContentType() == null
                        ? ""
                        : media.getContentType().trim().toLowerCase(java.util.Locale.ROOT);
        // Only the KYC whitelist may render inline; anything else is forced to a download.
        boolean previewable =
                ProviderDocumentMediaServiceImpl.ALLOWED_KYC_MIME.contains(contentType);
        String fileName =
                StringUtils.hasText(media.getOriginalName())
                        ? media.getOriginalName()
                        : "document-" + doc.getId();
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(
                previewable
                        ? org.springframework.http.MediaType.parseMediaType(contentType)
                        : org.springframework.http.MediaType.APPLICATION_OCTET_STREAM);
        headers.setContentDisposition(
                (previewable ? ContentDisposition.inline() : ContentDisposition.attachment())
                        .filename(fileName, StandardCharsets.UTF_8)
                        .build());
        headers.set("X-Content-Type-Options", "nosniff");
        headers.setCacheControl("private, no-store");
        long length = stream.contentLength() >= 0 ? stream.contentLength() : media.getSize();
        if (length >= 0) {
            headers.setContentLength(length);
        }
        StreamingResponseBody body =
                out -> {
                    try (ObjectStream s = stream) {
                        s.body().transferTo(out);
                    }
                };
        return new ResponseEntity<>(body, headers, HttpStatus.OK);
    }

    @Override
    public ProviderProfileResponse moderateProvider(
            Long providerId, ProviderModerationRequest request, String adminUsername) {
        ProviderProfile provider =
                providers
                        .findById(providerId)
                        .orElseThrow(() -> SystemException.notFound("PROVIDER_NOT_FOUND"));
        ProviderVerificationStatus from = provider.getVerificationStatus();
        if (!PROVIDER_TRANSITIONS.getOrDefault(from, Set.of()).contains(request.status())) {
            throw SystemException.conflict(
                    "Không thể chuyển hồ sơ đối tác từ \""
                            + providerStatusLabel(from)
                            + "\" sang \""
                            + providerStatusLabel(request.status())
                            + "\".",
                    "INVALID_PROVIDER_TRANSITION");
        }
        if (request.status() == ProviderVerificationStatus.VERIFIED
                && from != ProviderVerificationStatus.VERIFIED) {
            requireVerifiable(provider);
        }
        provider.setVerificationStatus(request.status());
        String incomingNote = trimOrNull(request.reviewNote());
        if (request.status() == ProviderVerificationStatus.VERIFIED
                && from != ProviderVerificationStatus.VERIFIED
                && incomingNote != null
                && incomingNote.equals(trimOrNull(provider.getReviewNote()))) {
            incomingNote = null;
        }
        provider.setReviewNote(incomingNote);
        if (request.commissionRateOverride() != null) {
            provider.setCommissionRateOverride(request.commissionRateOverride());
        }
        if (request.status() == ProviderVerificationStatus.VERIFIED) {
            if (from != ProviderVerificationStatus.VERIFIED) {
                provider.setVerifiedAt(LocalDateTime.now());
                provider.setVerifiedBy(adminUsername);
            }
            if (wallets.findByProviderId(provider.getId()).isEmpty()) {
                ProviderWallet wallet = new ProviderWallet();
                wallet.setProvider(provider);
                wallets.save(wallet);
            }
        } else if (request.status() == ProviderVerificationStatus.SUSPENDED
                || request.status() == ProviderVerificationStatus.REJECTED) {
            provider.setVerifiedAt(null);
            provider.setVerifiedBy(null);
            pausePublishedListings(provider.getId());
        }
        ProviderProfile saved = providers.save(provider);
        recordAudit(
                adminUsername,
                "PROVIDER_PROFILE",
                saved.getId().toString(),
                request.status().name());
        notifyProviderStatus(saved, from, request.status());
        return mapper.toProfileResponse(
                saved, documents.findByProviderIdOrderByCreatedAtDesc(saved.getId()));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<MarketplaceListingResponse> listListings(
            ListingModerationStatus status, String keyword, Pageable pageable) {
        HibernateSpecification<MarketplaceListing> spec =
                HibernateSpecification.allOf(
                        listingModerationStatus(status), listingKeyword(keyword));
        Pageable sorted =
                PageRequest.of(
                        pageable.getPageNumber(),
                        Math.min(Math.max(pageable.getPageSize(), 1), 50),
                        Sort.by(Sort.Order.desc("updatedAt"), Sort.Order.desc("id")));
        return PageResponse.from(listings.findAll(spec, sorted), mapper::toListingResponse);
    }

    @Override
    public MarketplaceListingResponse moderateListing(
            Long listingId, ListingModerationRequest request, String adminUsername) {
        MarketplaceListing listing =
                listings.findWithDetailsById(listingId)
                        .orElseThrow(() -> SystemException.notFound("LISTING_NOT_FOUND"));
        ListingModerationStatus from = listing.getModerationStatus();
        if (!LISTING_TRANSITIONS.getOrDefault(from, Set.of()).contains(request.status())) {
            throw SystemException.conflict(
                    "Không thể chuyển tin đăng từ \""
                            + listingStatusLabel(from)
                            + "\" sang \""
                            + listingStatusLabel(request.status())
                            + "\".",
                    "INVALID_LISTING_TRANSITION");
        }
        if (request.status() == ListingModerationStatus.PUBLISHED
                && listing.getProvider() != null
                && listing.getProvider().getVerificationStatus()
                        != ProviderVerificationStatus.VERIFIED) {
            throw SystemException.conflict(
                    "Đối tác sở hữu tin đăng chưa được xác minh hồ sơ. Vui lòng duyệt hồ sơ đối tác trước.",
                    "PROVIDER_NOT_VERIFIED");
        }
        listing.setModerationStatus(request.status());
        listing.setModerationNote(trimOrNull(request.moderationNote()));
        listing.setModeratedBy(adminUsername);
        listing.setModeratedAt(LocalDateTime.now());
        if (request.featured() != null) {
            listing.setFeatured(request.featured());
        }
        MarketplaceListing saved = listings.save(listing);
        recordAudit(
                adminUsername,
                "MARKETPLACE_LISTING",
                saved.getId().toString(),
                request.status().name());
        notifyListingStatus(saved, from, request.status());
        return mapper.toListingResponse(saved);
    }

    private void notifyProviderStatus(
            ProviderProfile provider,
            ProviderVerificationStatus from,
            ProviderVerificationStatus to) {
        String note = provider.getReviewNote();
        String title;
        String body;
        switch (to) {
            case VERIFIED -> {
                if (from == ProviderVerificationStatus.VERIFIED)
                    return; // note/commission edit only
                title = "Hồ sơ đối tác đã được xác minh";
                body =
                        "Tài khoản đối tác đã được kích hoạt và ví đối soát đã mở. Bạn có thể đăng gian hàng dịch vụ và nhận đơn."
                                + noteSuffix(note);
            }
            case REJECTED -> {
                title = "Hồ sơ đối tác cần bổ sung";
                body =
                        reasonOrDefault(note, "Vui lòng cập nhật hồ sơ và gửi lại để thẩm định.")
                                + (from == ProviderVerificationStatus.VERIFIED
                                        ? " Các gian hàng tạm ẩn cho đến khi hồ sơ được xác minh lại."
                                        : "");
            }
            case SUSPENDED -> {
                title = "Tài khoản đối tác bị tạm khoá";
                body =
                        reasonOrDefault(note, "Vui lòng liên hệ quản trị viên.")
                                + " Các gian hàng đang hiển thị đã được tạm ẩn.";
            }
            default -> {
                return;
            }
        }
        notifyProvider(
                provider,
                title,
                body,
                com.uav.platform.enums.NotificationType.SYSTEM,
                "PROVIDER",
                provider.getId());
    }

    private void notifyListingStatus(
            MarketplaceListing listing, ListingModerationStatus from, ListingModerationStatus to) {
        String note = listing.getModerationNote();
        String title;
        String body;
        switch (to) {
            case PUBLISHED -> {
                if (from == ListingModerationStatus.PUBLISHED) return; // featured toggle only
                title = "Gian hàng đã được duyệt và đang hiển thị: " + listing.getTitle();
                body = "Khách hàng đã có thể tìm thấy và đặt dịch vụ này." + noteSuffix(note);
            }
            case REJECTED -> {
                title = "Gian hàng bị từ chối: " + listing.getTitle();
                body =
                        reasonOrDefault(note, "Gian hàng chưa đạt yêu cầu kiểm duyệt.")
                                + " Vui lòng chỉnh sửa và gửi duyệt lại.";
            }
            case PAUSED -> {
                title = "Gian hàng tạm ẩn: " + listing.getTitle();
                body =
                        reasonOrDefault(note, "Gian hàng đã được quản trị viên tạm ẩn.")
                                + " Khách hàng tạm thời không thấy gian hàng này.";
            }
            default -> {
                return;
            }
        }
        notifyProvider(
                listing.getProvider(),
                title,
                body,
                com.uav.platform.enums.NotificationType.SYSTEM,
                "LISTING",
                listing.getId());
    }

    private static String reasonOrDefault(String note, String fallback) {
        if (note == null) return fallback;
        return "Lý do: " + note + (note.matches(".*[.!?]$") ? "" : ".");
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ProviderPayoutResponse> listPayouts(
            PayoutStatus status, Pageable pageable) {
        HibernateSpecification<ProviderPayout> spec =
                HibernateSpecification.allOf(payoutStatus(status));
        Pageable sorted =
                PageRequest.of(
                        pageable.getPageNumber(),
                        Math.min(Math.max(pageable.getPageSize(), 1), 50),
                        Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
        return PageResponse.from(payouts.findAll(spec, sorted), mapper::toPayoutResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public AdminPayoutSummaryResponse getPayoutSummary() {
        BigDecimal totalAvailable = BigDecimal.ZERO;
        BigDecimal totalEscrow = BigDecimal.ZERO;
        BigDecimal totalPending = BigDecimal.ZERO;
        BigDecimal totalWithdrawn = BigDecimal.ZERO;
        List<AdminPayoutSummaryResponse.ProviderWalletRow> rows = new ArrayList<>();

        for (ProviderWallet wallet : wallets.findAll()) {
            BigDecimal available = safeAmount(wallet.getAvailableBalanceVnd());
            BigDecimal escrow = safeAmount(wallet.getEscrowHeldVnd());
            BigDecimal pending = safeAmount(wallet.getPendingPayoutVnd());
            BigDecimal withdrawn = safeAmount(wallet.getTotalWithdrawnVnd());

            totalAvailable = totalAvailable.add(available);
            totalEscrow = totalEscrow.add(escrow);
            totalPending = totalPending.add(pending);
            totalWithdrawn = totalWithdrawn.add(withdrawn);

            ProviderProfile provider = wallet.getProvider();
            if (provider != null) {
                rows.add(
                        new AdminPayoutSummaryResponse.ProviderWalletRow(
                                provider.getId(),
                                provider.getDisplayName(),
                                provider.getVerificationStatus() != null
                                        ? provider.getVerificationStatus().name()
                                        : null,
                                provider.getBankName(),
                                provider.getBankAccountNumber(),
                                provider.getBankAccountHolder(),
                                available,
                                escrow,
                                pending,
                                safeAmount(wallet.getTotalEarnedVnd()),
                                withdrawn));
            }
        }

        rows.sort(
                Comparator.comparing(
                                AdminPayoutSummaryResponse.ProviderWalletRow::availableBalanceVnd,
                                Comparator.reverseOrder())
                        .thenComparing(
                                AdminPayoutSummaryResponse.ProviderWalletRow::providerId,
                                Comparator.nullsLast(Comparator.naturalOrder())));

        return new AdminPayoutSummaryResponse(
                totalAvailable, totalEscrow, totalPending, totalWithdrawn, rows);
    }

    @Override
    public ProviderPayoutResponse createPayout(
            AdminPayoutCreateRequest request, String adminUsername) {
        ProviderProfile provider =
                providers
                        .findById(request.providerId())
                        .orElseThrow(() -> SystemException.notFound("PROVIDER_NOT_FOUND"));
        MarketplaceProviderOperations.requireBankInfo(provider);
        ProviderWallet wallet =
                wallets.findByProviderIdForUpdate(provider.getId())
                        .orElseThrow(() -> SystemException.notFound("WALLET_NOT_FOUND"));

        BigDecimal amount = request.amountVnd();
        BigDecimal available = safeAmount(wallet.getAvailableBalanceVnd());
        if (amount == null || amount.signum() <= 0 || amount.compareTo(available) > 0) {
            throw SystemException.badRequest(
                            "Số tiền giải ngân vượt quá số dư khả dụng của đối tác.",
                            "INSUFFICIENT_BALANCE")
                    .at("amountVnd");
        }

        wallet.setAvailableBalanceVnd(available.subtract(amount));

        ProviderPayout payout = MarketplaceProviderOperations.buildPayout(provider, amount, null);
        payout.setAdminNote(trimOrNull(request.adminNote()));

        String transferRef = trimOrNull(request.bankTransferRef());
        ProviderPayout saved;
        if (transferRef != null) {
            if (payouts.existsByBankTransferRefIgnoreCaseAndStatusAndIdNot(
                    transferRef, PayoutStatus.PAID, -1L)) {
                throw SystemException.conflict(
                                "Mã giao dịch ngân hàng (UNC) này đã được dùng cho một lệnh rút tiền khác.",
                                "DUPLICATE_BANK_TRANSFER_REF")
                        .at("bankTransferRef");
            }
            payout.setStatus(PayoutStatus.PAID);
            payout.setBankTransferRef(transferRef);
            payout.setProcessedBy(adminUsername);
            payout.setProcessedAt(LocalDateTime.now());
            wallet.setTotalWithdrawnVnd(safeAmount(wallet.getTotalWithdrawnVnd()).add(amount));

            wallets.save(wallet);
            saved = payouts.save(payout);

            WalletTransaction tx = new WalletTransaction();
            tx.setWallet(wallet);
            tx.setPayout(saved);
            tx.setTransactionType(WalletTransactionType.PAYOUT_COMPLETED);
            tx.setGrossAmountVnd(amount);
            tx.setFeeAmountVnd(BigDecimal.ZERO);
            tx.setNetAmountVnd(amount.negate());
            tx.setBalanceAfterVnd(wallet.getAvailableBalanceVnd());
            tx.setDescription(
                    "Admin giải ngân trực tiếp " + saved.getCode() + " (UNC: " + transferRef + ")");
            ledger.save(tx);

            notifyProvider(
                    provider,
                    "Đã giải ngân " + saved.getCode(),
                    "Quản trị viên đã giải ngân trực tiếp (UNC: " + transferRef + ").",
                    com.uav.platform.enums.NotificationType.PAYMENT,
                    "PAYOUT",
                    saved.getId());
        } else {
            wallet.setPendingPayoutVnd(safeAmount(wallet.getPendingPayoutVnd()).add(amount));

            wallets.save(wallet);
            saved = payouts.save(payout);

            ledger.save(MarketplaceProviderOperations.buildPayoutLedgerTx(wallet, saved, amount));

            notifyProvider(
                    provider,
                    "Đã tạo lệnh giải ngân " + saved.getCode(),
                    "Quản trị viên đã tạo lệnh giải ngân chờ chuyển khoản.",
                    com.uav.platform.enums.NotificationType.PAYMENT,
                    "PAYOUT",
                    saved.getId());
        }

        recordAudit(
                adminUsername,
                "PROVIDER_PAYOUT_CREATE",
                saved.getId().toString(),
                saved.getStatus().name());
        return mapper.toPayoutResponse(saved);
    }

    @Override
    public ProviderPayoutResponse processPayout(
            Long payoutId, PayoutProcessRequest request, String adminUsername) {
        ProviderPayout payout =
                payouts.findByIdForUpdate(payoutId)
                        .orElseThrow(() -> SystemException.notFound("PAYOUT_NOT_FOUND"));
        if (payout.getStatus() != PayoutStatus.PENDING) {
            throw SystemException.conflict(
                    "Lệnh rút tiền đã được xử lý trước đó.", "PAYOUT_ALREADY_PROCESSED");
        }
        ProviderWallet wallet =
                wallets.findByProviderIdForUpdate(payout.getProvider().getId())
                        .orElseThrow(() -> SystemException.notFound("WALLET_NOT_FOUND"));

        BigDecimal amount = payout.getAmountVnd();
        BigDecimal nextPending = wallet.getPendingPayoutVnd().subtract(amount);
        wallet.setPendingPayoutVnd(nextPending.signum() < 0 ? BigDecimal.ZERO : nextPending);

        payout.setAdminNote(trimOrNull(request.adminNote()));
        payout.setProcessedBy(adminUsername);
        payout.setProcessedAt(LocalDateTime.now());

        WalletTransaction tx = new WalletTransaction();
        tx.setWallet(wallet);
        tx.setPayout(payout);
        tx.setGrossAmountVnd(amount);
        tx.setFeeAmountVnd(BigDecimal.ZERO);

        if (request.approve()) {
            if (request.bankTransferRef() == null || request.bankTransferRef().isBlank()) {
                throw SystemException.badRequest(
                                "Nhập mã giao dịch ngân hàng (UNC) khi xác nhận đã chuyển khoản.")
                        .at("bankTransferRef");
            }
            if (payouts.existsByBankTransferRefIgnoreCaseAndStatusAndIdNot(
                    request.bankTransferRef().trim(), PayoutStatus.PAID, payout.getId())) {
                throw SystemException.conflict(
                                "Mã giao dịch ngân hàng (UNC) này đã được dùng cho một lệnh rút tiền khác.",
                                "DUPLICATE_BANK_TRANSFER_REF")
                        .at("bankTransferRef");
            }
            payout.setStatus(PayoutStatus.PAID);
            payout.setBankTransferRef(request.bankTransferRef().trim());
            wallet.setTotalWithdrawnVnd(wallet.getTotalWithdrawnVnd().add(amount));

            tx.setTransactionType(WalletTransactionType.PAYOUT_COMPLETED);
            tx.setNetAmountVnd(BigDecimal.ZERO);
            tx.setBalanceAfterVnd(wallet.getAvailableBalanceVnd());
            tx.setDescription(
                    "Đã giải ngân rút tiền "
                            + payout.getCode()
                            + " (UNC: "
                            + payout.getBankTransferRef()
                            + ")");
        } else {
            if (payout.getAdminNote() == null) {
                throw SystemException.badRequest(
                                "Nhập lý do từ chối lệnh rút tiền để thông báo cho đối tác.",
                                "VALIDATION_ERROR")
                        .at("adminNote");
            }
            payout.setStatus(PayoutStatus.REJECTED);
            wallet.setAvailableBalanceVnd(wallet.getAvailableBalanceVnd().add(amount));

            tx.setTransactionType(WalletTransactionType.PAYOUT_REJECTED);
            tx.setNetAmountVnd(amount);
            tx.setBalanceAfterVnd(wallet.getAvailableBalanceVnd());
            tx.setDescription("Hoàn số dư do từ chối lệnh rút tiền " + payout.getCode());
        }

        wallets.save(wallet);
        ProviderPayout saved = payouts.save(payout);
        ledger.save(tx);
        recordAudit(
                adminUsername,
                "PROVIDER_PAYOUT",
                saved.getId().toString(),
                saved.getStatus().name());
        notifyProvider(
                saved.getProvider(),
                request.approve()
                        ? "Đã giải ngân lệnh rút " + saved.getCode()
                        : "Từ chối lệnh rút " + saved.getCode(),
                request.approve()
                        ? "Khoản rút tiền đã được chuyển khoản (UNC: "
                                + saved.getBankTransferRef()
                                + ")."
                        : "Số dư đã hoàn lại vào Ví khả dụng.",
                com.uav.platform.enums.NotificationType.PAYMENT,
                "PAYOUT",
                saved.getId());
        return mapper.toPayoutResponse(saved);
    }

    /**
     * Admin-driven provider transitions. PENDING_REVIEW is only entered by the provider
     * (re)submitting; self-loops allow note/commission updates without a status change.
     */
    private static final Map<ProviderVerificationStatus, Set<ProviderVerificationStatus>>
            PROVIDER_TRANSITIONS =
                    Map.of(
                            ProviderVerificationStatus.PENDING_REVIEW,
                                    Set.of(
                                            ProviderVerificationStatus.VERIFIED,
                                            ProviderVerificationStatus.REJECTED),
                            ProviderVerificationStatus.REJECTED,
                                    Set.of(
                                            ProviderVerificationStatus.REJECTED,
                                            ProviderVerificationStatus.VERIFIED),
                            ProviderVerificationStatus.VERIFIED,
                                    Set.of(
                                            ProviderVerificationStatus.VERIFIED,
                                            ProviderVerificationStatus.SUSPENDED,
                                            ProviderVerificationStatus.REJECTED),
                            ProviderVerificationStatus.SUSPENDED,
                                    Set.of(
                                            ProviderVerificationStatus.SUSPENDED,
                                            ProviderVerificationStatus.VERIFIED,
                                            ProviderVerificationStatus.REJECTED));

    /** REJECTED/DRAFT listings must be resubmitted (PENDING_REVIEW) by the provider first. */
    private static final Map<ListingModerationStatus, Set<ListingModerationStatus>>
            LISTING_TRANSITIONS =
                    Map.of(
                            ListingModerationStatus.PENDING_REVIEW,
                                    Set.of(
                                            ListingModerationStatus.PUBLISHED,
                                            ListingModerationStatus.REJECTED),
                            ListingModerationStatus.PUBLISHED,
                                    Set.of(
                                            ListingModerationStatus.PUBLISHED,
                                            ListingModerationStatus.PAUSED,
                                            ListingModerationStatus.REJECTED),
                            ListingModerationStatus.PAUSED,
                                    Set.of(
                                            ListingModerationStatus.PAUSED,
                                            ListingModerationStatus.PUBLISHED,
                                            ListingModerationStatus.REJECTED),
                            ListingModerationStatus.REJECTED,
                                    Set.of(ListingModerationStatus.REJECTED));

    private void requireVerifiable(ProviderProfile provider) {
        List<ProviderDocument> docs =
                documents.findByProviderIdOrderByCreatedAtDesc(provider.getId());
        List<String> missing =
                MarketplaceProviderOperations.missingRequiredDocuments(provider, docs);
        if (!missing.isEmpty()) {
            throw SystemException.conflict(
                    "Đối tác còn thiếu hồ sơ pháp lý bắt buộc: "
                            + MarketplaceProviderOperations.documentLabels(missing),
                    "REQUIRED_DOCUMENTS_MISSING");
        }
        List<String> unapproved =
                MarketplaceProviderOperations.unapprovedRequiredDocuments(provider, docs);
        if (!unapproved.isEmpty()) {
            throw SystemException.conflict(
                    "Vui lòng duyệt từng hồ sơ pháp lý bắt buộc trước khi xác minh đối tác: "
                            + MarketplaceProviderOperations.documentLabels(unapproved),
                    "REQUIRED_DOCUMENTS_NOT_APPROVED");
        }
        if (!MarketplaceProviderOperations.hasBankInfo(provider)) {
            throw SystemException.conflict(
                    "Đối tác chưa cập nhật đầy đủ thông tin tài khoản ngân hàng nhận thanh toán.",
                    "BANK_INFO_REQUIRED");
        }
    }

    static String providerStatusLabel(ProviderVerificationStatus status) {
        if (status == null) return "Bản nháp";
        return switch (status) {
            case DRAFT -> "Bản nháp";
            case PENDING_REVIEW -> "Chờ duyệt";
            case VERIFIED -> "Đã xác minh";
            case REJECTED -> "Bị từ chối / cần bổ sung";
            case SUSPENDED -> "Tạm khoá";
        };
    }

    static String listingStatusLabel(ListingModerationStatus status) {
        if (status == null) return "Bản nháp";
        return switch (status) {
            case DRAFT -> "Bản nháp";
            case PENDING_REVIEW -> "Chờ duyệt";
            case PUBLISHED -> "Đang hiển thị";
            case PAUSED -> "Tạm dừng";
            case REJECTED -> "Bị từ chối / cần bổ sung";
        };
    }

    private static String noteSuffix(String note) {
        return note != null ? " — Ghi chú: " + note : "";
    }

    private void pausePublishedListings(Long providerId) {
        for (MarketplaceListing l : listings.findByProviderIdOrderByCreatedAtDesc(providerId)) {
            if (l.getModerationStatus() == ListingModerationStatus.PUBLISHED) {
                l.setModerationStatus(ListingModerationStatus.PAUSED);
                listings.save(l);
            }
        }
    }

    private void recordAudit(String username, String resource, String resourceId, String detail) {
        Long actorId = users.findByUsername(username).map(u -> u.getId()).orElse(null);
        audit.record(actorId, username, AuditAction.UPDATE, resource, resourceId, detail);
    }

    private static BigDecimal safeAmount(BigDecimal value) {
        return value != null ? value : BigDecimal.ZERO;
    }

    private static String trimOrNull(String value) {
        if (value == null || value.isBlank()) return null;
        return value.trim();
    }

    private static String truncate(String value, int maxLen) {
        if (value == null || value.length() <= maxLen) return value;
        return value.substring(0, maxLen);
    }
}
