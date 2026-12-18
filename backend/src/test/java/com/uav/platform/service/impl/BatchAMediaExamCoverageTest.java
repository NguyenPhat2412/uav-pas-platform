package com.uav.platform.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.uav.platform.dao.IEquipmentDao;
import com.uav.platform.dao.IMediaAssetDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionMediaDao;
import com.uav.platform.dao.IProviderDocumentDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IStationDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.MediaUploadRequest;
import com.uav.platform.dto.request.MissionMediaRequest;
import com.uav.platform.dto.response.MediaAssetResponse;
import com.uav.platform.dto.response.MissionMediaResponse;
import com.uav.platform.dto.response.SignedMediaUrlResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.MediaAsset;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionMedia;
import com.uav.platform.entity.ProviderDocument;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.MediaRole;
import com.uav.platform.enums.MediaType;
import com.uav.platform.enums.MediaVisibility;
import com.uav.platform.enums.MissionEventType;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MissionMediaMapper;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MediaAccessService;
import com.uav.platform.service.MediaService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.MissionEventService;
import com.uav.platform.service.ObjectStorageService;
import com.uav.platform.service.PermissionService;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@ExtendWith(MockitoExtension.class)
class BatchAMediaExamCoverageTest {

    // ======================== MissionMediaServiceImpl ========================

