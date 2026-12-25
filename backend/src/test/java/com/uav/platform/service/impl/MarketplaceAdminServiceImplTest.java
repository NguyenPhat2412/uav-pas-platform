package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IMarketplaceListingDao;
import com.uav.platform.dao.IProviderDocumentDao;
import com.uav.platform.dao.IProviderPayoutDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IProviderWalletDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.IWalletTransactionDao;
import com.uav.platform.dao.base.HibernateSpecification;
import com.uav.platform.dto.request.ListingModerationRequest;
import com.uav.platform.dto.request.PayoutProcessRequest;
import com.uav.platform.dto.request.ProviderDocumentModerationRequest;
import com.uav.platform.dto.request.ProviderModerationRequest;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.MarketplaceListing;
import com.uav.platform.entity.MediaAsset;
import com.uav.platform.entity.ProviderDocument;
import com.uav.platform.entity.ProviderPayout;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.ProviderWallet;
import com.uav.platform.entity.WalletTransaction;
import com.uav.platform.enums.ListingModerationStatus;
import com.uav.platform.enums.PayoutStatus;
import com.uav.platform.enums.ProviderDocumentStatus;
import com.uav.platform.enums.ProviderDocumentType;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MarketplaceMapper;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.ObjectStorageService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

class MarketplaceAdminServiceImplTest {

    private IProviderProfileDao providers;
    private IProviderDocumentDao documents;
    private IMarketplaceListingDao listings;
    private IProviderWalletDao wallets;
    private IProviderPayoutDao payouts;
    private IWalletTransactionDao ledger;
    private IUserDao users;
    private AuditLogService audit;
    private MarketplaceMapper mapper;
    private MarketplaceAdminServiceImpl service;

    @BeforeEach
    void setUp() {
        providers = mock(IProviderProfileDao.class);
        documents = mock(IProviderDocumentDao.class);
        listings = mock(IMarketplaceListingDao.class);
        wallets = mock(IProviderWalletDao.class);
        payouts = mock(IProviderPayoutDao.class);
        ledger = mock(IWalletTransactionDao.class);
        users = mock(IUserDao.class);
        audit = mock(AuditLogService.class);
        mapper = new MarketplaceMapper();
        service =
                new MarketplaceAdminServiceImpl(
                        providers, documents, listings, wallets, payouts, ledger, users, audit,
                        mapper);
        AppUser admin = new AppUser();
        admin.setId(1L);
        admin.setUsername("admin");
        when(users.findByUsername("admin")).thenReturn(Optional.of(admin));
    }

