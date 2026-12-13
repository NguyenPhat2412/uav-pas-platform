package com.uav.platform.service.impl;

import com.uav.platform.dao.IStorageDriveNodeDao;
import com.uav.platform.dao.IStorageDriveObjectDao;
import com.uav.platform.dto.record.DriveUploadedFile;
import com.uav.platform.dto.record.ObjectMetadata;
import com.uav.platform.dto.record.ObjectStream;
import com.uav.platform.dto.record.StorageUsage;
import com.uav.platform.entity.StorageDriveNode;
import com.uav.platform.entity.StorageDriveObject;
import com.uav.platform.enums.DriveNodeHealth;
import com.uav.platform.enums.StorageBackendMode;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.DocumentEncryptionService;
import com.uav.platform.service.ObjectStorageService;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.Duration;
import java.util.List;
import java.util.Optional;

/**
 * Primary {@link ObjectStorageService} router combining a multi-account Google Drive pool with the
 * existing S3/Cloudflare R2 backend. Existing R2 objects remain readable and migratable while new
 * uploads route dynamically according to the active storage pool policy.
 */
@Slf4j
@Service
public class HybridObjectStorageServiceImpl implements ObjectStorageService {
    private final S3CompatibleStorageService r2Delegate;
    private final IStorageDriveNodeDao driveNodes;
    private final IStorageDriveObjectDao driveObjects;
    private final StorageAllocationOperations allocator;
    private final GoogleDriveClientOperations driveClient;
    private final DocumentEncryptionService documentEncryption =
            new DocumentEncryptionServiceImpl();

    @Autowired
    public HybridObjectStorageServiceImpl(
            @Value("${app.storage.provider:minio}") String provider,
            @Value("${app.storage.endpoint:http://localhost:9000}") String endpoint,
            @Value("${app.storage.bucket:uav-pas}") String bucket,
            @Value("${app.storage.access-key:minioadmin}") String accessKey,
            @Value("${app.storage.secret-key:minioadmin}") String secretKey,
            @Value("${app.storage.region:us-east-1}") String region,
            @Value("${app.storage.public-endpoint:}") String publicEndpoint,
            @Value("${app.storage.ensure-bucket:false}") boolean ensureBucket,
            @Value("${app.storage.cors-origin:http://localhost:3000}") String corsOrigin,
            @Value("${app.cors.allowed-origins:}") String appCorsAllowedOrigins,
            IStorageDriveNodeDao driveNodes,
            IStorageDriveObjectDao driveObjects,
            StorageAllocationOperations allocator,
            GoogleDriveClientOperations driveClient) {
        this(
                new S3CompatibleStorageService(
                        provider,
                        endpoint,
                        bucket,
                        accessKey,
                        secretKey,
                        region,
                        publicEndpoint,
                        ensureBucket,
                        corsOrigin,
                        appCorsAllowedOrigins),
                driveNodes,
                driveObjects,
                allocator,
                driveClient);
    }

    public HybridObjectStorageServiceImpl(
            S3CompatibleStorageService r2Delegate,
            IStorageDriveNodeDao driveNodes,
            IStorageDriveObjectDao driveObjects,
            StorageAllocationOperations allocator,
            GoogleDriveClientOperations driveClient) {
        this.r2Delegate = r2Delegate;
        this.driveNodes = driveNodes;
        this.driveObjects = driveObjects;
        this.allocator = allocator;
        this.driveClient = driveClient;
    }

    @PostConstruct
    void init() {
        r2Delegate.initializeBucket();
    }

    @PreDestroy
    void shutdown() {
        r2Delegate.closeClients();
    }

    public S3CompatibleStorageService r2Delegate() {
        return r2Delegate;
    }

    @Override
    public String provider() {
        StorageBackendMode mode = allocator.primaryBackend();
        if (mode == StorageBackendMode.R2) return r2Delegate.provider();
        List<StorageDriveNode> active =
                driveNodes.findByEnabledTrueOrderByPriorityWeightDescIdAsc();
        if (active.isEmpty()) return r2Delegate.provider();
        return mode == StorageBackendMode.HYBRID_TIERED
                ? "google-drive+" + r2Delegate.provider()
                : "google-drive";
    }