    @Test
    void missionMediaService_attachAndList_coversAllPaths() {
        PermissionService permissions = mock(PermissionService.class);
        AuditLogService audit = mock(AuditLogService.class);
        IMediaAssetDao mediaAssets = mock(IMediaAssetDao.class);
        MediaAccessService mediaAccess = mock(MediaAccessService.class);
        IMissionMediaDao missionMediaDao = mock(IMissionMediaDao.class);
        MissionAccessService access = mock(MissionAccessService.class);
        MissionEventService missionEvents = mock(MissionEventService.class);
        MissionMediaMapper mapper = mock(MissionMediaMapper.class);

        MissionMediaServiceImpl service =
                new MissionMediaServiceImpl(
                        permissions,
                        audit,
                        mediaAssets,
                        mediaAccess,
                        missionMediaDao,
                        access,
                        missionEvents,
                        mapper);
        Authentication auth =
                UsernamePasswordAuthenticationToken.authenticated("pilot", null, List.of());
        MissionMediaRequest request = new MissionMediaRequest(50L, MediaRole.OUTPUT);

        // 1. Permission denied
        when(permissions.has(auth, "MISSION_MEDIA_UPLOAD")).thenReturn(false);
        assertThatThrownBy(() -> service.attachMedia(10L, request, auth))
                .isInstanceOf(AccessDeniedException.class);

        when(permissions.has(auth, "MISSION_MEDIA_UPLOAD")).thenReturn(true);

        // 2. Mission not writable
        Mission completedMission = new Mission();
        completedMission.setId(10L);
        completedMission.setStatus(MissionStatus.COMPLETED);
        when(access.accessibleForUpdate(10L, auth)).thenReturn(completedMission);
        assertThatThrownBy(() -> service.attachMedia(10L, request, auth))
                .isInstanceOf(SystemException.class);

        // 3. Already attached
        Mission activeMission = new Mission();
        activeMission.setId(10L);
        activeMission.setStatus(MissionStatus.IN_PROGRESS);
        when(access.accessibleForUpdate(10L, auth)).thenReturn(activeMission);
        when(missionMediaDao.existsByMissionIdAndMediaId(10L, 50L)).thenReturn(true);
        assertThatThrownBy(() -> service.attachMedia(10L, request, auth))
                .isInstanceOf(SystemException.class)
                .hasMessageContaining("already attached");

        // 4. Media not found
        when(missionMediaDao.existsByMissionIdAndMediaId(10L, 50L)).thenReturn(false);
        when(mediaAssets.findByIdForUpdate(50L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.attachMedia(10L, request, auth))
                .isInstanceOf(SystemException.class)
                .hasMessageContaining("not found");

        // 5. Media deleted or unconfirmed
        MediaAsset unconfirmed = new MediaAsset();
        unconfirmed.setId(50L);
        unconfirmed.setConfirmed(false);
        unconfirmed.setDeleted(false);
        when(mediaAssets.findByIdForUpdate(50L)).thenReturn(Optional.of(unconfirmed));
        assertThatThrownBy(() -> service.attachMedia(10L, request, auth))
                .isInstanceOf(SystemException.class);

        unconfirmed.setConfirmed(true);
        unconfirmed.setDeleted(true);
        assertThatThrownBy(() -> service.attachMedia(10L, request, auth))
                .isInstanceOf(SystemException.class);

        // 6. Foreign mission ownership rejected
        MediaAsset foreign = new MediaAsset();
        foreign.setId(50L);
        foreign.setConfirmed(true);
        foreign.setDeleted(false);
        foreign.setLinkedEntityType("MISSION");
        foreign.setLinkedEntityId("999");
        when(mediaAssets.findByIdForUpdate(50L)).thenReturn(Optional.of(foreign));
        assertThatThrownBy(() -> service.attachMedia(10L, request, auth))
                .isInstanceOf(AccessDeniedException.class);

        // 7. Happy path with mediaAccess != null and same mission link
        MediaAsset valid = new MediaAsset();
        valid.setId(50L);
        valid.setConfirmed(true);
        valid.setDeleted(false);
        valid.setLinkedEntityType("MISSION");
        valid.setLinkedEntityId("10");
        when(mediaAssets.findByIdForUpdate(50L)).thenReturn(Optional.of(valid));
        AppUser actor = new AppUser();
        actor.setId(7L);
        actor.setUsername("pilot");
        when(access.user("pilot")).thenReturn(actor);
        MissionMedia savedLink = new MissionMedia(activeMission, valid, MediaRole.OUTPUT, actor);
        when(missionMediaDao.save(any(MissionMedia.class))).thenReturn(savedLink);
        MissionMediaResponse expected =
                new MissionMediaResponse(1L, 10L, null, MediaRole.OUTPUT, "pilot", null);
        when(mapper.toResponse(savedLink)).thenReturn(expected);

        MissionMediaResponse result = service.attachMedia(10L, request, auth);
        assertThat(result).isEqualTo(expected);
        verify(mediaAccess).requireFile(valid, "pilot", true);
        verify(missionEvents)
                .record(
                        activeMission,
                        MissionEventType.MEDIA_ATTACHED,
                        auth,
                        MissionStatus.IN_PROGRESS,
                        MissionStatus.IN_PROGRESS,
                        "Media attached");
        verify(audit).record(7L, "pilot", AuditAction.UPLOAD, "MISSION_MEDIA", "10", "50");

        // 8. Happy path with mediaAccess == null and non-MISSION linked type
        MissionMediaServiceImpl noAccessService =
                new MissionMediaServiceImpl(
                        permissions,
                        audit,
                        mediaAssets,
                        null,
                        missionMediaDao,
                        access,
                        missionEvents,
                        mapper);
        valid.setLinkedEntityType("STATION");
        assertThat(noAccessService.attachMedia(10L, request, auth)).isEqualTo(expected);

        // 9. listMedia
        when(access.accessible(10L, auth)).thenReturn(activeMission);
        when(missionMediaDao.findByMissionIdOrderByCreatedAtAsc(10L))
                .thenReturn(List.of(savedLink));
        assertThat(service.listMedia(10L, auth)).containsExactly(expected);
    }

    // ======================== MediaCleanupServiceImpl ========================

    @Test
    void mediaCleanupService_scheduledBatchAndProcess_coversAllBranches() {
        IMediaAssetDao assets = mock(IMediaAssetDao.class);
        IMissionDao missions = mock(IMissionDao.class);
        IMissionMediaDao links = mock(IMissionMediaDao.class);
        ObjectStorageService storage = mock(ObjectStorageService.class);
        PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);
        lenient().when(txManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());

        // Disabled scheduled cleanup does nothing
        MediaCleanupServiceImpl disabled =
                new MediaCleanupServiceImpl(assets, missions, links, storage, txManager, false);
        disabled.scheduledCleanup();
        verify(assets, never()).cleanupCandidates(any(), any(), eq(25));

        MediaCleanupServiceImpl service =
                new MediaCleanupServiceImpl(assets, missions, links, storage, txManager, true);

        // 1. Snapshot missing -> false
        when(assets.findById(1L)).thenReturn(Optional.empty());
        assertThat(service.process(1L)).isFalse();

        // 2. Snapshot is MISSION, findByIdForUpdate returns empty -> locks mission then returns
        // false
        MediaAsset missionSnapshot = new MediaAsset();
        missionSnapshot.setId(2L);
        missionSnapshot.setLinkedEntityType("MISSION");
        missionSnapshot.setLinkedEntityId("88");
        when(assets.findById(2L)).thenReturn(Optional.of(missionSnapshot));
        when(assets.findByIdForUpdate(2L)).thenReturn(Optional.empty());
        assertThat(service.process(2L)).isFalse();
        verify(missions).findByIdForUpdate(88L);

        // 3. Linked to mission_media -> false
        MediaAsset linkedAsset = new MediaAsset();
        linkedAsset.setId(3L);
        when(assets.findById(3L)).thenReturn(Optional.of(linkedAsset));
        when(assets.findByIdForUpdate(3L)).thenReturn(Optional.of(linkedAsset));
        when(links.existsByMediaId(3L)).thenReturn(true);
        assertThat(service.process(3L)).isFalse();
        verify(assets).refreshForUpdate(linkedAsset);

        // 4. Not deleted & confirmed -> false
        MediaAsset confirmedAsset = new MediaAsset();
        confirmedAsset.setId(4L);
        confirmedAsset.setDeleted(false);
        confirmedAsset.setConfirmed(true);
        when(assets.findById(4L)).thenReturn(Optional.of(confirmedAsset));
        when(assets.findByIdForUpdate(4L)).thenReturn(Optional.of(confirmedAsset));
        when(links.existsByMediaId(4L)).thenReturn(false);
        assertThat(service.process(4L)).isFalse();

        // 5. Not deleted, not confirmed, not yet expired -> false
        MediaAsset freshUnconfirmed = new MediaAsset();
        freshUnconfirmed.setId(5L);
        freshUnconfirmed.setDeleted(false);
        freshUnconfirmed.setConfirmed(false);
        freshUnconfirmed.setCreatedAt(LocalDateTime.now().minusHours(1));
        when(assets.findById(5L)).thenReturn(Optional.of(freshUnconfirmed));
        when(assets.findByIdForUpdate(5L)).thenReturn(Optional.of(freshUnconfirmed));
        when(links.existsByMediaId(5L)).thenReturn(false);
        assertThat(service.process(5L)).isFalse();

        // 6. Not deleted, not confirmed, expired -> queues deletion and deletes object
        MediaAsset expiredUnconfirmed = new MediaAsset();
        expiredUnconfirmed.setId(6L);
        expiredUnconfirmed.setObjectKey("expired/key.jpg");
        expiredUnconfirmed.setDeleted(false);
        expiredUnconfirmed.setConfirmed(false);
        expiredUnconfirmed.setCreatedAt(LocalDateTime.now().minusHours(30));
        when(assets.findById(6L)).thenReturn(Optional.of(expiredUnconfirmed));
        when(assets.findByIdForUpdate(6L)).thenReturn(Optional.of(expiredUnconfirmed));
        when(links.existsByMediaId(6L)).thenReturn(false);
        assertThat(service.process(6L)).isTrue();
        assertThat(expiredUnconfirmed.isDeleted()).isTrue();
        assertThat(expiredUnconfirmed.getObjectDeletedAt()).isNotNull();
        verify(storage).deleteObject("expired/key.jpg");

        // 7. Already deleted, deleteAfter in future -> false
        MediaAsset deferred = new MediaAsset();
        deferred.setId(7L);
        deferred.setDeleted(true);
        deferred.setDeleteAfter(LocalDateTime.now().plusHours(2));
        when(assets.findById(7L)).thenReturn(Optional.of(deferred));
        when(assets.findByIdForUpdate(7L)).thenReturn(Optional.of(deferred));
        when(links.existsByMediaId(7L)).thenReturn(false);
        assertThat(service.process(7L)).isFalse();

        // 8. Already deleted, deleteAfter in past, storage throws -> deletionFailed, returns false
        MediaAsset failing = new MediaAsset();
        failing.setId(8L);
        failing.setObjectKey("fail/key.jpg");
        failing.setDeleted(true);
        failing.setDeleteAfter(LocalDateTime.now().minusMinutes(5));
        when(assets.findById(8L)).thenReturn(Optional.of(failing));
        when(assets.findByIdForUpdate(8L)).thenReturn(Optional.of(failing));
        when(links.existsByMediaId(8L)).thenReturn(false);
        doThrow(new RuntimeException("S3 timeout")).when(storage).deleteObject("fail/key.jpg");
        assertThat(service.process(8L)).isFalse();
        assertThat(failing.getDeleteAttempts()).isEqualTo(1);

        // 9. runBatch + scheduledCleanup: handles success, false, and RuntimeException from
        // candidate
        MediaAsset batchOk = new MediaAsset();
        batchOk.setId(9L);
        batchOk.setObjectKey("ok/key.jpg");
        batchOk.setDeleted(true);
        batchOk.setDeleteAfter(null);
        when(assets.findById(9L)).thenReturn(Optional.of(batchOk));
        when(assets.findByIdForUpdate(9L)).thenReturn(Optional.of(batchOk));
        when(links.existsByMediaId(9L)).thenReturn(false);

        when(assets.findById(10L)).thenThrow(new RuntimeException("lock timeout"));
        when(assets.cleanupCandidates(any(), any(), eq(25))).thenReturn(List.of(9L, 1L, 10L));

        int completed = service.runBatch();
        assertThat(completed).isEqualTo(1);

        service.scheduledCleanup();
        verify(assets, org.mockito.Mockito.times(2)).cleanupCandidates(any(), any(), eq(25));
        verify(storage).deleteObject("ok/key.jpg");
    }

