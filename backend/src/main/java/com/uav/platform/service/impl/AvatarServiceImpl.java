package com.uav.platform.service.impl;

import static com.uav.platform.common.constant.MediaConstants.IMAGE_TYPES;

import com.uav.platform.dao.IMediaAssetDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.AvatarUploadRequest;
import com.uav.platform.dto.request.MediaUploadRequest;
import com.uav.platform.dto.response.AvatarResponse;
import com.uav.platform.dto.response.MediaAssetResponse;
import com.uav.platform.dto.response.SignedMediaUrlResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.MediaType;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.AvatarService;
import com.uav.platform.service.MediaService;
import com.uav.platform.service.ObjectStorageService;
import com.uav.platform.service.PermissionService;

import lombok.RequiredArgsConstructor;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Avatars are ordinary media assets without a linked resource, owned by the uploader. The account stores a
 * stable API path ({@code /api/v1/users/{id}/avatar?v={mediaId}}) so any client can use it as an image source;
 * the version parameter changes with every new picture, which keeps browser caches correct.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class AvatarServiceImpl implements AvatarService {
    static final long MAX_BYTES = 5_000_000L;
    static final Set<String> TYPES = IMAGE_TYPES;
    private static final Pattern VERSION = Pattern.compile("[?&]v=(\\d+)");

    private final IUserDao users;
    private final MediaService media;
    private final IMediaAssetDao assets;
    private final ObjectStorageService storage;
    private final PermissionService permissions;
    private final AuditLogService audit;

    @Override
    public SignedMediaUrlResponse uploadUrl(String username, AvatarUploadRequest request) {
        validate(request.contentType(), request.size());
        resolve(username);
        MediaAssetResponse asset =
                media.register(
                        new MediaUploadRequest(
                                request.originalName(),
                                request.contentType(),
                                request.size(),
                                MediaType.IMAGE,
                                null,
                                null),
                        username);
        return media.uploadUrl(asset.id());
    }

    @Override
    public AvatarResponse use(String username, Long mediaId) {
        AppUser user = resolve(username);
        // confirm() checks storage contents and that the caller uploaded this unlinked asset.
        MediaAssetResponse asset = media.confirm(mediaId, username);
        if (asset.linkedEntityType() != null && !asset.linkedEntityType().isBlank())
            throw SystemException.badRequest(
                    "Ảnh đại diện phải là tệp tải lên riêng.", "AVATAR_INVALID");
        validate(asset.contentType(), asset.size());
        Long previous = versionOf(user.getAvatarUrl());
        user.setAvatarUrl(path(user.getId(), mediaId));
        users.save(user);
        if (previous != null && !previous.equals(mediaId)) retire(previous, username);
        audit.record(
                user.getId(),
                username,
                AuditAction.UPDATE,
                "USER_PROFILE",
                user.getId().toString(),
                "AVATAR_UPDATED");
        return new AvatarResponse(user.getAvatarUrl());
    }

    @Override
    public void remove(String username) {
        AppUser user = resolve(username);
        Long previous = versionOf(user.getAvatarUrl());
        if (previous == null && user.getAvatarUrl() == null) return;
        user.setAvatarUrl(null);
        users.save(user);
        if (previous != null) retire(previous, username);
        audit.record(
                user.getId(),
                username,
                AuditAction.UPDATE,
                "USER_PROFILE",
                user.getId().toString(),
                "AVATAR_REMOVED");
    }

    @Override
    @Transactional(readOnly = true)
    public String signedUrl(Long userId, Authentication viewer) {
        AppUser user =
                users.findById(userId)
                        .orElseThrow(() -> SystemException.notFound("Avatar not found"));
        boolean self = viewer != null && user.getUsername().equals(viewer.getName());
        if (!self && !permissions.has(viewer, "USER_VIEW"))
            throw SystemException.notFound("Avatar not found");
        Long mediaId = versionOf(user.getAvatarUrl());
        if (mediaId == null) throw SystemException.notFound("Avatar not found");
        var asset =
                assets.findById(mediaId)
                        .filter(
                                a ->
                                        a.isConfirmed()
                                                && !a.isDeleted()
                                                && user.getUsername().equals(a.getUploadedBy()))
                        .orElseThrow(() -> SystemException.notFound("Avatar not found"));
        return storage.createSignedDownloadUrl(asset.getObjectKey());
    }

    static String path(Long userId, Long mediaId) {
        return "/api/v1/users/" + userId + "/avatar?v=" + mediaId;
    }

    static Long versionOf(String avatarUrl) {
        if (avatarUrl == null) return null;
        Matcher matcher = VERSION.matcher(avatarUrl);
        return matcher.find() ? Long.valueOf(matcher.group(1)) : null;
    }

    private static void validate(String contentType, long size) {
        if (!TYPES.contains(contentType) || size < 1 || size > MAX_BYTES)
            throw SystemException.badRequest(
                    "Ảnh đại diện phải là JPEG, PNG hoặc WebP, tối đa 5 MB.", "AVATAR_INVALID");
    }

    private void retire(Long mediaId, String username) {
        Runnable cleanup =
                () -> {
                    try {
                        media.delete(mediaId, username);
                    } catch (RuntimeException ignored) {
                        // A stale picture left in storage is harmless; never fail the avatar change
                        // because of it.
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

    private AppUser resolve(String username) {
        return users.findByUsername(username)
                .orElseThrow(() -> SystemException.unauthorized("Tài khoản không còn tồn tại."));
    }
}
