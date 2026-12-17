package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IMediaAssetDao;
import com.uav.platform.dao.IProviderDocumentDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.MediaUploadRequest;
import com.uav.platform.dto.response.MediaAssetResponse;
import com.uav.platform.dto.response.SignedMediaUrlResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.MediaAsset;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.enums.MediaType;
import com.uav.platform.enums.MediaVisibility;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.MediaService;
import com.uav.platform.service.ObjectStorageService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.Optional;

@ExtendWith(MockitoExtension.class)
class ProviderDocumentMediaServiceTest {

    @Mock private IUserDao users;
    @Mock private IProviderProfileDao providers;
    @Mock private IProviderDocumentDao documents;
    @Mock private IMediaAssetDao mediaAssets;
    @Mock private MediaService mediaService;
    @Mock private ObjectStorageService storage;

    private ProviderDocumentMediaServiceImpl service;
    private ProviderProfile ownedProvider;

    @BeforeEach
    void setUp() {
        service =
                new ProviderDocumentMediaServiceImpl(
                        users, providers, documents, mediaAssets, mediaService, storage);
        AppUser owner = new AppUser();
        owner.setId(4L);
        owner.setUsername("demo_fleet");

        ownedProvider = new ProviderProfile();
        ownedProvider.setId(42L);
        ownedProvider.setUser(owner);
        ownedProvider.setVerificationStatus(ProviderVerificationStatus.DRAFT);

        lenient().when(users.findByUsername("demo_fleet")).thenReturn(Optional.of(owner));
        lenient().when(providers.findByUserId(4L)).thenReturn(Optional.of(ownedProvider));
    }

    @Test
    void requestUploadUrlRegistersPrivateProviderDocumentMedia() {
        MediaAssetResponse registered =
                new MediaAssetResponse(
                        99L,
                        "cccd.jpg",
                        "image/uuid-cccd.jpg",
                        "image/jpeg",
                        120_000L,
                        MediaType.IMAGE,
                        "PROVIDER_DOCUMENT",
                        "42",
                        "demo_fleet",
                        MediaVisibility.PRIVATE,
                        "minio",
                        false,
                        LocalDateTime.now(),
                        null);
        SignedMediaUrlResponse signed =
                new SignedMediaUrlResponse(99L, "https://r2.example/put-signed", "upload", 900);

        when(mediaService.register(any(MediaUploadRequest.class), eq("demo_fleet")))
                .thenReturn(registered);
        when(mediaService.uploadUrl(99L)).thenReturn(signed);

        SignedMediaUrlResponse result =
                service.requestUploadUrl(
                        new MediaUploadRequest(
                                "cccd.jpg", "image/jpeg", 120_000L, MediaType.IMAGE, null, null),
                        "demo_fleet");

        assertEquals(99L, result.mediaId());
        assertEquals("https://r2.example/put-signed", result.url());
        ArgumentCaptor<MediaUploadRequest> captor =
                ArgumentCaptor.forClass(MediaUploadRequest.class);
        verify(mediaService).register(captor.capture(), eq("demo_fleet"));
        assertEquals("PROVIDER_DOCUMENT", captor.getValue().linkedEntityType());
        assertEquals("42", captor.getValue().linkedEntityId());
        assertEquals(MediaVisibility.PRIVATE, captor.getValue().visibility());
    }