    // ======================== MediaAssetOperations ========================

    @Test
    void mediaAssetOperations_coversAllStaticMethodsAndBranches() {
        LocalDateTime now = LocalDateTime.of(2026, 6, 1, 12, 0);
        MediaAsset asset = new MediaAsset();

        // recordUploadUntil: null -> set, later -> update, earlier -> keep
        MediaAssetOperations.recordUploadUntil(asset, now.plusMinutes(10));
        assertThat(asset.getUploadValidUntil()).isEqualTo(now.plusMinutes(10));
        MediaAssetOperations.recordUploadUntil(asset, now.plusMinutes(20));
        assertThat(asset.getUploadValidUntil()).isEqualTo(now.plusMinutes(20));
        MediaAssetOperations.recordUploadUntil(asset, now.plusMinutes(5));
        assertThat(asset.getUploadValidUntil()).isEqualTo(now.plusMinutes(20));

        // queueDeletion: uploadValidUntil in future -> uses uploadValidUntil
        MediaAssetOperations.queueDeletion(asset, now);
        assertThat(asset.isDeleted()).isTrue();
        assertThat(asset.getDeleteAfter()).isEqualTo(now.plusMinutes(20));

        // queueDeletion: deleteAfter already set -> unchanged
        MediaAssetOperations.queueDeletion(asset, now.plusHours(1));
        assertThat(asset.getDeleteAfter()).isEqualTo(now.plusMinutes(20));

        // queueDeletion: uploadValidUntil null or in past -> uses now
        MediaAsset pastUpload = new MediaAsset();
        pastUpload.setUploadValidUntil(now.minusMinutes(1));
        MediaAssetOperations.queueDeletion(pastUpload, now);
        assertThat(pastUpload.getDeleteAfter()).isEqualTo(now);

        MediaAsset noUpload = new MediaAsset();
        MediaAssetOperations.queueDeletion(noUpload, now);
        assertThat(noUpload.getDeleteAfter()).isEqualTo(now);

        // deletionSucceeded
        MediaAssetOperations.deletionSucceeded(asset, now);
        assertThat(asset.getObjectDeletedAt()).isEqualTo(now);
        assertThat(asset.getDeleteAfter()).isEqualTo(now.plusHours(24));

        // deletionFailed: backoff and capping
        MediaAsset failed = new MediaAsset();
        MediaAssetOperations.deletionFailed(failed, now);
        assertThat(failed.getDeleteAttempts()).isEqualTo(1);
        assertThat(failed.getDeleteAfter()).isEqualTo(now.plusSeconds(30));

        failed.setDeleteAttempts(30);
        MediaAssetOperations.deletionFailed(failed, now);
        assertThat(failed.getDeleteAttempts()).isEqualTo(30);
        assertThat(failed.getDeleteAfter()).isEqualTo(now.plusSeconds(3600));

        // markDeleted and confirm
        MediaAsset fresh = new MediaAsset();
        MediaAssetOperations.markDeleted(fresh);
        assertThat(fresh.isDeleted()).isTrue();
        MediaAssetOperations.confirm(fresh);
        assertThat(fresh.isConfirmed()).isTrue();
        assertThat(fresh.getConfirmedAt()).isNotNull();
    }