    @Override
    public String createSignedUploadUrl(String objectKey, String contentType) {
        Optional<StorageDriveNode> node = allocator.selectNode(objectKey, contentType, 0L);
        if (node.isPresent()) {
            return allocator.buildSignedGatewayUploadUrl(
                    node.get().getCode(), objectKey, contentType, 0L, Duration.ofMinutes(15));
        }
        if (allocator.primaryBackend() == StorageBackendMode.R2 || allocator.fallbackToR2()) {
            return r2Delegate.createSignedUploadUrl(objectKey, contentType);
        }
        throw SystemException.serviceUnavailable(
                "Tất cả ổ Google Drive đã đầy hoặc đang tạm ngưng và dự phòng R2 đang tắt.",
                "DRIVE_POOL_EXHAUSTED");
    }

    @Override
    public String createSignedUploadUrl(
            String objectKey, String contentType, long size, Duration validity) {
        Optional<StorageDriveNode> node = allocator.selectNode(objectKey, contentType, size);
        if (node.isPresent()) {
            return allocator.buildSignedGatewayUploadUrl(
                    node.get().getCode(), objectKey, contentType, size, validity);
        }
        if (allocator.primaryBackend() == StorageBackendMode.R2 || allocator.fallbackToR2()) {
            return r2Delegate.createSignedUploadUrl(objectKey, contentType, size, validity);
        }
        throw SystemException.serviceUnavailable(
                "Tất cả ổ Google Drive đã đầy hoặc đang tạm ngưng và dự phòng R2 đang tắt.",
                "DRIVE_POOL_EXHAUSTED");
    }

    @Override
    public void uploadObject(String objectKey, String contentType, long size, InputStream body) {
        InputStream uploadStream = body;
        long uploadSize = size;
        if (documentEncryption.shouldEncryptContentType(contentType)) {
            try {
                byte[] raw = body.readAllBytes();
                byte[] sealed = documentEncryption.encryptDocument(raw);
                uploadStream = new ByteArrayInputStream(sealed);
                uploadSize = sealed.length;
            } catch (IOException ex) {
                throw new SystemException(
                        "Failed to read document stream for AES encryption",
                        HttpStatus.INTERNAL_SERVER_ERROR,
                        "DOCUMENT_READ_FAILED");
            }
        }
        Optional<StorageDriveNode> selected =
                allocator.selectNode(objectKey, contentType, uploadSize);
        if (selected.isPresent()) {
            StorageDriveNode node = selected.get();
            DriveUploadedFile uploaded =
                    driveClient.uploadStream(
                            node, objectKey, contentType, uploadSize, uploadStream);
            StorageDriveObject record =
                    driveObjects.findByObjectKey(objectKey).orElseGet(StorageDriveObject::new);
            record.setObjectKey(objectKey);
            record.setNode(node);
            record.setDriveFileId(uploaded.driveFileId());
            record.setDriveFolderId(uploaded.driveFolderId());
            record.setModuleFolder(uploaded.moduleFolder());
            record.setFileName(uploaded.fileName());
            record.setContentType(uploaded.contentType());
            record.setSizeBytes(uploaded.sizeBytes());
            driveObjects.save(record);
            if (node.getQuotaUsedBytes() != null) {
                node.setQuotaUsedBytes(node.getQuotaUsedBytes() + uploaded.sizeBytes());
            }
            node.setHealthStatus(DriveNodeHealth.UP);
            driveNodes.save(node);
            return;
        }
        if (allocator.primaryBackend() == StorageBackendMode.R2 || allocator.fallbackToR2()) {
            r2Delegate.uploadObject(objectKey, contentType, uploadSize, uploadStream);
            return;
        }
        throw SystemException.serviceUnavailable(
                "Tất cả ổ Google Drive đã đầy hoặc chưa sẵn sàng.", "DRIVE_POOL_EXHAUSTED");
    }

    @Override
    public String createSignedDownloadUrl(String objectKey) {
        return createSignedDownloadUrl(objectKey, Duration.ofMinutes(15));
    }

    @Override
    public String createSignedDownloadUrl(String objectKey, Duration validity) {
        if (driveObjects.existsByObjectKey(objectKey)) {
            return allocator.buildSignedGatewayDownloadUrl(objectKey, validity);
        }
        return r2Delegate.createSignedDownloadUrl(objectKey, validity);
    }

