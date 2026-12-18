package com.uav.platform.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEquipmentReservationDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IMissionPreflightLogDao;
import com.uav.platform.dao.IStationDao;
import com.uav.platform.dao.ITrainingAssetDao;
import com.uav.platform.dao.ITrainingDocumentDao;
import com.uav.platform.dao.ITrainingLessonDao;
import com.uav.platform.dao.ITrainingLessonProgressDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.IUserTrainingProgressDao;
import com.uav.platform.dao.base.HibernateSpecification;
import com.uav.platform.dto.record.IdCountRow;
import com.uav.platform.dto.record.ObjectStream;
import com.uav.platform.dto.request.MissionEquipmentRedispatchRequest;
import com.uav.platform.dto.request.MissionResourceRedispatchRequest;
import com.uav.platform.dto.request.MissionUavReplacementRequest;
import com.uav.platform.dto.request.MissionUavUnassignmentRequest;
import com.uav.platform.dto.request.ResourceAssignmentRequest;
import com.uav.platform.dto.response.MissionDispatchResourcesResponse;
import com.uav.platform.dto.response.TrainingCourseDetailResponse;
import com.uav.platform.dto.response.TrainingCourseSummaryResponse;
import com.uav.platform.dto.response.TrainingLessonDetailResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Equipment;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionEquipmentReservation;
import com.uav.platform.entity.MissionPreflightLog;
import com.uav.platform.entity.Station;
import com.uav.platform.entity.TrainingAsset;
import com.uav.platform.entity.TrainingDocument;
import com.uav.platform.entity.TrainingLesson;
import com.uav.platform.entity.Uav;
import com.uav.platform.enums.EquipmentStatus;
import com.uav.platform.enums.EquipmentType;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.StationStatus;
import com.uav.platform.enums.TrainingAssetStatus;
import com.uav.platform.enums.TrainingLessonType;
import com.uav.platform.enums.UavStatus;
import com.uav.platform.enums.UserRole;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.InventoryService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.MissionEventService;
import com.uav.platform.service.MissionResourceService;
import com.uav.platform.service.NotificationService;
import com.uav.platform.service.ObjectStorageService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.TrainingMediaUrls;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

class SonarBranch2DispatchTrainingTest {

    // ==================== MissionDispatchServiceImpl ====================