    @Test
    @SuppressWarnings("unchecked")
    void listProvidersBatchLoadsDocumentsAndHandlesEmptyPage() {
        ProviderProfile p = provider(10L, ProviderVerificationStatus.PENDING_REVIEW);
        ProviderDocument doc = doc(100L, p, ProviderDocumentStatus.PENDING);

        when(providers.findAll(any(HibernateSpecification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(p)));
        when(documents.findByProviderIdInOrderByCreatedAtDesc(List.of(10L)))
                .thenReturn(List.of(doc));

        var page =
                service.listProviders(
                        ProviderVerificationStatus.PENDING_REVIEW, "sky", PageRequest.of(0, 20));
        assertEquals(1, page.content().size());
        assertEquals(1, page.content().get(0).documents().size());

        when(providers.findAll(any(HibernateSpecification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));
        var empty = service.listProviders(null, null, PageRequest.of(0, 100));
        assertTrue(empty.content().isEmpty());
    }

    @Test
    void listAndModerateProviderDocumentsCoversApprovalRejectionAndErrors() {
        ProviderProfile p = provider(19L, ProviderVerificationStatus.PENDING_REVIEW);
        ProviderDocument d = doc(190L, p, ProviderDocumentStatus.PENDING);

        when(providers.existsById(999L)).thenReturn(false);
        assertThrows(SystemException.class, () -> service.listProviderDocuments(999L));

        when(providers.existsById(19L)).thenReturn(true);
        when(documents.findByProviderIdOrderByCreatedAtDesc(19L)).thenReturn(List.of(d));
        var listed = service.listProviderDocuments(19L);
        assertEquals(1, listed.size());
        assertEquals("https://example.com/doc-190.pdf", listed.get(0).downloadUrl());

        when(providers.findById(19L)).thenReturn(Optional.of(p));
        when(documents.findByIdAndProviderId(190L, 19L)).thenReturn(Optional.of(d));
        when(documents.save(any(ProviderDocument.class))).thenAnswer(inv -> inv.getArgument(0));

        // Reject without reviewerNote fails
        SystemException noteReq =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.moderateProviderDocument(
                                        19L,
                                        190L,
                                        new ProviderDocumentModerationRequest(
                                                ProviderDocumentStatus.REJECTED, "   ", null),
                                        "admin"));
        assertEquals("REVIEWER_NOTE_REQUIRED", noteReq.getCode());

        // Reject with reviewerNote succeeds
        var rejected =
                service.moderateProviderDocument(
                        19L,
                        190L,
                        new ProviderDocumentModerationRequest(
                                ProviderDocumentStatus.REJECTED, "Ảnh bị mờ", null),
                        "admin");
        assertEquals(ProviderDocumentStatus.REJECTED, rejected.status());
        assertEquals("Ảnh bị mờ", rejected.reviewerNote());

        // Approve succeeds
        var approved =
                service.moderateProviderDocument(
                        19L,
                        190L,
                        new ProviderDocumentModerationRequest(
                                ProviderDocumentStatus.APPROVED, "Hợp lệ", null),
                        "admin");
        assertEquals(ProviderDocumentStatus.APPROVED, approved.status());

        // Missing doc throws notFound
        when(documents.findByIdAndProviderId(999L, 19L)).thenReturn(Optional.empty());
        assertThrows(
                SystemException.class,
                () ->
                        service.moderateProviderDocument(
                                19L,
                                999L,
                                new ProviderDocumentModerationRequest(
                                        ProviderDocumentStatus.APPROVED, null, null),
                                "admin"));
    }

    @Test
    void moderateProviderVerifiedRequiresApprovedDocsAndBankAndInitializesWallet() {
        ProviderProfile p = verifiableProvider(11L, ProviderVerificationStatus.PENDING_REVIEW);
        List<ProviderDocument> docs = approvedRequiredDocs(p);
        ProviderDocument pendingExtra = doc(150L, p, ProviderDocumentStatus.PENDING);
        java.util.ArrayList<ProviderDocument> all = new java.util.ArrayList<>(docs);
        all.add(pendingExtra);
        NotificationEventOperations events = mock(NotificationEventOperations.class);
        org.springframework.test.util.ReflectionTestUtils.setField(
                service, "notificationEvents", events);

        when(providers.findById(11L)).thenReturn(Optional.of(p));
        when(providers.save(any(ProviderProfile.class))).thenAnswer(inv -> inv.getArgument(0));
        when(documents.findByProviderIdOrderByCreatedAtDesc(11L)).thenReturn(all);
        when(wallets.findByProviderId(11L)).thenReturn(Optional.empty());

        var res =
                service.moderateProvider(
                        11L,
                        new ProviderModerationRequest(
                                ProviderVerificationStatus.VERIFIED,
                                "Hồ sơ hợp lệ",
                                new BigDecimal("0.0800")),
                        "admin");

        assertEquals(ProviderVerificationStatus.VERIFIED, res.verificationStatus());
        assertEquals("admin", res.verifiedBy());
        assertNotNull(res.verifiedAt());
        // No blanket auto-approval and no copying of the profile note into documents.
        assertEquals(ProviderDocumentStatus.PENDING, pendingExtra.getStatus());
        assertNull(pendingExtra.getReviewerNote());
        verify(documents, never()).save(any(ProviderDocument.class));
        verify(wallets).save(any(ProviderWallet.class));
        verify(audit)
                .record(
                        eq(1L),
                        eq("admin"),
                        any(),
                        eq("PROVIDER_PROFILE"),
                        eq("11"),
                        eq("VERIFIED"));
        verify(events)
                .notifyUser(
                        eq(1011L),
                        eq("Hồ sơ đối tác đã được xác minh"),
                        eq(
                                "Tài khoản đối tác đã được kích hoạt và ví đối soát đã mở. Bạn có thể đăng gian hàng dịch vụ và nhận đơn."
                                        + " — Ghi chú: Hồ sơ hợp lệ"),
                        any(),
                        eq("PROVIDER"),
                        eq(11L));

        // A note/commission-only edit on an already verified provider does not re-announce it.
        service.moderateProvider(
                11L,
                new ProviderModerationRequest(
                        ProviderVerificationStatus.VERIFIED,
                        "Hồ sơ hợp lệ",
                        new BigDecimal("0.07")),
                "admin");
        verify(events, times(1))
                .notifyUser(
                        any(), eq("Hồ sơ đối tác đã được xác minh"), any(), any(), any(), any());
    }

    @Test
    void moderateProviderRejectAndSuspendNotifyProviderWithReason() {
        ProviderProfile p = provider(13L, ProviderVerificationStatus.PENDING_REVIEW);
        NotificationEventOperations events = mock(NotificationEventOperations.class);
        org.springframework.test.util.ReflectionTestUtils.setField(
                service, "notificationEvents", events);
        when(providers.findById(13L)).thenReturn(Optional.of(p));
        when(providers.save(any(ProviderProfile.class))).thenAnswer(inv -> inv.getArgument(0));

        service.moderateProvider(
                13L,
                new ProviderModerationRequest(
                        ProviderVerificationStatus.REJECTED, "Thiếu ảnh CCCD mặt sau", null),
                "admin");
        verify(events)
                .notifyUser(
                        eq(1013L),
                        eq("Hồ sơ đối tác cần bổ sung"),
                        eq("Lý do: Thiếu ảnh CCCD mặt sau."),
                        any(),
                        eq("PROVIDER"),
                        eq(13L));

        p.setVerificationStatus(ProviderVerificationStatus.VERIFIED);
        p.setVerifiedAt(java.time.LocalDateTime.now());
        p.setVerifiedBy("admin");
        MarketplaceListing live = new MarketplaceListing();
        live.setId(501L);
        live.setModerationStatus(ListingModerationStatus.PUBLISHED);
        when(listings.findByProviderIdOrderByCreatedAtDesc(13L)).thenReturn(List.of(live));
        service.moderateProvider(
                13L,
                new ProviderModerationRequest(
                        ProviderVerificationStatus.REJECTED, "Thiếu CCCD bắt buộc.", null),
                "admin");
        assertEquals(ProviderVerificationStatus.REJECTED, p.getVerificationStatus());
        assertNull(p.getVerifiedAt());
        assertNull(p.getVerifiedBy());
        assertEquals(ListingModerationStatus.PAUSED, live.getModerationStatus());

        p.setVerificationStatus(ProviderVerificationStatus.VERIFIED);
        service.moderateProvider(
                13L,
                new ProviderModerationRequest(
                        ProviderVerificationStatus.SUSPENDED, "Vi phạm quy định bay.", null),
                "admin");
        verify(events)
                .notifyUser(
                        eq(1013L),
                        eq("Tài khoản đối tác bị tạm khoá"),
                        eq(
                                "Lý do: Vi phạm quy định bay. Các gian hàng đang hiển thị đã được tạm ẩn."),
                        any(),
                        eq("PROVIDER"),
                        eq(13L));
    }

    @Test
    void rejectingRequiredDocumentDemotesVerifiedProviderAndPausesListings() {
        ProviderProfile p = verifiableProvider(22L, ProviderVerificationStatus.VERIFIED);
        p.setVerifiedAt(java.time.LocalDateTime.now());
        p.setVerifiedBy("admin");
        List<ProviderDocument> docs = approvedRequiredDocs(p);
        ProviderDocument target = docs.get(0);
        MarketplaceListing live = new MarketplaceListing();
        live.setId(502L);
        live.setModerationStatus(ListingModerationStatus.PUBLISHED);

        when(providers.findById(22L)).thenReturn(Optional.of(p));
        when(documents.findByIdAndProviderId(target.getId(), 22L)).thenReturn(Optional.of(target));
        when(documents.save(any(ProviderDocument.class))).thenAnswer(inv -> inv.getArgument(0));
        when(documents.findByProviderIdOrderByCreatedAtDesc(22L)).thenReturn(docs);
        when(providers.save(any(ProviderProfile.class))).thenAnswer(inv -> inv.getArgument(0));
        when(listings.findByProviderIdOrderByCreatedAtDesc(22L)).thenReturn(List.of(live));

        service.moderateProviderDocument(
                22L,
                target.getId(),
                new ProviderDocumentModerationRequest(
                        ProviderDocumentStatus.REJECTED, "CCCD bị mờ, vui lòng nộp lại", null),
                "admin");

        assertEquals(ProviderVerificationStatus.REJECTED, p.getVerificationStatus());
        assertNull(p.getVerifiedAt());
        assertNull(p.getVerifiedBy());
        assertEquals("CCCD bị mờ, vui lòng nộp lại", p.getReviewNote());
        assertEquals(ListingModerationStatus.PAUSED, live.getModerationStatus());
    }

    @Test
    void moderateProviderDocumentNotifiesProviderWithDocumentLabel() {
        ProviderProfile p = provider(14L, ProviderVerificationStatus.PENDING_REVIEW);
        ProviderDocument d = doc(140L, p, ProviderDocumentStatus.PENDING);
        NotificationEventOperations events = mock(NotificationEventOperations.class);
        org.springframework.test.util.ReflectionTestUtils.setField(
                service, "notificationEvents", events);
        when(providers.findById(14L)).thenReturn(Optional.of(p));
        when(documents.findByIdAndProviderId(140L, 14L)).thenReturn(Optional.of(d));
        when(documents.save(any(ProviderDocument.class))).thenAnswer(inv -> inv.getArgument(0));

        service.moderateProviderDocument(
                14L,
                140L,
                new ProviderDocumentModerationRequest(ProviderDocumentStatus.APPROVED, null, null),
                "admin");
        verify(events)
                .notifyUser(
                        eq(1014L),
                        eq("Giấy tờ đã được duyệt: Chứng chỉ điều khiển UAV"),
                        eq("\"Chứng chỉ bay UAV\" đã được quản trị viên duyệt."),
                        any(),
                        eq("PROVIDER"),
                        eq(14L));

        service.moderateProviderDocument(
                14L,
                140L,
                new ProviderDocumentModerationRequest(
                        ProviderDocumentStatus.REJECTED, "Ảnh bị mờ, thiếu số hiệu", null),
                "admin");
        verify(events)
                .notifyUser(
                        eq(1014L),
                        eq("Giấy tờ cần nộp lại: Chứng chỉ điều khiển UAV"),
                        eq(
                                "Lý do: Ảnh bị mờ, thiếu số hiệu. Vui lòng tải lại ảnh hoặc tệp PDF của giấy tờ trong hồ sơ đối tác."),
                        any(),
                        eq("PROVIDER"),
                        eq(14L));
    }

    @Test
    void moderateProviderVerifiedRejectsMissingUnapprovedDocsOrBankInfo() {
        ProviderProfile p = verifiableProvider(16L, ProviderVerificationStatus.PENDING_REVIEW);
        when(providers.findById(16L)).thenReturn(Optional.of(p));
        ProviderModerationRequest verify =
                new ProviderModerationRequest(ProviderVerificationStatus.VERIFIED, null, null);

        when(documents.findByProviderIdOrderByCreatedAtDesc(16L)).thenReturn(List.of());
        SystemException missing =
                assertThrows(
                        SystemException.class,
                        () -> service.moderateProvider(16L, verify, "admin"));
        assertEquals("REQUIRED_DOCUMENTS_MISSING", missing.getCode());
        assertEquals(409, missing.getStatus().value());

        List<ProviderDocument> docs = approvedRequiredDocs(p);
        docs.get(0).setStatus(ProviderDocumentStatus.PENDING);
        when(documents.findByProviderIdOrderByCreatedAtDesc(16L)).thenReturn(docs);
        SystemException unapproved =
                assertThrows(
                        SystemException.class,
                        () -> service.moderateProvider(16L, verify, "admin"));
        assertEquals("REQUIRED_DOCUMENTS_NOT_APPROVED", unapproved.getCode());

        docs.get(0).setStatus(ProviderDocumentStatus.APPROVED);
        p.setBankAccountNumber("  ");
        SystemException bank =
                assertThrows(
                        SystemException.class,
                        () -> service.moderateProvider(16L, verify, "admin"));
        assertEquals("BANK_INFO_REQUIRED", bank.getCode());
        assertEquals(409, bank.getStatus().value());
        assertEquals(ProviderVerificationStatus.PENDING_REVIEW, p.getVerificationStatus());
        verify(providers, never()).save(any());
    }

    @Test
    void moderateProviderEnforcesTransitionWhitelistAndBlocksSelfModeration() {
        ProviderProfile draft = provider(17L, ProviderVerificationStatus.DRAFT);
        when(providers.findById(17L)).thenReturn(Optional.of(draft));
        SystemException fromDraft =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.moderateProvider(
                                        17L,
                                        new ProviderModerationRequest(
                                                ProviderVerificationStatus.VERIFIED, null, null),
                                        "admin"));
        assertEquals("INVALID_PROVIDER_TRANSITION", fromDraft.getCode());

        draft.setVerificationStatus(ProviderVerificationStatus.VERIFIED);
        SystemException toPending =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.moderateProvider(
                                        17L,
                                        new ProviderModerationRequest(
                                                ProviderVerificationStatus.PENDING_REVIEW,
                                                null,
                                                null),
                                        "admin"));
        assertEquals("INVALID_PROVIDER_TRANSITION", toPending.getCode());