    @Override
    public boolean objectExists(String objectKey) {
        Optional<StorageDriveObject> mapped = driveObjects.findByObjectKey(objectKey);
        if (mapped.isPresent()) {
            StorageDriveObject obj = mapped.get();
            return driveClient
                    .headFile(obj.getNode(), obj.getDriveFileId(), obj.getContentType())
                    .isPresent();
        }
        return r2Delegate.objectExists(objectKey);
    }

    @Override
    public ObjectMetadata metadata(String objectKey) {
        Optional<StorageDriveObject> mapped = driveObjects.findByObjectKey(objectKey);
        if (mapped.isPresent()) {
            StorageDriveObject obj = mapped.get();
            return driveClient
                    .headFile(obj.getNode(), obj.getDriveFileId(), obj.getContentType())
                    .orElseThrow(
                            () ->
                                    SystemException.notFound(
                                            "Không tìm thấy tệp trên Google Drive.",
                                            "FILE_NOT_FOUND"));
        }
        return r2Delegate.metadata(objectKey);
    }

    @Override
    public byte[] readHeader(String objectKey) {
        byte[] raw = readRawHeader(objectKey);
        if (documentEncryption.isEncrypted(raw)) {
            ObjectStream decrypted = openStream(objectKey, null);
            if (decrypted != null && decrypted.body() != null) {
                try (InputStream in = decrypted.body()) {
                    return in.readNBytes(64);
                } catch (IOException ex) {
                    throw new SystemException(
                            "Failed to read decrypted document header",
                            HttpStatus.INTERNAL_SERVER_ERROR,
                            "DOCUMENT_STREAM_DECRYPT_FAILED");
                }
            }
        }
        return raw;
    }

    private byte[] readRawHeader(String objectKey) {
        Optional<StorageDriveObject> mapped = driveObjects.findByObjectKey(objectKey);
        if (mapped.isPresent()) {
            StorageDriveObject obj = mapped.get();
            return driveClient.readHeader(
                    obj.getNode(), obj.getDriveFileId(), obj.getContentType());
        }
        return r2Delegate.readHeader(objectKey);
    }

    private ObjectStream openRawStream(String objectKey, String range) {
        Optional<StorageDriveObject> mapped = driveObjects.findByObjectKey(objectKey);
        if (mapped.isPresent()) {
            StorageDriveObject obj = mapped.get();
            return driveClient.openStream(
                    obj.getNode(), obj.getDriveFileId(), obj.getContentType(), range);
        }
        return r2Delegate.openStream(objectKey, range);
    }

    @Override
    public ObjectStream openStream(String objectKey, String range) {
        ObjectStream stream = openRawStream(objectKey, range);
        return maybeDecryptStream(objectKey, range, stream);
    }

    private ObjectStream maybeDecryptStream(String objectKey, String range, ObjectStream stream) {
        if (stream == null || stream.body() == null) {
            return stream;
        }
        if (!documentEncryption.shouldEncryptContentType(stream.contentType())) {
            return stream;
        }
        boolean hasRange = range != null && !range.isBlank();
        try (InputStream rawIn = stream.body()) {
            byte[] raw = rawIn.readAllBytes();
            if (documentEncryption.isEncrypted(raw)) {
                byte[] plain;
                if (hasRange) {
                    try {
                        plain = documentEncryption.decryptDocument(raw);
                    } catch (SystemException truncatedEx) {
                        return decryptFullAndSlice(objectKey, range, stream);
                    }
                    return slicePlaintext(plain, range, stream);
                }
                plain = documentEncryption.decryptDocument(raw);
                return new ObjectStream(
                        new ByteArrayInputStream(plain),
                        stream.contentType(),
                        plain.length,
                        stream.contentRange(),
                        stream.acceptRanges(),
                        stream.eTag());
            }
            if (hasRange && documentEncryption.isEncrypted(readRawHeader(objectKey))) {
                return decryptFullAndSlice(objectKey, range, stream);
            }
            return new ObjectStream(
                    new ByteArrayInputStream(raw),
                    stream.contentType(),
                    raw.length,
                    stream.contentRange(),
                    stream.acceptRanges(),
                    stream.eTag());
        } catch (IOException ex) {
            throw new SystemException(
                    "Failed to decrypt stored document stream",
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "DOCUMENT_STREAM_DECRYPT_FAILED");
        }
    }