    @SuppressWarnings("unchecked")
    @Test
    void missionDispatch_allMissedLinesAndBranches() {
        IMissionDao missions = mock(IMissionDao.class);
        PermissionService permissions = mock(PermissionService.class);
        AuditLogService audit = mock(AuditLogService.class);
        IMissionEventDao events = mock(IMissionEventDao.class);
        IStationDao stations = mock(IStationDao.class);
        InventoryService inventory = mock(InventoryService.class);
        IMissionEquipmentReservationDao reservations = mock(IMissionEquipmentReservationDao.class);
        MissionAccessService access = mock(MissionAccessService.class);
        MissionEventService missionEvents = mock(MissionEventService.class);
        MissionResourceService resources = mock(MissionResourceService.class);
        MissionMapper missionMapper = mock(MissionMapper.class);

        MissionDispatchServiceImpl svc =
                new MissionDispatchServiceImpl(
                        missions,
                        permissions,
                        audit,
                        events,
                        stations,
                        inventory,
                        reservations,
                        access,
                        missionEvents,
                        resources,
                        missionMapper);

        ObjectProvider<IMissionPreflightLogDao> preflightProvider = mock(ObjectProvider.class);
        IMissionPreflightLogDao preflightDao = mock(IMissionPreflightLogDao.class);
        svc.setPreflightLogs(preflightProvider);

        ObjectProvider<NotificationService> notifProvider = mock(ObjectProvider.class);
        NotificationService notifSvc = mock(NotificationService.class);
        svc.setNotifications(notifProvider);

        Authentication auth = mock(Authentication.class);
        when(auth.getName()).thenReturn("dispatcher1");
        when(permissions.has(eq(auth), anyString())).thenReturn(true);
        when(resources.excludedStatuses()).thenReturn(List.of(MissionStatus.CANCELLED));

        Station st1 = new Station();
        st1.setId(1L);
        st1.setCode("ST-1");
        st1.setStatus(StationStatus.ACTIVE);

        Station st2 = new Station();
        st2.setId(2L);
        st2.setCode("ST-2");
        st2.setStatus(StationStatus.ACTIVE);

        Station stInactive = new Station();
        stInactive.setId(3L);
        stInactive.setCode("ST-3");
        stInactive.setStatus(StationStatus.INACTIVE);

        Mission m = new Mission();
        m.setId(10L);
        m.setCode("MSN-10");
        m.setTitle("Survey");
        m.setStatus(MissionStatus.CONFIRMED);
        m.setVersion(1L);
        m.setStartTime(LocalDateTime.now().plusHours(1));
        m.setExpectedEndTime(LocalDateTime.now().plusHours(2));
        when(access.accessibleForUpdate(10L, auth)).thenReturn(m);

        // ensureResourceAssignmentAllowed invalid status (line 816)
        m.setStatus(MissionStatus.DRAFT);
        assertThatThrownBy(() -> svc.ensureResourceAssignmentAllowed(m))
                .isInstanceOf(SystemException.class);
        m.setStatus(MissionStatus.CONFIRMED);

        // assignStation: inactive station (line 108), UAV station mismatch (lines 110-112), active
        // reservation station conflict (lines 118-120)
        when(stations.findById(3L)).thenReturn(Optional.of(stInactive));
        assertThatThrownBy(() -> svc.assignStation(10L, new ResourceAssignmentRequest(3L), auth))
                .isInstanceOf(SystemException.class);

        Uav uavAtSt2 = new Uav("M30", "U-2", "DJI");
        uavAtSt2.setId(20L);
        uavAtSt2.setStation(st2);
        m.setUav(uavAtSt2);
        when(stations.findById(1L)).thenReturn(Optional.of(st1));
        assertThatThrownBy(() -> svc.assignStation(10L, new ResourceAssignmentRequest(1L), auth))
                .isInstanceOf(SystemException.class);

        m.setUav(null);
        Equipment eqAtSt2 = new Equipment("Battery", EquipmentType.BATTERY, "B-1", st2);
        eqAtSt2.setId(30L);
        MissionEquipmentReservation resAtSt2 = new MissionEquipmentReservation();
        resAtSt2.setId(300L);
        resAtSt2.setMission(m);
        resAtSt2.setEquipment(eqAtSt2);
        resAtSt2.setQuantity(2);
        when(resources.activeReservationsLocked(10L)).thenReturn(List.of(resAtSt2));
        when(resources.sameStation(st1, st2)).thenReturn(false);
        assertThatThrownBy(() -> svc.assignStation(10L, new ResourceAssignmentRequest(1L), auth))
                .isInstanceOf(SystemException.class);

        // assignStation success with preflightProvider.getIfAvailable() == null (line 82)
        when(resources.activeReservationsLocked(10L)).thenReturn(List.of());
        when(preflightProvider.getIfAvailable()).thenReturn(null);
        svc.assignStation(10L, new ResourceAssignmentRequest(1L), auth);
        assertThat(m.getStation()).isEqualTo(st1);

        // assignUav: already different UAV (line 149), station mismatch (line 159), overlapping UAV
        // (line 167)
        m.setUav(uavAtSt2);
        assertThatThrownBy(() -> svc.assignUav(10L, new ResourceAssignmentRequest(21L), auth))
                .isInstanceOf(SystemException.class);

        m.setUav(null);
        Uav uavAvailAtSt2 = new Uav("M30", "U-21", "DJI");
        uavAvailAtSt2.setId(21L);
        uavAvailAtSt2.setStatus(UavStatus.AVAILABLE);
        uavAvailAtSt2.setStation(st2);
        when(resources.lockUav(21L)).thenReturn(uavAvailAtSt2);
        assertThatThrownBy(() -> svc.assignUav(10L, new ResourceAssignmentRequest(21L), auth))
                .isInstanceOf(SystemException.class);

        uavAvailAtSt2.setStation(st1);
        when(missions.exists(any(HibernateSpecification.class))).thenReturn(true);
        assertThatThrownBy(() -> svc.assignUav(10L, new ResourceAssignmentRequest(21L), auth))
                .isInstanceOf(SystemException.class);

        // assignUav success with preflight log clearedForTakeoff=false & uavChanged=true (line 90)
        when(missions.exists(any(HibernateSpecification.class))).thenReturn(false);
        when(preflightProvider.getIfAvailable()).thenReturn(preflightDao);
        MissionPreflightLog pfLog = new MissionPreflightLog();
        pfLog.setClearedForTakeoff(false);
        pfLog.setAirframeAndPropellersSafe(true);
        when(preflightDao.findByMissionId(10L)).thenReturn(Optional.of(pfLog));
        svc.assignUav(10L, new ResourceAssignmentRequest(21L), auth);
        verify(preflightDao).save(pfLog);

        // replaceUav: previous IN_USE (line 214), overlapping replacement (line 237), inactive
        // replacement station
        uavAvailAtSt2.setStatus(UavStatus.IN_USE);
        Uav uavRep = new Uav("M350", "U-22", "DJI");
        uavRep.setId(22L);
        uavRep.setStatus(UavStatus.AVAILABLE);
        uavRep.setStation(st1);
        when(resources.lockUav(22L)).thenReturn(uavRep);
        assertThatThrownBy(
                        () ->
                                svc.replaceUav(
                                        10L,
                                        new MissionUavReplacementRequest(21L, 22L, "swap"),
                                        auth))
                .isInstanceOf(SystemException.class);

        uavAvailAtSt2.setStatus(UavStatus.ASSIGNED);
        uavRep.setStation(stInactive);
        assertThatThrownBy(
                        () ->
                                svc.replaceUav(
                                        10L,
                                        new MissionUavReplacementRequest(21L, 22L, "swap"),
                                        auth))
                .isInstanceOf(SystemException.class);

        uavRep.setStation(st1);
        when(missions.exists(any(HibernateSpecification.class))).thenReturn(true);
        assertThatThrownBy(
                        () ->
                                svc.replaceUav(
                                        10L,
                                        new MissionUavReplacementRequest(21L, 22L, "swap"),
                                        auth))
                .isInstanceOf(SystemException.class);
        when(missions.exists(any(HibernateSpecification.class))).thenReturn(false);

        // unassignUav: previous IN_USE (line 268)
        uavAvailAtSt2.setStatus(UavStatus.IN_USE);
        assertThatThrownBy(
                        () ->
                                svc.unassignUav(
                                        10L, new MissionUavUnassignmentRequest(21L, "pull"), auth))
                .isInstanceOf(SystemException.class);

        // assignOperator: different operator already assigned (lines 358-359)
        AppUser op1 = new AppUser();
        op1.setId(50L);
        op1.setUsername("op1");
        m.setOperator(op1);
        assertThatThrownBy(() -> svc.assignOperator(10L, new ResourceAssignmentRequest(51L), auth))
                .isInstanceOf(SystemException.class);

        // reserveEquipment: station mismatch (line 398) & inactive/insufficient quantity (line 401)
        when(resources.lockEquipment(30L)).thenReturn(eqAtSt2);
        assertThatThrownBy(
                        () ->
                                svc.reserveEquipment(
                                        10L, new ResourceAssignmentRequest(30L, 1, null), auth))
                .isInstanceOf(SystemException.class);

        eqAtSt2.setStation(st1);
        eqAtSt2.setStatus(EquipmentStatus.INACTIVE);
        when(resources.sameStation(st1, st1)).thenReturn(true);
        assertThatThrownBy(
                        () ->
                                svc.reserveEquipment(
                                        10L, new ResourceAssignmentRequest(30L, 1, null), auth))
                .isInstanceOf(SystemException.class);

        eqAtSt2.setStatus(EquipmentStatus.ACTIVE);
        eqAtSt2.setAvailableQuantity(1);
        assertThatThrownBy(
                        () ->
                                svc.reserveEquipment(
                                        10L, new ResourceAssignmentRequest(30L, 5, null), auth))
                .isInstanceOf(SystemException.class);

        // dispatchResources with reservation whose equipment has null station (line 448)
        Equipment eqNoStation = new Equipment("Lens", EquipmentType.CAMERA, "L-1", null);
        eqNoStation.setId(31L);
        MissionEquipmentReservation resNoSt = new MissionEquipmentReservation();
        resNoSt.setId(301L);
        resNoSt.setEquipment(eqNoStation);
        resNoSt.setQuantity(1);
        when(reservations.findByMissionIdOrderByIdAsc(10L)).thenReturn(List.of(resNoSt));
        MissionDispatchResourcesResponse dr = svc.dispatchResources(10L, auth);
        assertThat(dr.reservations().get(0).stationId()).isNull();

        // redispatchOperator: notifyAssignedOperator returns false -> fallback to
        // missionEvents.notifyUser (lines 499-505, 522, 526, 538-539)
        AppUser op2 = new AppUser();
        op2.setId(51L);
        op2.setUsername("op2");
        when(resources.lockOperator(50L)).thenReturn(op1);
        when(resources.lockOperator(51L)).thenReturn(op2);
        when(missionEvents.deliversNotifications()).thenReturn(true);

        // Case A: notifProvider.getIfAvailable() == null (line 526) -> falls back to
        // missionEvents.notifyUser (lines 499-505)
        when(notifProvider.getIfAvailable()).thenReturn(null);
        svc.redispatchOperator(10L, new MissionResourceRedispatchRequest(1L, 51L, "shift"), auth);
        verify(missionEvents).notifyUser(eq(op2), eq("dispatcher1"), eq(m), any(), eq("shift"));

        // Case B: notifSvc throws RuntimeException (lines 538-539)
        m.setOperator(op1);
        m.setTitle(null);
        when(notifProvider.getIfAvailable()).thenReturn(notifSvc);
        doThrow(new RuntimeException("mail err")).when(notifSvc).sendNotification(any());
        svc.redispatchOperator(10L, new MissionResourceRedispatchRequest(1L, 51L, "shift2"), auth);

        // Case C: actor == replacement operator -> line 522 returns false early
        m.setOperator(op1);
        AppUser selfOp = new AppUser();
        selfOp.setId(52L);
        selfOp.setUsername("dispatcher1");
        when(resources.lockOperator(52L)).thenReturn(selfOp);
        svc.redispatchOperator(10L, new MissionResourceRedispatchRequest(1L, 52L, "self"), auth);

        // redispatchEquipment validation branches (lines 603-612, 626)
        when(reservations.findById(300L)).thenReturn(Optional.of(resAtSt2));
        resAtSt2.setReleased(false);
        assertThatThrownBy(
                        () ->
                                svc.redispatchEquipment(
                                        10L,
                                        new MissionEquipmentRedispatchRequest(
                                                1L, 300L, 30L, 0, "bad"),
                                        auth))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(
                        () ->
                                svc.redispatchEquipment(
                                        10L,
                                        new MissionEquipmentRedispatchRequest(
                                                1L, 300L, 0L, 1, "bad"),
                                        auth))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(
                        () ->
                                svc.redispatchEquipment(
                                        10L,
                                        new MissionEquipmentRedispatchRequest(
                                                1L, 300L, null, 2, "bad"),
                                        auth))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(
                        () ->
                                svc.redispatchEquipment(
                                        10L,
                                        new MissionEquipmentRedispatchRequest(
                                                1L, 300L, 30L, 2, "same"),
                                        auth))
                .isInstanceOf(SystemException.class);

        // Helper validation methods (lines 718, 734, 741, 743)
        assertThatThrownBy(() -> svc.dispatchMission(10L, null, auth))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> svc.dispatchMission(10L, -1L, auth))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> svc.resourceDispatchReason(null))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> svc.resourceDispatchReason("  "))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> svc.resourceDispatchReason("x".repeat(501)))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> svc.requireDifferentResource(5L, 5L))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> svc.requireDifferentResource(5L, 0L))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> svc.dispatchReason("x".repeat(501)))
                .isInstanceOf(SystemException.class);
    }

    // ==================== TrainingCourseServiceImpl ====================

    @Test
    void trainingCourseService_allMissedLinesAndBranches() throws Exception {
        ITrainingDocumentDao documents = mock(ITrainingDocumentDao.class);
        ITrainingLessonDao lessons = mock(ITrainingLessonDao.class);
        ITrainingLessonProgressDao lessonProgress = mock(ITrainingLessonProgressDao.class);
        IUserTrainingProgressDao courseProgress = mock(IUserTrainingProgressDao.class);
        ITrainingAssetDao assets = mock(ITrainingAssetDao.class);
        IUserDao users = mock(IUserDao.class);
        TrainingMediaUrls mediaUrls = mock(TrainingMediaUrls.class);
        PermissionService permissionService = mock(PermissionService.class);
        ObjectStorageService storage = mock(ObjectStorageService.class);

        TrainingCourseServiceImpl svc =
                new TrainingCourseServiceImpl(
                        documents,
                        lessons,
                        lessonProgress,
                        courseProgress,
                        assets,
                        users,
                        mediaUrls,
                        permissionService,
                        storage);

        TrainingCourseServiceImpl svcNoStorage =
                new TrainingCourseServiceImpl(
                        documents,
                        lessons,
                        lessonProgress,
                        courseProgress,
                        assets,
                        users,
                        mediaUrls);

        AppUser admin = new AppUser();
        admin.setId(1L);
        admin.setUsername("admin");
        admin.setRole(UserRole.ROLE_ADMIN);

        AppUser pilot = new AppUser();
        pilot.setId(2L);
        pilot.setUsername("pilot");
        pilot.setRole(UserRole.ROLE_PILOT);

        Authentication adminAuth = mock(Authentication.class);
        when(adminAuth.isAuthenticated()).thenReturn(true);
        when(adminAuth.getName()).thenReturn("admin");
        when(users.findByUsername("admin")).thenReturn(Optional.of(admin));

        Authentication pilotAuth = mock(Authentication.class);
        when(pilotAuth.isAuthenticated()).thenReturn(true);
        when(pilotAuth.getName()).thenReturn("pilot");
        when(users.findByUsername("pilot")).thenReturn(Optional.of(pilot));

        // 1) listCourses: manager gets empty from findByTargetPortalOrderBySortOrderAscIdAsc ->
        // falls back to activeTrue (line 148), empty returns List.of()
        when(documents.findByTargetPortalOrderBySortOrderAscIdAsc("ADMIN")).thenReturn(List.of());
        when(documents.findByTargetPortalAndActiveTrueOrderBySortOrderAscIdAsc("ADMIN"))
                .thenReturn(List.of());
        assertThat(svc.listCourses("ADMIN", adminAuth)).isEmpty();
        assertThat(svc.listCourses("invalid-portal", null)).isEmpty();

        // 2) getCourseSummary (lines 265-269), coverUrl non-null (line 686), user == null in
        // loadState (line 620)
        TrainingDocument doc = new TrainingDocument();
        doc.setId(10L);
        doc.setCode("TRN-1");
        doc.setSlug("trn-1");
        doc.setTitle("Safety 101");
        doc.setTargetPortal("CUSTOMER");
        doc.setActive(true);
        doc.setCoverAssetId(99L);
        doc.setChecklistJson("{invalid-json"); // hits parseList catch block (lines 760-764)

        TrainingAsset cover = new TrainingAsset();
        cover.setId(99L);
        cover.setFileName("cover.png");
        when(documents.findById(10L)).thenReturn(Optional.of(doc));
        when(assets.findById(99L)).thenReturn(Optional.of(cover));
        when(mediaUrls.signedGet(cover)).thenReturn("https://cdn/cover.png");
        when(lessons.findByDocumentIdAndActiveTrueOrderBySortOrderAscIdAsc(10L))
                .thenReturn(List.of());
        TrainingCourseSummaryResponse summaryResp = svc.getCourseSummary(10L, null);
        assertThat(summaryResp.coverUrl()).isEqualTo("https://cdn/cover.png");

        // getCourse with malformed checklist JSON & resourceCounts null/null-element rows
        when(documents.findByCodeIgnoreCaseOrSlugIgnoreCase("trn-1", "trn-1"))
                .thenReturn(Optional.of(doc));
        TrainingLesson docLesson = new TrainingLesson();
        docLesson.setId(20L);
        docLesson.setDocument(doc);
        docLesson.setTitle("Doc Lesson");
        docLesson.setType(TrainingLessonType.DOCUMENT);
        docLesson.setActive(true);
        docLesson.setDocumentAssetId(500L); // missing in assets -> line 583 returns null
        when(lessons.findByDocumentIdAndActiveTrueOrderBySortOrderAscIdAsc(10L))
                .thenReturn(List.of(docLesson));
        when(lessons.countResources(any()))
                .thenReturn(
                        java.util.Arrays.asList(
                                null, new IdCountRow(null, 1L), new IdCountRow(20L, 2L)));
        TrainingCourseDetailResponse detail = svc.getCourse("trn-1", null);
        assertThat(detail.checklistSteps()).isEmpty();
        assertThat(detail.sections()).hasSize(1);

        // readable(doc, user) 2-arg overload (line 725) & canManage permissionService branches
        // (lines 717-720)
        assertThat(TrainingCourseServiceImpl.readable(doc, pilot)).isTrue();
        when(permissionService.has(pilotAuth, "USER_PERMISSION_MANAGE")).thenReturn(false);
        when(permissionService.has(pilotAuth, "USER_MANAGE")).thenReturn(true);
        assertThat(svc.canManage(pilot, pilotAuth)).isTrue();
        assertThat(svcNoStorage.canManage(pilot, pilotAuth)).isFalse();

        // 3) getLesson with user == null (line 280), document missing pdf (line 583), document
        // empty (line 596),
        //    video invalid external URL (lines 610-611) & empty video (line 614)
        when(lessons.findById(20L)).thenReturn(Optional.of(docLesson));
        when(assets.findAllById(any())).thenReturn(List.of());
        TrainingLessonDetailResponse ld1 = svc.getLesson(20L, null);
        assertThat(ld1.document()).isNull();

        docLesson.setDocumentAssetId(null);
        docLesson.setDocumentUrl("  ");
        TrainingLessonDetailResponse ld2 = svc.getLesson(20L, null);
        assertThat(ld2.document()).isNull();

        TrainingLesson vidLesson = new TrainingLesson();
        vidLesson.setId(21L);
        vidLesson.setDocument(doc);
        vidLesson.setTitle("Vid");
        vidLesson.setType(TrainingLessonType.VIDEO);
        vidLesson.setActive(true);
        vidLesson.setVideoUrl("https://unsupported.example/vid");
        when(lessons.findById(21L)).thenReturn(Optional.of(vidLesson));
        assertThat(svc.getLesson(21L, null).video()).isNull();

        vidLesson.setVideoUrl(null);
        assertThat(svc.getLesson(21L, null).video()).isNull();

        // updateLessonProgress with null request (line 294, 302)
        when(lessonProgress.findByUserIdAndLessonId(2L, 21L)).thenReturn(Optional.empty());
        assertThat(svc.updateLessonProgress(21L, null, pilotAuth).completed()).isFalse();

        // 4) streamAsset: all missed lines (372, 380, 384, 388, 402-406, 412-414, 434-437, 442-449,
        // 462-468, 479-486)
        when(mediaUrls.verifySignature(eq("GET"), anyLong(), any(), any())).thenReturn(false);
        assertThatThrownBy(() -> svc.streamAsset(1L, null, false, null, null, null))
                .isInstanceOf(SystemException.class);

        when(assets.findById(404L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> svc.streamAsset(404L, null, false, null, null, pilotAuth))
                .isInstanceOf(SystemException.class);

        TrainingAsset pendingAsset = new TrainingAsset();
        pendingAsset.setId(2L);
        pendingAsset.setStatus(TrainingAssetStatus.PENDING);
        when(assets.findById(2L)).thenReturn(Optional.of(pendingAsset));
        assertThatThrownBy(() -> svc.streamAsset(2L, null, false, null, null, pilotAuth))
                .isInstanceOf(SystemException.class);

        TrainingAsset readyAsset = new TrainingAsset();
        readyAsset.setId(3L);
        readyAsset.setStatus(TrainingAssetStatus.READY);
        readyAsset.setObjectKey("training/doc.pdf");
        readyAsset.setFileName("doc.pdf");
        readyAsset.setContentType("not/a/valid/mime/type!!!");
        readyAsset.setSizeBytes(123L);
        when(assets.findById(3L)).thenReturn(Optional.of(readyAsset));

        // storage == null (line 388)
        assertThatThrownBy(() -> svcNoStorage.streamAsset(3L, null, false, null, null, pilotAuth))
                .isInstanceOf(SystemException.class);

        // headOnly && normalizedRange == null (lines 401-406) + invalid media type -> octet-stream
        // (lines 479-486)
        ResponseEntity<StreamingResponseBody> headResp =
                svc.streamAsset(3L, "  ", true, null, null, pilotAuth);
        assertThat(headResp.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(headResp.getHeaders().getContentType())
                .isEqualTo(MediaType.APPLICATION_OCTET_STREAM);
        assertThat(headResp.getHeaders().getContentLength()).isEqualTo(123L);
        headResp.getBody().writeTo(new ByteArrayOutputStream());

        // storage.openStream throws RuntimeException (lines 412-415)
        when(storage.openStream("training/doc.pdf", null))
                .thenThrow(new RuntimeException("r2 down"));
        assertThatThrownBy(() -> svc.streamAsset(3L, null, false, null, null, pilotAuth))
                .isInstanceOf(SystemException.class);

        // headOnly with range -> opens stream, closes stream throwing IOException (lines 440-449)
        InputStream badCloseStream = mock(InputStream.class);
        doThrow(new IOException("close err")).when(badCloseStream).close();
        when(storage.openStream("training/doc.pdf", "bytes=0-10"))
                .thenReturn(
                        new ObjectStream(
                                badCloseStream,
                                null,
                                -1L,
                                "bytes 0-10/123",
                                "bytes",
                                "\"etag-1\""));
        ResponseEntity<StreamingResponseBody> headRangeResp =
                svc.streamAsset(3L, " bytes=0-10 ", true, null, null, pilotAuth);
        assertThat(headRangeResp.getStatusCode()).isEqualTo(HttpStatus.PARTIAL_CONTENT);
        headRangeResp.getBody().writeTo(new ByteArrayOutputStream());

        // GET with contentLength == -1 -> uses asset.getSizeBytes() (lines 434-437), and client
        // abort IOException (lines 462-468)
        readyAsset.setContentType("application/pdf");
        InputStream abortStream = mock(InputStream.class);
        when(abortStream.read(any(byte[].class))).thenThrow(new IOException("broken pipe"));
        org.mockito.Mockito.doReturn(
                        new ObjectStream(abortStream, "application/pdf", -1L, null, "bytes", null))
                .when(storage)
                .openStream("training/doc.pdf", null);
        ResponseEntity<StreamingResponseBody> getResp =
                svc.streamAsset(3L, null, false, null, null, pilotAuth);
        assertThat(getResp.getHeaders().getContentLength()).isEqualTo(123L);
        getResp.getBody().writeTo(new ByteArrayOutputStream());
    }
}
