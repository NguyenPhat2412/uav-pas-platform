package com.uav.platform.service;

import com.uav.platform.dto.request.MediaUploadRequest;
import com.uav.platform.dto.response.MediaAssetResponse;
import com.uav.platform.dto.response.SignedMediaUrlResponse;

public interface ProviderDocumentMediaService {

    SignedMediaUrlResponse requestUploadUrl(MediaUploadRequest request, String username);

    MediaAssetResponse confirmUpload(Long mediaId, String username);

    SignedMediaUrlResponse downloadUrl(Long documentId, String username);

    void discardUpload(Long mediaId, String username);

    SignedMediaUrlResponse requestCoverUploadUrl(MediaUploadRequest request, String username);

    SignedMediaUrlResponse confirmCoverUpload(Long mediaId, String username);

    String publicCoverSignedUrl(Long mediaId);
}