    private ObjectStream decryptFullAndSlice(String objectKey, String range, ObjectStream fallback)
            throws IOException {
        ObjectStream full = openRawStream(objectKey, null);
        if (full == null || full.body() == null) {
            return fallback;
        }
        try (InputStream fullIn = full.body()) {
            byte[] fullRaw = fullIn.readAllBytes();
            byte[] plain =
                    documentEncryption.isEncrypted(fullRaw)
                            ? documentEncryption.decryptDocument(fullRaw)
                            : fullRaw;
            return slicePlaintext(plain, range, full);
        }
    }

    private static ObjectStream slicePlaintext(byte[] plain, String range, ObjectStream source) {
        if (plain.length == 0 || range == null || !range.startsWith("bytes=")) {
            return new ObjectStream(
                    new ByteArrayInputStream(plain),
                    source.contentType(),
                    plain.length,
                    null,
                    "bytes",
                    source.eTag());
        }
        String spec = range.substring("bytes=".length()).trim();
        int comma = spec.indexOf(',');
        if (comma >= 0) spec = spec.substring(0, comma).trim();
        int dash = spec.indexOf('-');
        if (dash < 0) {
            return new ObjectStream(
                    new ByteArrayInputStream(plain),
                    source.contentType(),
                    plain.length,
                    null,
                    "bytes",
                    source.eTag());
        }
        try {
            String startStr = spec.substring(0, dash).trim();
            String endStr = spec.substring(dash + 1).trim();
            int start;
            int end;
            if (startStr.isEmpty()) {
                int suffix = Integer.parseInt(endStr);
                start = Math.max(0, plain.length - suffix);
                end = plain.length - 1;
            } else {
                start = Integer.parseInt(startStr);
                end =
                        endStr.isEmpty()
                                ? plain.length - 1
                                : Math.min(plain.length - 1, Integer.parseInt(endStr));
            }
            if (start < 0 || start >= plain.length || end < start) {
                return new ObjectStream(
                        new ByteArrayInputStream(plain),
                        source.contentType(),
                        plain.length,
                        null,
                        "bytes",
                        source.eTag());
            }
            int len = end - start + 1;
            return new ObjectStream(
                    new ByteArrayInputStream(plain, start, len),
                    source.contentType(),
                    len,
                    "bytes " + start + "-" + end + "/" + plain.length,
                    "bytes",
                    source.eTag());
        } catch (NumberFormatException ex) {
            return new ObjectStream(
                    new ByteArrayInputStream(plain),
                    source.contentType(),
                    plain.length,
                    null,
                    "bytes",
                    source.eTag());
        }
    }

    @Override
    public void deleteObject(String objectKey) {
        Optional<StorageDriveObject> mapped = driveObjects.findByObjectKey(objectKey);
        if (mapped.isPresent()) {
            StorageDriveObject obj = mapped.get();
            StorageDriveNode node = obj.getNode();
            driveClient.deleteFile(node, obj.getDriveFileId());
            driveObjects.delete(obj);
            if (node.getQuotaUsedBytes() != null) {
                node.setQuotaUsedBytes(Math.max(0L, node.getQuotaUsedBytes() - obj.getSizeBytes()));
                driveNodes.save(node);
            }
            return;
        }
        r2Delegate.deleteObject(objectKey);
    }

    @Override
    public boolean bucketReachable() {
        List<StorageDriveNode> active =
                driveNodes.findByEnabledTrueOrderByPriorityWeightDescIdAsc();
        boolean anyDriveUp =
                active.stream().anyMatch(n -> n.getHealthStatus() != DriveNodeHealth.DOWN);
        if (allocator.primaryBackend() != StorageBackendMode.R2 && anyDriveUp) {
            return true;
        }
        return r2Delegate.bucketReachable();
    }

    @Override
    public StorageUsage usage(long maxObjects) {
        long driveCount = driveObjects.count();
        long driveBytes = driveCount == 0 ? 0L : driveObjects.sumAllBytes();
        try {
            StorageUsage r2Usage = r2Delegate.usage(Math.max(1L, maxObjects - driveCount));
            return new StorageUsage(
                    driveCount + r2Usage.objectCount(),
                    driveBytes + r2Usage.totalBytes(),
                    r2Usage.truncated());
        } catch (RuntimeException ex) {
            if (driveCount > 0
                    || !driveNodes.findByEnabledTrueOrderByPriorityWeightDescIdAsc().isEmpty()) {
                return new StorageUsage(driveCount, driveBytes, false);
            }
            throw ex;
        }
    }
}
