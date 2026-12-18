package com.uav.platform.service.impl;

import static com.uav.platform.common.constant.MediaConstants.APPLICATION_PDF;
import static com.uav.platform.common.constant.MediaConstants.IMAGE_JPEG;
import static com.uav.platform.common.constant.MediaConstants.IMAGE_PNG;
import static com.uav.platform.common.constant.MediaConstants.IMAGE_WEBP;

import com.uav.platform.config.ApiRoutes;
import com.uav.platform.dao.IMediaAssetDao;
import com.uav.platform.dao.IProviderDocumentDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.MediaUploadRequest;
import com.uav.platform.dto.response.MediaAssetResponse;
import com.uav.platform.dto.response.SignedMediaUrlResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.MediaAsset;
import com.uav.platform.entity.ProviderDocument;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.enums.MediaType;
import com.uav.platform.enums.MediaVisibility;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.MediaService;
import com.uav.platform.service.ObjectStorageService;
import com.uav.platform.service.ProviderDocumentMediaService;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Objects;
import java.util.Set;

/**
 * Handles private KYC document & image uploads for marketplace providers via the platform's
 * ObjectStorageService (MinIO locally, Cloudflare R2 / Google Drive pool in production).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class ProviderDocumentMediaServiceImpl implements ProviderDocumentMediaService {

    public static final String LINKED_ENTITY_TYPE = "PROVIDER_DOCUMENT";
    public static final String LISTING_COVER_ENTITY_TYPE = "MARKETPLACE_LISTING_COVER";
    private static final long MAX_KYC_FILE_BYTES = 25_000_000L;
    private static final long MAX_COVER_FILE_BYTES = 5_000_000L;
    static final Set<String> ALLOWED_KYC_MIME =
            Set.of(IMAGE_JPEG, IMAGE_PNG, IMAGE_WEBP, APPLICATION_PDF);
    static final Set<String> ALLOWED_COVER_MIME = Set.of(IMAGE_JPEG, IMAGE_PNG, IMAGE_WEBP);

    private final IUserDao users;
    private final IProviderProfileDao providers;
    private final IProviderDocumentDao documents;
    private final IMediaAssetDao mediaAssets;
    private final MediaService mediaService;
    private final ObjectStorageService storage;

    @Override
    public SignedMediaUrlResponse requestUploadUrl(MediaUploadRequest request, String username) {
        ProviderProfile provider = requireEditableProvider(username);
        String mime =
                request.contentType() == null ? "" : request.contentType().trim().toLowerCase();
        if (!ALLOWED_KYC_MIME.contains(mime)
                || request.size() < 1
                || request.size() > MAX_KYC_FILE_BYTES) {
            throw SystemException.badRequest(
                    "Hồ sơ pháp lý chỉ chấp nhận ảnh JPG/PNG/WebP hoặc PDF tối đa 25 MB.",
                    "KYC_DOCUMENT_INVALID_FILE");
        }
        MediaType resolvedType =
                APPLICATION_PDF.equals(mime) ? MediaType.DOCUMENT : MediaType.IMAGE;
        MediaAssetResponse registered =
                mediaService.register(
                        new MediaUploadRequest(
                                request.originalName().trim(),
                                mime,
                                request.size(),
                                resolvedType,
                                LINKED_ENTITY_TYPE,
                                provider.getId().toString(),
                                MediaVisibility.PRIVATE),
                        username);
        return mediaService.uploadUrl(registered.id());
    }

    @Override
    public MediaAssetResponse confirmUpload(Long mediaId, String username) {
        ProviderProfile provider = requireEditableProvider(username);
        MediaAsset asset =
                mediaAssets
                        .findById(mediaId)
                        .filter(item -> !item.isDeleted())
                        .orElseThrow(() -> SystemException.notFound("MEDIA_NOT_FOUND"));
        if (!LINKED_ENTITY_TYPE.equals(asset.getLinkedEntityType())
                || !provider.getId().toString().equals(asset.getLinkedEntityId())
                || !Objects.equals(asset.getUploadedBy(), username)) {
            throw SystemException.forbidden(
                    "Không có quyền xác nhận tệp hồ sơ của đối tác khác.", "MEDIA_ACCESS_DENIED");
        }
        return mediaService.confirm(mediaId, username);
    }

    @Override
    public SignedMediaUrlResponse downloadUrl(Long documentId, String username) {
        ProviderProfile provider = requireOwnedProvider(username);
        ProviderDocument doc =
                documents
                        .findByIdAndProviderId(documentId, provider.getId())
                        .orElseThrow(() -> SystemException.notFound("DOCUMENT_NOT_FOUND"));
        if (doc.getMediaAsset() != null && !doc.getMediaAsset().isDeleted()) {
            return mediaService.downloadUrl(doc.getMediaAsset().getId(), username);
        }
        if (doc.getFileUrl() != null && !doc.getFileUrl().isBlank()) {
            return new SignedMediaUrlResponse(doc.getId(), doc.getFileUrl(), "download", 0);
        }
        throw SystemException.notFound("DOCUMENT_FILE_NOT_FOUND");
    }

    @Override
    public void discardUpload(Long mediaId, String username) {
        ProviderProfile provider = requireEditableProvider(username);
        MediaAsset asset =
                mediaAssets.findById(mediaId).filter(item -> !item.isDeleted()).orElse(null);
        if (asset == null) {
            return;
        }
        if (!LINKED_ENTITY_TYPE.equals(asset.getLinkedEntityType())
                || !provider.getId().toString().equals(asset.getLinkedEntityId())
                || !Objects.equals(asset.getUploadedBy(), username)) {
            throw SystemException.forbidden(
                    "Không có quyền huỷ tệp hồ sơ của đối tác khác.", "MEDIA_ACCESS_DENIED");
        }
        if (documents.existsByMediaAssetId(mediaId)) {
            throw SystemException.conflict(
                    "Tệp đã được đính kèm vào hồ sơ đối tác, không thể huỷ trực tiếp.",
                    "DOCUMENT_MEDIA_IN_USE");
        }
        mediaService.delete(mediaId, username);
    }

    @Override
    public SignedMediaUrlResponse requestCoverUploadUrl(
            MediaUploadRequest request, String username) {
        ProviderProfile provider = requireEditableProvider(username);
        String mime =
                request.contentType() == null ? "" : request.contentType().trim().toLowerCase();
        if (!ALLOWED_COVER_MIME.contains(mime)
                || request.size() < 1
                || request.size() > MAX_COVER_FILE_BYTES) {
            throw SystemException.badRequest(
                    "Ảnh bìa dịch vụ chỉ chấp nhận JPG, PNG hoặc WebP tối đa 5 MB.",
                    "LISTING_COVER_INVALID_FILE");
        }
        MediaAssetResponse registered =
                mediaService.register(
                        new MediaUploadRequest(
                                request.originalName().trim(),
                                mime,
                                request.size(),
                                MediaType.IMAGE,
                                LISTING_COVER_ENTITY_TYPE,
                                provider.getId().toString(),
                                MediaVisibility.PUBLIC),
                        username);
        return mediaService.uploadUrl(registered.id());
    }

    @Override
    public SignedMediaUrlResponse confirmCoverUpload(Long mediaId, String username) {
        ProviderProfile provider = requireEditableProvider(username);
        MediaAsset asset =
                mediaAssets
                        .findById(mediaId)
                        .filter(item -> !item.isDeleted())
                        .orElseThrow(() -> SystemException.notFound("MEDIA_NOT_FOUND"));
        if (!LISTING_COVER_ENTITY_TYPE.equals(asset.getLinkedEntityType())
                || !provider.getId().toString().equals(asset.getLinkedEntityId())
                || !Objects.equals(asset.getUploadedBy(), username)) {
            throw SystemException.forbidden(
                    "Không có quyền xác nhận ảnh bìa của đối tác khác.", "MEDIA_ACCESS_DENIED");
        }
        mediaService.confirm(mediaId, username);
        String publicPath = ApiRoutes.Marketplace.PUBLIC_BASE + "/covers/" + mediaId;
        return new SignedMediaUrlResponse(mediaId, publicPath, "public", 0);
    }

    @Override
    @Transactional(readOnly = true)
    public String publicCoverSignedUrl(Long mediaId) {
        MediaAsset asset =
                mediaAssets
                        .findById(mediaId)
                        .filter(
                                item ->
                                        item.isConfirmed()
                                                && !item.isDeleted()
                                                && item.getVisibility() == MediaVisibility.PUBLIC
                                                && item.getType() == MediaType.IMAGE
                                                && item.getContentType() != null
                                                && ALLOWED_COVER_MIME.contains(
                                                        item.getContentType().trim().toLowerCase())
                                                && LISTING_COVER_ENTITY_TYPE.equals(
                                                        item.getLinkedEntityType()))
                        .orElseThrow(() -> SystemException.notFound("MEDIA_NOT_FOUND"));
        return storage.createSignedDownloadUrl(asset.getObjectKey());
    }

    private ProviderProfile requireEditableProvider(String username) {
        ProviderProfile provider = requireOwnedProvider(username);
        if (provider.getVerificationStatus() == ProviderVerificationStatus.SUSPENDED) {
            throw SystemException.forbidden(
                    "Tài khoản đối tác đang bị tạm đình chỉ, không thể tải lên hồ sơ.",
                    "PROVIDER_SUSPENDED");
        }
        return provider;
    }

    private ProviderProfile requireOwnedProvider(String username) {
        AppUser user =
                users.findByUsername(username)
                        .orElseThrow(() -> SystemException.unauthorized("Authentication required"));
        return providers
                .findByUserId(user.getId())
                .orElseThrow(
                        () ->
                                SystemException.notFound(
                                        "Hãy lưu thông tin hồ sơ đối tác trước khi tải giấy tờ lên.",
                                        "PROVIDER_PROFILE_NOT_FOUND"));
    }
}