    @Test
    void requestUploadUrlRejectsUnsupportedMimeTypes() {
        SystemException ex =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.requestUploadUrl(
                                        new MediaUploadRequest(
                                                "clip.mp4",
                                                "video/mp4",
                                                500_000L,
                                                MediaType.VIDEO,
                                                null,
                                                null),
                                        "demo_fleet"));
        assertEquals("KYC_DOCUMENT_INVALID_FILE", ex.getCode());
        verifyNoInteractions(mediaService);
    }

    @Test
    void confirmUploadBlocksForeignProviderMedia() {
        MediaAsset foreign =
                new MediaAsset(
                        "other.pdf",
                        "document/other.pdf",
                        "application/pdf",
                        1024L,
                        MediaType.DOCUMENT,
                        "PROVIDER_DOCUMENT",
                        "999",
                        "other_user",
                        "r2");
        when(mediaAssets.findById(77L)).thenReturn(Optional.of(foreign));

        SystemException ex =
                assertThrows(SystemException.class, () -> service.confirmUpload(77L, "demo_fleet"));
        assertEquals("MEDIA_ACCESS_DENIED", ex.getCode());
    }

    @Test
    void discardUploadDeletesUnattachedOwnedMedia() {
        MediaAsset owned =
                new MediaAsset(
                        "temp.jpg",
                        "image/temp.jpg",
                        "image/jpeg",
                        2048L,
                        MediaType.IMAGE,
                        "PROVIDER_DOCUMENT",
                        "42",
                        "demo_fleet",
                        "r2");
        when(mediaAssets.findById(88L)).thenReturn(Optional.of(owned));
        when(documents.existsByMediaAssetId(88L)).thenReturn(false);

        service.discardUpload(88L, "demo_fleet");

        verify(mediaService).delete(88L, "demo_fleet");
    }

    @Test
    void discardUploadRejectsMediaAlreadyAttachedToDocument() {
        MediaAsset attached =
                new MediaAsset(
                        "attached.pdf",
                        "document/attached.pdf",
                        "application/pdf",
                        2048L,
                        MediaType.DOCUMENT,
                        "PROVIDER_DOCUMENT",
                        "42",
                        "demo_fleet",
                        "r2");
        when(mediaAssets.findById(89L)).thenReturn(Optional.of(attached));
        when(documents.existsByMediaAssetId(89L)).thenReturn(true);

        SystemException ex =
                assertThrows(SystemException.class, () -> service.discardUpload(89L, "demo_fleet"));
        assertEquals("DOCUMENT_MEDIA_IN_USE", ex.getCode());
        verifyNoInteractions(mediaService);
    }

    @Test
    void discardUploadBlocksForeignProviderMedia() {
        MediaAsset foreign =
                new MediaAsset(
                        "foreign.jpg",
                        "image/foreign.jpg",
                        "image/jpeg",
                        1024L,
                        MediaType.IMAGE,
                        "PROVIDER_DOCUMENT",
                        "999",
                        "other_user",
                        "r2");
        when(mediaAssets.findById(90L)).thenReturn(Optional.of(foreign));

        SystemException ex =
                assertThrows(SystemException.class, () -> service.discardUpload(90L, "demo_fleet"));
        assertEquals("MEDIA_ACCESS_DENIED", ex.getCode());
        verifyNoInteractions(mediaService);
    }

    @Test
    void downloadUrlIsNotReadOnlyTransactionSoAuditInsertSucceeds() throws NoSuchMethodException {
        var method =
                ProviderDocumentMediaServiceImpl.class.getMethod(
                        "downloadUrl", Long.class, String.class);
        var tx =
                method.getAnnotation(
                        org.springframework.transaction.annotation.Transactional.class);
        assertTrue(
                tx == null || !tx.readOnly(),
                "downloadUrl delegates to mediaService.downloadUrl which inserts an audit_logs row");
    }

    @Test
    void requestConfirmAndResolveListingCoverImage() {
        MediaAssetResponse registered =
                new MediaAssetResponse(
                        120L,
                        "cover.webp",
                        "image/uuid-cover.webp",
                        "image/webp",
                        350_000L,
                        MediaType.IMAGE,
                        ProviderDocumentMediaServiceImpl.LISTING_COVER_ENTITY_TYPE,
                        "42",
                        "demo_fleet",
                        MediaVisibility.PUBLIC,
                        "r2",
                        false,
                        LocalDateTime.now(),
                        null);
        when(mediaService.register(any(MediaUploadRequest.class), eq("demo_fleet")))
                .thenReturn(registered);
        when(mediaService.uploadUrl(120L))
                .thenReturn(
                        new SignedMediaUrlResponse(
                                120L, "https://r2.example/cover-put", "upload", 900));

        SignedMediaUrlResponse upload =
                service.requestCoverUploadUrl(
                        new MediaUploadRequest(
                                "cover.webp", "image/webp", 350_000L, MediaType.IMAGE, null, null),
                        "demo_fleet");
        assertEquals(120L, upload.mediaId());
        assertEquals("https://r2.example/cover-put", upload.url());

        assertThrows(
                SystemException.class,
                () ->
                        service.requestCoverUploadUrl(
                                new MediaUploadRequest(
                                        "doc.pdf",
                                        "application/pdf",
                                        10_000L,
                                        MediaType.DOCUMENT,
                                        null,
                                        null),
                                "demo_fleet"));

        MediaAsset asset =
                new MediaAsset(
                        "cover.webp",
                        "image/uuid-cover.webp",
                        "image/webp",
                        350_000L,
                        MediaType.IMAGE,
                        ProviderDocumentMediaServiceImpl.LISTING_COVER_ENTITY_TYPE,
                        "42",
                        "demo_fleet",
                        "r2");
        asset.setVisibility(MediaVisibility.PUBLIC);
        asset.setConfirmed(true);
        when(mediaAssets.findById(120L)).thenReturn(Optional.of(asset));
        when(mediaService.confirm(120L, "demo_fleet")).thenReturn(registered);
        when(storage.createSignedDownloadUrl("image/uuid-cover.webp"))
                .thenReturn("https://r2.example/cover-get");

        SignedMediaUrlResponse confirmed = service.confirmCoverUpload(120L, "demo_fleet");
        assertEquals("/api/v1/public/marketplace/covers/120", confirmed.url());
        assertEquals("public", confirmed.operation());
        assertEquals("https://r2.example/cover-get", service.publicCoverSignedUrl(120L));
    }

    @Test
    void requestCoverUploadRejectsOversizedOrSuspendedProvider() {
        SystemException oversized =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.requestCoverUploadUrl(
                                        new MediaUploadRequest(
                                                "big.jpg",
                                                "image/jpeg",
                                                5_000_001L,
                                                MediaType.IMAGE,
                                                null,
                                                null),
                                        "demo_fleet"));
        assertEquals("LISTING_COVER_INVALID_FILE", oversized.getCode());

        ownedProvider.setVerificationStatus(ProviderVerificationStatus.SUSPENDED);
        SystemException suspended =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.requestCoverUploadUrl(
                                        new MediaUploadRequest(
                                                "ok.jpg",
                                                "image/jpeg",
                                                100_000L,
                                                MediaType.IMAGE,
                                                null,
                                                null),
                                        "demo_fleet"));
        assertEquals("PROVIDER_SUSPENDED", suspended.getCode());
    }

    @Test
    void confirmCoverUploadBlocksCrossProviderAndWrongEntityType() {
        MediaAsset otherProviderCover =
                new MediaAsset(
                        "cover.jpg",
                        "image/other.jpg",
                        "image/jpeg",
                        120_000L,
                        MediaType.IMAGE,
                        ProviderDocumentMediaServiceImpl.LISTING_COVER_ENTITY_TYPE,
                        "999",
                        "rival_fleet",
                        "r2");
        when(mediaAssets.findById(201L)).thenReturn(Optional.of(otherProviderCover));
        SystemException crossTenant =
                assertThrows(
                        SystemException.class,
                        () -> service.confirmCoverUpload(201L, "demo_fleet"));
        assertEquals("MEDIA_ACCESS_DENIED", crossTenant.getCode());

        MediaAsset kycDoc =
                new MediaAsset(
                        "kyc.jpg",
                        "image/kyc.jpg",
                        "image/jpeg",
                        120_000L,
                        MediaType.IMAGE,
                        ProviderDocumentMediaServiceImpl.LINKED_ENTITY_TYPE,
                        "42",
                        "demo_fleet",
                        "r2");
        when(mediaAssets.findById(202L)).thenReturn(Optional.of(kycDoc));
        SystemException wrongType =
                assertThrows(
                        SystemException.class,
                        () -> service.confirmCoverUpload(202L, "demo_fleet"));
        assertEquals("MEDIA_ACCESS_DENIED", wrongType.getCode());

        when(mediaAssets.findById(203L)).thenReturn(Optional.empty());
        SystemException missing =
                assertThrows(
                        SystemException.class,
                        () -> service.confirmCoverUpload(203L, "demo_fleet"));
        assertEquals("MEDIA_NOT_FOUND", missing.getCode());
    }

    @Test
    void publicCoverSignedUrlBlocksNonCoverUnconfirmedDeletedOrPrivateMedia() {
        MediaAsset kycAsset =
                new MediaAsset(
                        "kyc.jpg",
                        "image/kyc.jpg",
                        "image/jpeg",
                        50_000L,
                        MediaType.IMAGE,
                        ProviderDocumentMediaServiceImpl.LINKED_ENTITY_TYPE,
                        "42",
                        "demo_fleet",
                        "r2");
        kycAsset.setVisibility(MediaVisibility.PUBLIC);
        kycAsset.setConfirmed(true);
        when(mediaAssets.findById(301L)).thenReturn(Optional.of(kycAsset));
        assertEquals(
                "MEDIA_NOT_FOUND",
                assertThrows(SystemException.class, () -> service.publicCoverSignedUrl(301L))
                        .getCode());

        MediaAsset unconfirmed =
                new MediaAsset(
                        "pending.png",
                        "image/pending.png",
                        "image/png",
                        50_000L,
                        MediaType.IMAGE,
                        ProviderDocumentMediaServiceImpl.LISTING_COVER_ENTITY_TYPE,
                        "42",
                        "demo_fleet",
                        "r2");
        unconfirmed.setVisibility(MediaVisibility.PUBLIC);
        unconfirmed.setConfirmed(false);
        when(mediaAssets.findById(302L)).thenReturn(Optional.of(unconfirmed));
        assertEquals(
                "MEDIA_NOT_FOUND",
                assertThrows(SystemException.class, () -> service.publicCoverSignedUrl(302L))
                        .getCode());

        MediaAsset privateCover =
                new MediaAsset(
                        "private.png",
                        "image/private.png",
                        "image/png",
                        50_000L,
                        MediaType.IMAGE,
                        ProviderDocumentMediaServiceImpl.LISTING_COVER_ENTITY_TYPE,
                        "42",
                        "demo_fleet",
                        "r2");
        privateCover.setVisibility(MediaVisibility.PRIVATE);
        privateCover.setConfirmed(true);
        when(mediaAssets.findById(303L)).thenReturn(Optional.of(privateCover));
        assertEquals(
                "MEDIA_NOT_FOUND",
                assertThrows(SystemException.class, () -> service.publicCoverSignedUrl(303L))
                        .getCode());

        MediaAsset pdfCover =
                new MediaAsset(
                        "bad.pdf",
                        "document/bad.pdf",
                        "application/pdf",
                        50_000L,
                        MediaType.DOCUMENT,
                        ProviderDocumentMediaServiceImpl.LISTING_COVER_ENTITY_TYPE,
                        "42",
                        "demo_fleet",
                        "r2");
        pdfCover.setVisibility(MediaVisibility.PUBLIC);
        pdfCover.setConfirmed(true);
        when(mediaAssets.findById(304L)).thenReturn(Optional.of(pdfCover));
        assertEquals(
                "MEDIA_NOT_FOUND",
                assertThrows(SystemException.class, () -> service.publicCoverSignedUrl(304L))
                        .getCode());
    }
}