    // ======================== MediaAccessServiceImpl ========================

    @Test
    @SuppressWarnings("unchecked")
    void mediaAccessService_readableByAndRequireLinkAndRequireFile_coversAllBranches() {
        PermissionService permissions = mock(PermissionService.class);
        IMissionDao missions = mock(IMissionDao.class);
        IStationDao stations = mock(IStationDao.class);
        IUavDao uavs = mock(IUavDao.class);
        IEquipmentDao equipment = mock(IEquipmentDao.class);
        IProviderProfileDao providerProfiles = mock(IProviderProfileDao.class);

        MediaAccessServiceImpl service =
                new MediaAccessServiceImpl(permissions, missions, stations, uavs, equipment);

        // readableBy(null) -> cb.disjunction()
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        Predicate disjunction = mock(Predicate.class);
        when(cb.disjunction()).thenReturn(disjunction);
        assertThat(
                        service.readableBy(null)
                                .toPredicate(mock(Root.class), mock(CriteriaQuery.class), cb))
                .isSameAs(disjunction);
        assertThat(service.readableBy("alice")).isNotNull();

        // requireLink: blank/null guards and invalid ID
        service.requireLink(null, null, "alice", false);
        service.requireLink(" ", "", "alice", false);
        assertThatThrownBy(() -> service.requireLink("MISSION", null, "alice", false))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> service.requireLink(null, "1", "alice", false))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> service.requireLink("MISSION", "abc", "alice", false))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> service.requireLink("UNKNOWN_TYPE", "1", "alice", false))
                .isInstanceOf(SystemException.class);

        // PROVIDER_DOCUMENT when providerProfiles == null -> denied
        assertThatThrownBy(() -> service.requireLink("PROVIDER_DOCUMENT", "5", "owner", false))
                .isInstanceOf(AccessDeniedException.class);

        ReflectionTestUtils.setField(service, "providerProfiles", providerProfiles);

        // PROVIDER_DOCUMENT missing -> denied
        when(providerProfiles.findById(5L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.requireLink("PROVIDER_DOCUMENT", "5", "owner", false))
                .isInstanceOf(AccessDeniedException.class);

        AppUser ownerUser = new AppUser();
        ownerUser.setUsername("owner");
        ProviderProfile provider = new ProviderProfile();
        provider.setId(5L);
        provider.setUser(ownerUser);
        provider.setVerificationStatus(ProviderVerificationStatus.VERIFIED);
        when(providerProfiles.findById(5L)).thenReturn(Optional.of(provider));

        // PROVIDER_DOCUMENT & MARKETPLACE_LISTING_COVER write: owner active -> ok; non-owner ->
        // denied; suspended -> denied
        service.requireLink("PROVIDER_DOCUMENT", "5", "owner", true);
        service.requireLink("MARKETPLACE_LISTING_COVER", "5", "owner", true);
        assertThatThrownBy(() -> service.requireLink("PROVIDER_DOCUMENT", "5", "other", true))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(
                        () -> service.requireLink("MARKETPLACE_LISTING_COVER", "5", "other", true))
                .isInstanceOf(AccessDeniedException.class);
        provider.setVerificationStatus(ProviderVerificationStatus.SUSPENDED);
        assertThatThrownBy(() -> service.requireLink("PROVIDER_DOCUMENT", "5", "owner", true))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(
                        () -> service.requireLink("MARKETPLACE_LISTING_COVER", "5", "owner", true))
                .isInstanceOf(AccessDeniedException.class);
        provider.setVerificationStatus(ProviderVerificationStatus.VERIFIED);

        // PROVIDER_DOCUMENT read: owner ok, moderator via MARKETPLACE_MODERATE / MEDIA_DELETE ok,
        // stranger (even with customer MEDIA_VIEW) denied
        service.requireLink("PROVIDER_DOCUMENT", "5", "owner", false);
        when(permissions.has(any(), eq("MARKETPLACE_MODERATE"))).thenReturn(false);
        when(permissions.has(any(), eq("MEDIA_DELETE"))).thenReturn(false);
        assertThatThrownBy(() -> service.requireLink("PROVIDER_DOCUMENT", "5", "stranger", false))
                .isInstanceOf(AccessDeniedException.class);

        when(permissions.has(any(), eq("MARKETPLACE_MODERATE"))).thenReturn(true);
        service.requireLink("PROVIDER_DOCUMENT", "5", "mod", false);
        when(permissions.has(any(), eq("MARKETPLACE_MODERATE"))).thenReturn(false);
        when(permissions.has(any(), eq("MEDIA_DELETE"))).thenReturn(true);
        service.requireLink("PROVIDER_DOCUMENT", "5", "admin", false);

        // PROVIDER_DOCUMENT with null user
        ProviderProfile orphanProvider = new ProviderProfile();
        orphanProvider.setId(6L);
        orphanProvider.setUser(null);
        when(providerProfiles.findById(6L)).thenReturn(Optional.of(orphanProvider));
        assertThatThrownBy(() -> service.requireLink("PROVIDER_DOCUMENT", "6", "owner", true))
                .isInstanceOf(AccessDeniedException.class);

        // STATION / UAV / EQUIPMENT branches
        when(permissions.has(any(), eq("STATION_VIEW"))).thenReturn(true);
        when(stations.existsById(1L)).thenReturn(true);
        service.requireLink("STATION", "1", "alice", false);
        when(stations.existsById(2L)).thenReturn(false);
        assertThatThrownBy(() -> service.requireLink("STATION", "2", "alice", false))
                .isInstanceOf(AccessDeniedException.class);

        when(permissions.has(any(), eq("UAV_UPDATE"))).thenReturn(true);
        when(uavs.existsById(1L)).thenReturn(true);
        service.requireLink("UAV", "1", "alice", true);
        when(permissions.has(any(), eq("UAV_VIEW"))).thenReturn(false);
        assertThatThrownBy(() -> service.requireLink("UAV", "1", "alice", false))
                .isInstanceOf(AccessDeniedException.class);

        when(permissions.has(any(), eq("INVENTORY_VIEW"))).thenReturn(true);
        when(equipment.existsById(1L)).thenReturn(true);
        service.requireLink("EQUIPMENT", "1", "alice", false);
        when(permissions.has(any(), eq("INVENTORY_ITEM_UPDATE"))).thenReturn(false);
        assertThatThrownBy(() -> service.requireLink("EQUIPMENT", "1", "alice", true))
                .isInstanceOf(AccessDeniedException.class);

        // MISSION branches
        AppUser customer = new AppUser();
        customer.setUsername("cust");
        AppUser operator = new AppUser();
        operator.setUsername("op");
        Mission mission = new Mission();
        mission.setId(3L);
        mission.setStatus(MissionStatus.READY);
        mission.setCustomer(customer);
        mission.setOperator(operator);

        when(permissions.has(any(), eq("MISSION_MEDIA_UPLOAD"))).thenReturn(true);
        when(missions.findByIdForUpdate(3L)).thenReturn(Optional.of(mission));
        service.requireLink("MISSION", "3", "op", true);

        when(permissions.has(any(), eq("MISSION_MEDIA_VIEW"))).thenReturn(true);
        when(missions.findById(3L)).thenReturn(Optional.of(mission));
        service.requireLink("MISSION", "3", "cust", false);

        when(permissions.has(any(), eq("MISSION_VIEW_ALL"))).thenReturn(false);
        assertThatThrownBy(() -> service.requireLink("MISSION", "3", "outsider", false))
                .isInstanceOf(AccessDeniedException.class);

        // requireFile branches
        MediaAsset publicAsset = new MediaAsset();
        publicAsset.setVisibility(MediaVisibility.PUBLIC);
        assertThatThrownBy(() -> service.requireFile(publicAsset, null, false))
                .isInstanceOf(AccessDeniedException.class);
        service.requireFile(publicAsset, "anyone", false);

        MediaAsset protectedAsset = new MediaAsset();
        protectedAsset.setVisibility(MediaVisibility.PROTECTED);
        when(permissions.has(any(), eq("MEDIA_VIEW"))).thenReturn(true);
        service.requireFile(protectedAsset, "viewer", false);

        // Delegated read on PROVIDER_DOCUMENT for non-uploader moderator without MEDIA_DELETE
        MediaAsset kycAsset = new MediaAsset();
        kycAsset.setVisibility(MediaVisibility.PRIVATE);
        kycAsset.setLinkedEntityType("PROVIDER_DOCUMENT");
        kycAsset.setLinkedEntityId("5");
        kycAsset.setUploadedBy("owner");
        when(permissions.has(any(), eq("MEDIA_DELETE"))).thenReturn(false);
        when(permissions.has(any(), eq("MARKETPLACE_MODERATE"))).thenReturn(true);
        service.requireFile(kycAsset, "mod", false);

        // Non-uploader cannot write to STATION asset without MEDIA_DELETE
        MediaAsset stationAsset = new MediaAsset();
        stationAsset.setVisibility(MediaVisibility.PRIVATE);
        stationAsset.setLinkedEntityType("STATION");
        stationAsset.setLinkedEntityId("1");
        stationAsset.setUploadedBy("owner");
        assertThatThrownBy(() -> service.requireFile(stationAsset, "other", false))
                .isInstanceOf(AccessDeniedException.class);
    }

    // ======================== ProviderDocumentMediaServiceImpl ========================

    @Test
    void providerDocumentMediaService_coversUploadConfirmDownloadDiscardAndErrors() {
        IUserDao users = mock(IUserDao.class);
        IProviderProfileDao providers = mock(IProviderProfileDao.class);
        IProviderDocumentDao documents = mock(IProviderDocumentDao.class);
        IMediaAssetDao mediaAssets = mock(IMediaAssetDao.class);
        MediaService mediaService = mock(MediaService.class);
        com.uav.platform.service.ObjectStorageService storage =
                mock(com.uav.platform.service.ObjectStorageService.class);

        ProviderDocumentMediaServiceImpl service =
                new ProviderDocumentMediaServiceImpl(
                        users, providers, documents, mediaAssets, mediaService, storage);

        // Missing user -> unauthorized
        when(users.findByUsername("ghost")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.downloadUrl(1L, "ghost"))
                .isInstanceOf(SystemException.class);

        AppUser user = new AppUser();
        user.setId(10L);
        user.setUsername("prov");
        when(users.findByUsername("prov")).thenReturn(Optional.of(user));

        // Missing provider profile -> notFound
        when(providers.findByUserId(10L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.downloadUrl(1L, "prov"))
                .isInstanceOf(SystemException.class)
                .hasMessageContaining("hồ sơ đối tác");

        ProviderProfile profile = new ProviderProfile();
        profile.setId(20L);
        profile.setUser(user);
        profile.setVerificationStatus(ProviderVerificationStatus.SUSPENDED);
        when(providers.findByUserId(10L)).thenReturn(Optional.of(profile));

        // Suspended provider -> forbidden on editable endpoints
        MediaUploadRequest pdfReq =
                new MediaUploadRequest(
                        " license.pdf ", "application/pdf", 1024L, MediaType.DOCUMENT, null, null);
        assertThatThrownBy(() -> service.requestUploadUrl(pdfReq, "prov"))
                .isInstanceOf(SystemException.class)
                .hasMessageContaining("tạm đình chỉ");

        profile.setVerificationStatus(ProviderVerificationStatus.VERIFIED);

        // Invalid MIME / size validation
        assertThatThrownBy(
                        () ->
                                service.requestUploadUrl(
                                        new MediaUploadRequest(
                                                "x.txt",
                                                "text/plain",
                                                100L,
                                                MediaType.DOCUMENT,
                                                null,
                                                null),
                                        "prov"))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(
                        () ->
                                service.requestUploadUrl(
                                        new MediaUploadRequest(
                                                "x.pdf",
                                                null,
                                                100L,
                                                MediaType.DOCUMENT,
                                                null,
                                                null),
                                        "prov"))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(
                        () ->
                                service.requestUploadUrl(
                                        new MediaUploadRequest(
                                                "x.pdf",
                                                "application/pdf",
                                                0L,
                                                MediaType.DOCUMENT,
                                                null,
                                                null),
                                        "prov"))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(
                        () ->
                                service.requestUploadUrl(
                                        new MediaUploadRequest(
                                                "x.pdf",
                                                "application/pdf",
                                                25_000_001L,
                                                MediaType.DOCUMENT,
                                                null,
                                                null),
                                        "prov"))
                .isInstanceOf(SystemException.class);

        // Valid PDF and JPEG uploads
        MediaAssetResponse registered =
                new MediaAssetResponse(
                        99L,
                        "license.pdf",
                        "k",
                        "application/pdf",
                        1024L,
                        MediaType.DOCUMENT,
                        "PROVIDER_DOCUMENT",
                        "20",
                        "prov",
                        MediaVisibility.PRIVATE,
                        "MINIO",
                        false,
                        null,
                        null);
        SignedMediaUrlResponse signed =
                new SignedMediaUrlResponse(99L, "https://put", "upload", 600);
        when(mediaService.register(any(MediaUploadRequest.class), eq("prov")))
                .thenReturn(registered);
        when(mediaService.uploadUrl(99L)).thenReturn(signed);

        assertThat(service.requestUploadUrl(pdfReq, "prov")).isEqualTo(signed);
        assertThat(
                        service.requestUploadUrl(
                                new MediaUploadRequest(
                                        "id.jpg", "IMAGE/JPEG", 2048L, MediaType.IMAGE, null, null),
                                "prov"))
                .isEqualTo(signed);

        // confirmUpload: missing / deleted / wrong owner / happy path
        when(mediaAssets.findById(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.confirmUpload(99L, "prov"))
                .isInstanceOf(SystemException.class);

        MediaAsset asset = new MediaAsset();
        asset.setId(99L);
        asset.setDeleted(false);
        asset.setLinkedEntityType("PROVIDER_DOCUMENT");
        asset.setLinkedEntityId("20");
        asset.setUploadedBy("someone_else");
        when(mediaAssets.findById(99L)).thenReturn(Optional.of(asset));
        assertThatThrownBy(() -> service.confirmUpload(99L, "prov"))
                .isInstanceOf(SystemException.class);

        asset.setUploadedBy("prov");
        when(mediaService.confirm(99L, "prov")).thenReturn(registered);
        assertThat(service.confirmUpload(99L, "prov")).isEqualTo(registered);

        // downloadUrl: doc missing, doc with active mediaAsset, doc with legacy fileUrl, doc with
        // neither
        when(documents.findByIdAndProviderId(1L, 20L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.downloadUrl(1L, "prov"))
                .isInstanceOf(SystemException.class);

        ProviderDocument doc = new ProviderDocument();
        doc.setId(1L);
        doc.setMediaAsset(asset);
        SignedMediaUrlResponse dlSigned =
                new SignedMediaUrlResponse(99L, "https://get", "download", 300);
        when(documents.findByIdAndProviderId(1L, 20L)).thenReturn(Optional.of(doc));
        when(mediaService.downloadUrl(99L, "prov")).thenReturn(dlSigned);
        assertThat(service.downloadUrl(1L, "prov")).isEqualTo(dlSigned);

        // Deleted mediaAsset falls back to fileUrl
        asset.setDeleted(true);
        doc.setFileUrl("https://cdn.example/legacy.pdf");
        SignedMediaUrlResponse legacy = service.downloadUrl(1L, "prov");
        assertThat(legacy.mediaId()).isEqualTo(1L);
        assertThat(legacy.url()).isEqualTo("https://cdn.example/legacy.pdf");
        assertThat(legacy.expiresInSeconds()).isZero();

        // Neither active mediaAsset nor fileUrl -> notFound
        doc.setMediaAsset(null);
        doc.setFileUrl("   ");
        assertThatThrownBy(() -> service.downloadUrl(1L, "prov"))
                .isInstanceOf(SystemException.class)
                .hasMessageContaining("DOCUMENT_FILE_NOT_FOUND");

        // discardUpload: missing/deleted returns silently
        when(mediaAssets.findById(500L)).thenReturn(Optional.empty());
        service.discardUpload(500L, "prov");
        verify(mediaService, never()).delete(500L, "prov");

        // discardUpload: wrong owner -> forbidden
        MediaAsset otherAsset = new MediaAsset();
        otherAsset.setId(501L);
        otherAsset.setDeleted(false);
        otherAsset.setLinkedEntityType("PROVIDER_DOCUMENT");
        otherAsset.setLinkedEntityId("999");
        otherAsset.setUploadedBy("prov");
        when(mediaAssets.findById(501L)).thenReturn(Optional.of(otherAsset));
        assertThatThrownBy(() -> service.discardUpload(501L, "prov"))
                .isInstanceOf(SystemException.class);

        // discardUpload: in use -> conflict
        otherAsset.setLinkedEntityId("20");
        when(documents.existsByMediaAssetId(501L)).thenReturn(true);
        assertThatThrownBy(() -> service.discardUpload(501L, "prov"))
                .isInstanceOf(SystemException.class);

        // discardUpload: valid -> deletes
        when(documents.existsByMediaAssetId(501L)).thenReturn(false);
        service.discardUpload(501L, "prov");
        verify(mediaService).delete(501L, "prov");
    }
}