        draft.setVerificationStatus(ProviderVerificationStatus.REJECTED);
        SystemException rejectedToSuspended =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.moderateProvider(
                                        17L,
                                        new ProviderModerationRequest(
                                                ProviderVerificationStatus.SUSPENDED, null, null),
                                        "admin"));
        assertEquals("INVALID_PROVIDER_TRANSITION", rejectedToSuspended.getCode());

        // Admin can also moderate their own provider profile / documents.
        ProviderDocument ownDoc = doc(170L, draft, ProviderDocumentStatus.PENDING);
        when(documents.findByIdAndProviderId(170L, 17L)).thenReturn(Optional.of(ownDoc));
        when(documents.save(any(ProviderDocument.class))).thenAnswer(inv -> inv.getArgument(0));
        var selfDoc =
                service.moderateProviderDocument(
                        17L,
                        170L,
                        new ProviderDocumentModerationRequest(
                                ProviderDocumentStatus.APPROVED, null, null),
                        "provider_17");
        assertEquals(ProviderDocumentStatus.APPROVED, selfDoc.status());
        verify(providers, never()).save(any());
    }

    @Test
    void moderateProviderRejectedPreservesPerDocumentStatusesAndSavesReviewNote() {
        ProviderProfile p = provider(12L, ProviderVerificationStatus.PENDING_REVIEW);
        ProviderDocument pendingDoc = doc(103L, p, ProviderDocumentStatus.PENDING);
        ProviderDocument approvedDoc = doc(104L, p, ProviderDocumentStatus.APPROVED);

        when(providers.findById(12L)).thenReturn(Optional.of(p));
        when(providers.save(any(ProviderProfile.class))).thenAnswer(inv -> inv.getArgument(0));
        when(documents.findByProviderIdOrderByCreatedAtDesc(12L))
                .thenReturn(List.of(pendingDoc, approvedDoc));

        var res =
                service.moderateProvider(
                        12L,
                        new ProviderModerationRequest(
                                ProviderVerificationStatus.REJECTED,
                                "Cần bổ sung ảnh CCCD rõ nét",
                                null),
                        "admin");

        assertEquals(ProviderVerificationStatus.REJECTED, res.verificationStatus());
        assertEquals("Cần bổ sung ảnh CCCD rõ nét", res.reviewNote());
        assertEquals(ProviderDocumentStatus.PENDING, pendingDoc.getStatus());
        assertEquals(ProviderDocumentStatus.APPROVED, approvedDoc.getStatus());
    }

    @Test
    void moderateProviderSuspendedPausesPublishedListingsOnly() {
        ProviderProfile p = provider(13L, ProviderVerificationStatus.VERIFIED);
        MarketplaceListing published = new MarketplaceListing();
        published.setId(201L);
        published.setProvider(p);
        published.setModerationStatus(ListingModerationStatus.PUBLISHED);
        MarketplaceListing draft = new MarketplaceListing();
        draft.setId(202L);
        draft.setProvider(p);
        draft.setModerationStatus(ListingModerationStatus.DRAFT);

        when(providers.findById(13L)).thenReturn(Optional.of(p));
        when(providers.save(any(ProviderProfile.class))).thenAnswer(inv -> inv.getArgument(0));
        when(listings.findByProviderIdOrderByCreatedAtDesc(13L))
                .thenReturn(List.of(published, draft));
        when(documents.findByProviderIdOrderByCreatedAtDesc(13L)).thenReturn(List.of());

        service.moderateProvider(
                13L,
                new ProviderModerationRequest(
                        ProviderVerificationStatus.SUSPENDED, "Vi phạm SLA", null),
                "admin");

        assertEquals(ListingModerationStatus.PAUSED, published.getModerationStatus());
        assertEquals(ListingModerationStatus.DRAFT, draft.getModerationStatus());
        verify(listings).save(published);
        verify(listings, never()).save(draft);
    }

    @Test
    @SuppressWarnings("unchecked")
    void listAndModerateListingBlocksUnverifiedProviderAndPublishesVerified() {
        ProviderProfile unverified = provider(14L, ProviderVerificationStatus.PENDING_REVIEW);
        MarketplaceListing listing = new MarketplaceListing();
        listing.setId(301L);
        listing.setTitle("Survey LiDAR");
        listing.setProvider(unverified);
        listing.setModerationStatus(ListingModerationStatus.PENDING_REVIEW);

        when(listings.findAll(any(HibernateSpecification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(listing)));
        assertEquals(
                1,
                service.listListings(
                                ListingModerationStatus.PENDING_REVIEW,
                                "lidar",
                                PageRequest.of(0, 10))
                        .content()
                        .size());

        when(listings.findWithDetailsById(301L)).thenReturn(Optional.of(listing));
        SystemException conflict =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.moderateListing(
                                        301L,
                                        new ListingModerationRequest(
                                                ListingModerationStatus.PUBLISHED, "OK", true),
                                        "admin"));
        assertEquals("PROVIDER_NOT_VERIFIED", conflict.getCode());

        unverified.setVerificationStatus(ProviderVerificationStatus.VERIFIED);
        when(listings.save(any(MarketplaceListing.class))).thenAnswer(inv -> inv.getArgument(0));
        var published =
                service.moderateListing(
                        301L,
                        new ListingModerationRequest(
                                ListingModerationStatus.PUBLISHED, "  Approved  ", true),
                        "admin");
        assertEquals(ListingModerationStatus.PUBLISHED, published.moderationStatus());
        assertTrue(published.featured());
    }

    @Test
    @SuppressWarnings("unchecked")
    void listAndProcessPayoutHandlesApproveRejectValidationAndConflict() {
        ProviderProfile p = provider(15L, ProviderVerificationStatus.VERIFIED);
        ProviderWallet wallet = new ProviderWallet();
        wallet.setProvider(p);
        wallet.setAvailableBalanceVnd(new BigDecimal("1000000"));
        wallet.setPendingPayoutVnd(new BigDecimal("500000"));
        wallet.setTotalWithdrawnVnd(BigDecimal.ZERO);

        ProviderPayout pending = new ProviderPayout();
        pending.setId(401L);
        pending.setCode("PO-401");
        pending.setProvider(p);
        pending.setAmountVnd(new BigDecimal("500000"));
        pending.setStatus(PayoutStatus.PENDING);

        when(payouts.findAll(any(HibernateSpecification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(pending)));
        assertEquals(
                1,
                service.listPayouts(PayoutStatus.PENDING, PageRequest.of(0, 10)).content().size());

        when(payouts.findByIdForUpdate(401L)).thenReturn(Optional.of(pending));
        when(wallets.findByProviderIdForUpdate(15L)).thenReturn(Optional.of(wallet));
        when(payouts.save(any(ProviderPayout.class))).thenAnswer(inv -> inv.getArgument(0));

        // Approve without bankTransferRef fails
        assertThrows(
                SystemException.class,
                () ->
                        service.processPayout(
                                401L, new PayoutProcessRequest(true, "   ", "note"), "admin"));

        // Approve with bankTransferRef succeeds
        var paid =
                service.processPayout(
                        401L, new PayoutProcessRequest(true, "UNC-999888", "Đã chuyển"), "admin");
        assertEquals(PayoutStatus.PAID, paid.status());
        assertEquals("UNC-999888", paid.bankTransferRef());
        assertEquals(new BigDecimal("500000"), wallet.getTotalWithdrawnVnd());
        assertEquals(BigDecimal.ZERO, wallet.getPendingPayoutVnd());
        verify(ledger).save(any(WalletTransaction.class));

        // Re-processing already PAID payout fails
        assertThrows(
                SystemException.class,
                () ->
                        service.processPayout(
                                401L, new PayoutProcessRequest(false, null, "no"), "admin"));

        // Reject refunds available balance
        ProviderPayout pending2 = new ProviderPayout();
        pending2.setId(402L);
        pending2.setCode("PO-402");
        pending2.setProvider(p);
        pending2.setAmountVnd(new BigDecimal("300000"));
        pending2.setStatus(PayoutStatus.PENDING);
        wallet.setPendingPayoutVnd(new BigDecimal("200000")); // tests clamp to zero
        when(payouts.findByIdForUpdate(402L)).thenReturn(Optional.of(pending2));

        var rejected =
                service.processPayout(
                        402L, new PayoutProcessRequest(false, null, "Sai STK"), "admin");
        assertEquals(PayoutStatus.REJECTED, rejected.status());
        assertEquals(BigDecimal.ZERO, wallet.getPendingPayoutVnd());
        assertEquals(new BigDecimal("1300000"), wallet.getAvailableBalanceVnd());
    }

    @Test
    @SuppressWarnings("unchecked")
    void listProviderDocumentsResolvesSignedMediaUrlAndHandlesNotFound() {
        ProviderProfile p = provider(20L, ProviderVerificationStatus.PENDING_REVIEW);
        MediaAsset media = new MediaAsset();
        media.setId(77L);
        media.setObjectKey("document/kyc-cert.pdf");
        media.setConfirmed(true);
        media.setDeleted(false);

        ProviderDocument mediaDoc = doc(201L, p, ProviderDocumentStatus.PENDING);
        mediaDoc.setFileUrl(null);
        mediaDoc.setMediaAsset(media);
        mediaDoc.setUpdatedAt(LocalDateTime.of(2026, 11, 20, 10, 0));

        ProviderDocument urlDoc = doc(202L, p, ProviderDocumentStatus.APPROVED);
        urlDoc.setUpdatedAt(LocalDateTime.of(2026, 11, 21, 11, 30));

        ObjectStorageService storage = mock(ObjectStorageService.class);
        when(storage.createSignedDownloadUrl("document/kyc-cert.pdf"))
                .thenReturn("https://storage.local/signed/kyc-cert.pdf?sig=abc");
        ObjectProvider<ObjectStorageService> storageProvider = mock(ObjectProvider.class);
        when(storageProvider.getIfAvailable()).thenReturn(storage);
        mapper.setObjectStorage(storageProvider);

        when(providers.existsById(20L)).thenReturn(true);
        when(documents.findByProviderIdOrderByCreatedAtDesc(20L))
                .thenReturn(List.of(mediaDoc, urlDoc));

        var list = service.listProviderDocuments(20L);
        assertEquals(2, list.size());
        assertEquals(77L, list.get(0).mediaAssetId());
        assertEquals(
                "https://storage.local/signed/kyc-cert.pdf?sig=abc", list.get(0).downloadUrl());
        assertEquals(LocalDateTime.of(2026, 11, 20, 10, 0), list.get(0).updatedAt());
        assertEquals("https://example.com/doc-202.pdf", list.get(1).downloadUrl());
        assertEquals(LocalDateTime.of(2026, 11, 21, 11, 30), list.get(1).updatedAt());

        when(providers.existsById(999L)).thenReturn(false);
        SystemException notFound =
                assertThrows(SystemException.class, () -> service.listProviderDocuments(999L));
        assertEquals("PROVIDER_NOT_FOUND", notFound.getCode());
    }

    @Test
    void moderateProviderDocumentApprovesRejectsAndValidatesNoteAndOwnership() {
        ProviderProfile p = provider(21L, ProviderVerificationStatus.PENDING_REVIEW);
        ProviderDocument d = doc(210L, p, ProviderDocumentStatus.PENDING);

        when(providers.findById(21L)).thenReturn(Optional.of(p));
        when(documents.findByIdAndProviderId(210L, 21L)).thenReturn(Optional.of(d));
        when(documents.save(any(ProviderDocument.class))).thenAnswer(inv -> inv.getArgument(0));

        // Reject without reviewerNote fails
        SystemException noteErr =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.moderateProviderDocument(
                                        21L,
                                        210L,
                                        new ProviderDocumentModerationRequest(
                                                ProviderDocumentStatus.REJECTED, "   ", null),
                                        "admin"));
        assertEquals("REVIEWER_NOTE_REQUIRED", noteErr.getCode());

        // Reject with reviewerNote succeeds
        var rejected =
                service.moderateProviderDocument(
                        21L,
                        210L,
                        new ProviderDocumentModerationRequest(
                                ProviderDocumentStatus.REJECTED, "Bản scan mờ số hiệu", null),
                        "admin");
        assertEquals(ProviderDocumentStatus.REJECTED, rejected.status());
        assertEquals("Bản scan mờ số hiệu", rejected.reviewerNote());

        // Approve succeeds even with optional note
        var approved =
                service.moderateProviderDocument(
                        21L,
                        210L,
                        new ProviderDocumentModerationRequest(
                                ProviderDocumentStatus.APPROVED, "Hợp lệ", null),
                        "admin");
        assertEquals(ProviderDocumentStatus.APPROVED, approved.status());
        assertEquals("Hợp lệ", approved.reviewerNote());
        verify(audit, times(2))
                .record(eq(1L), eq("admin"), any(), eq("PROVIDER_DOCUMENT"), eq("210"), any());

        // Missing or cross-provider doc fails
        when(documents.findByIdAndProviderId(999L, 21L)).thenReturn(Optional.empty());
        SystemException docNotFound =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.moderateProviderDocument(
                                        21L,
                                        999L,
                                        new ProviderDocumentModerationRequest(
                                                ProviderDocumentStatus.APPROVED, "OK", null),
                                        "admin"));
        assertEquals("DOCUMENT_NOT_FOUND", docNotFound.getCode());

        // Missing provider fails
        when(providers.findById(888L)).thenReturn(Optional.empty());
        SystemException provNotFound =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.moderateProviderDocument(
                                        888L,
                                        210L,
                                        new ProviderDocumentModerationRequest(
                                                ProviderDocumentStatus.APPROVED, "OK", null),
                                        "admin"));
        assertEquals("PROVIDER_NOT_FOUND", provNotFound.getCode());
    }

    @Test
    void moderateListingEnforcesTransitionsSelfModerationAndVietnameseLabels() {
        ProviderProfile p = provider(18L, ProviderVerificationStatus.VERIFIED);
        MarketplaceListing listing = new MarketplaceListing();
        listing.setId(302L);
        listing.setTitle("Phun thuốc");
        listing.setProvider(p);
        when(listings.findWithDetailsById(302L)).thenReturn(Optional.of(listing));
        when(listings.save(any(MarketplaceListing.class))).thenAnswer(inv -> inv.getArgument(0));
        NotificationEventOperations events = mock(NotificationEventOperations.class);
        org.springframework.test.util.ReflectionTestUtils.setField(
                service, "notificationEvents", events);

        for (ListingModerationStatus from :
                List.of(ListingModerationStatus.DRAFT, ListingModerationStatus.REJECTED)) {
            listing.setModerationStatus(from);
            SystemException ex =
                    assertThrows(
                            SystemException.class,
                            () ->
                                    service.moderateListing(
                                            302L,
                                            new ListingModerationRequest(
                                                    ListingModerationStatus.PUBLISHED, null, null),
                                            "admin"));
            assertEquals("INVALID_LISTING_TRANSITION", ex.getCode());
        }

        listing.setModerationStatus(ListingModerationStatus.PUBLISHED);
        SystemException backToPending =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.moderateListing(
                                        302L,
                                        new ListingModerationRequest(
                                                ListingModerationStatus.PENDING_REVIEW, null, null),
                                        "admin"));
        assertEquals("INVALID_LISTING_TRANSITION", backToPending.getCode());

        // Admin can also moderate their own listing.
        var selfPaused =
                service.moderateListing(
                        302L,
                        new ListingModerationRequest(
                                ListingModerationStatus.PAUSED, "Ảnh bìa sai", null),
                        "provider_18");
        assertEquals(ListingModerationStatus.PAUSED, selfPaused.moderationStatus());
        verify(events)
                .notifyUser(
                        eq(1018L),
                        eq("Gian hàng tạm ẩn: Phun thuốc"),
                        eq("Lý do: Ảnh bìa sai. Khách hàng tạm thời không thấy gian hàng này."),
                        any(),
                        eq("LISTING"),
                        eq(302L));

        service.moderateListing(
                302L,
                new ListingModerationRequest(ListingModerationStatus.PUBLISHED, null, null),
                "admin");
        verify(events)
                .notifyUser(
                        eq(1018L),
                        eq("Gian hàng đã được duyệt và đang hiển thị: Phun thuốc"),
                        eq("Khách hàng đã có thể tìm thấy và đặt dịch vụ này."),
                        any(),
                        eq("LISTING"),
                        eq(302L));

        service.moderateListing(
                302L,
                new ListingModerationRequest(
                        ListingModerationStatus.REJECTED, "Giá không rõ ràng", null),
                "admin");
        verify(events)
                .notifyUser(
                        eq(1018L),
                        eq("Gian hàng bị từ chối: Phun thuốc"),
                        eq("Lý do: Giá không rõ ràng. Vui lòng chỉnh sửa và gửi duyệt lại."),
                        any(),
                        eq("LISTING"),
                        eq(302L));
    }

    @Test
    void streamProviderDocumentFileServesStoredMediaInlineAndAudits() throws Exception {
        ProviderProfile p = provider(20L, ProviderVerificationStatus.PENDING_REVIEW);
        ProviderDocument d = doc(200L, p, ProviderDocumentStatus.PENDING);
        MediaAsset media = new MediaAsset();
        media.setOriginalName("căn cước.png");
        media.setObjectKey("provider-documents/20/cccd.png");
        media.setContentType("image/png");
        media.setSize(3L);
        media.setConfirmed(true);
        d.setMediaAsset(media);
        when(documents.findByIdAndProviderId(200L, 20L)).thenReturn(Optional.of(d));
        ObjectStorageService storage = mock(ObjectStorageService.class);
        byte[] bytes = {1, 2, 3};
        when(storage.openStream("provider-documents/20/cccd.png", null))
                .thenReturn(
                        new com.uav.platform.dto.record.ObjectStream(
                                new java.io.ByteArrayInputStream(bytes),
                                "image/png",
                                3L,
                                null,
                                null,
                                null));
        @SuppressWarnings("unchecked")
        ObjectProvider<ObjectStorageService> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(storage);
        org.springframework.test.util.ReflectionTestUtils.setField(
                service, "objectStorage", provider);

        var res = service.streamProviderDocumentFile(20L, 200L, "admin");
        assertEquals("image/png", res.getHeaders().getContentType().toString());
        assertEquals(
                "inline; filename=\"can cuoc.png\"; filename*=UTF-8''c%C4%83n%20c%C6%B0%E1%BB%9Bc.png",
                res.getHeaders().getFirst("Content-Disposition"));
        assertEquals("nosniff", res.getHeaders().getFirst("X-Content-Type-Options"));
        assertEquals("private, no-store", res.getHeaders().getCacheControl());
        assertEquals(3L, res.getHeaders().getContentLength());
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        res.getBody().writeTo(out);
        assertArrayEquals(bytes, out.toByteArray());
        verify(audit)
                .record(
                        any(),
                        eq("admin"),
                        eq(com.uav.platform.enums.AuditAction.DOWNLOAD),
                        eq("PROVIDER_DOCUMENT"),
                        eq("200"),
                        any());

        // Non-whitelisted content types are never rendered inline.
        media.setContentType("text/html");
        when(storage.openStream("provider-documents/20/cccd.png", null))
                .thenReturn(
                        new com.uav.platform.dto.record.ObjectStream(
                                new java.io.ByteArrayInputStream(bytes),
                                null,
                                -1,
                                null,
                                null,
                                null));
        var forced = service.streamProviderDocumentFile(20L, 200L, "admin");
        assertEquals("application/octet-stream", forced.getHeaders().getContentType().toString());
        assertTrue(forced.getHeaders().getFirst("Content-Disposition").startsWith("attachment"));
        assertEquals(3L, forced.getHeaders().getContentLength());

        // Legacy link-only documents have nothing stored to stream.
        d.setMediaAsset(null);
        SystemException notStored =
                assertThrows(
                        SystemException.class,
                        () -> service.streamProviderDocumentFile(20L, 200L, "admin"));
        assertEquals("DOCUMENT_FILE_NOT_STORED", notStored.getCode());
        assertEquals(404, notStored.getStatus().value());

        when(documents.findByIdAndProviderId(200L, 21L)).thenReturn(Optional.empty());
        assertThrows(
                SystemException.class,
                () -> service.streamProviderDocumentFile(21L, 200L, "admin"));
    }

    private static ProviderProfile provider(Long id, ProviderVerificationStatus status) {
        AppUser u = new AppUser();
        u.setId(id + 1000);
        u.setUsername("provider_" + id);
        ProviderProfile p = new ProviderProfile();
        p.setId(id);
        p.setUser(u);
        p.setSlug("sky-team-" + id);
        p.setDisplayName("Sky Team " + id);
        p.setVerificationStatus(status);
        return p;
    }

    private static ProviderProfile verifiableProvider(Long id, ProviderVerificationStatus status) {
        ProviderProfile p = provider(id, status);
        p.setProviderType(com.uav.platform.enums.ProviderType.INDIVIDUAL);
        p.setBankName("Vietcombank");
        p.setBankAccountNumber("0071000123456");
        p.setBankAccountHolder("NGUYEN VAN A");
        return p;
    }

    private static List<ProviderDocument> approvedRequiredDocs(ProviderProfile p) {
        java.util.ArrayList<ProviderDocument> docs = new java.util.ArrayList<>();
        long id = p.getId() * 100;
        for (ProviderDocumentType type :
                List.of(
                        ProviderDocumentType.IDENTITY_CARD,
                        ProviderDocumentType.PILOT_CERTIFICATE,
                        ProviderDocumentType.UAV_REGISTRATION,
                        ProviderDocumentType.INSURANCE_POLICY,
                        ProviderDocumentType.PLATFORM_FEE_AGREEMENT)) {
            ProviderDocument d = doc(id++, p, ProviderDocumentStatus.APPROVED);
            d.setDocumentType(type);
            docs.add(d);
        }
        return docs;
    }

    private static ProviderDocument doc(Long id, ProviderProfile p, ProviderDocumentStatus status) {
        ProviderDocument d = new ProviderDocument();
        d.setId(id);
        d.setProvider(p);
        d.setDocumentType(ProviderDocumentType.PILOT_CERTIFICATE);
        d.setTitle("Chứng chỉ bay UAV");
        d.setExpiresOn(java.time.LocalDate.now().plusYears(1));
        d.setFileUrl("https://example.com/doc-" + id + ".pdf");
        d.setStatus(status);
        return d;
    }
}
