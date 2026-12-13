package com.uav.platform.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IMissionReviewDao;
import com.uav.platform.dao.IStationDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.base.HibernateSpecification;
import com.uav.platform.dto.record.MissionFilter;
import com.uav.platform.dto.request.MissionAcceptanceRequest;
import com.uav.platform.dto.request.MissionCompletionRequest;
import com.uav.platform.dto.request.MissionCreateRequest;
import com.uav.platform.dto.request.MissionEquipmentRedispatchRequest;
import com.uav.platform.dto.request.MissionFailureRequest;
import com.uav.platform.dto.request.MissionForceFailRequest;
import com.uav.platform.dto.request.MissionMediaRequest;
import com.uav.platform.dto.request.MissionPermitUpsertRequest;
import com.uav.platform.dto.request.MissionPermitVerifyRequest;
import com.uav.platform.dto.request.MissionPreflightUpsertRequest;
import com.uav.platform.dto.request.MissionResourceRedispatchRequest;
import com.uav.platform.dto.request.MissionReviewUpsertRequest;
import com.uav.platform.dto.request.MissionUavReplacementRequest;
import com.uav.platform.dto.request.MissionUavUnassignmentRequest;
import com.uav.platform.dto.request.MissionUpdateRequest;
import com.uav.platform.dto.request.ResourceAssignmentRequest;
import com.uav.platform.dto.response.FlightPlanResponse;
import com.uav.platform.dto.response.MediaAssetResponse;
import com.uav.platform.dto.response.MissionAvailabilityResponse;
import com.uav.platform.dto.response.MissionDispatchCandidatesResponse;
import com.uav.platform.dto.response.MissionDispatchResourcesResponse;
import com.uav.platform.dto.response.MissionEventResponse;
import com.uav.platform.dto.response.MissionInspectionReportResponse;
import com.uav.platform.dto.response.MissionMediaResponse;
import com.uav.platform.dto.response.MissionPreflightResponse;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.dto.response.MissionReviewResponse;
import com.uav.platform.dto.response.OperatorLogbookResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionEvent;
import com.uav.platform.entity.MissionPreflightLog;
import com.uav.platform.entity.MissionReview;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.ServiceOffering;
import com.uav.platform.entity.Station;
import com.uav.platform.entity.Uav;
import com.uav.platform.enums.FlightPermitStatus;
import com.uav.platform.enums.MediaRole;
import com.uav.platform.enums.MediaType;
import com.uav.platform.enums.MediaVisibility;
import com.uav.platform.enums.MissionEventType;
import com.uav.platform.enums.MissionPriority;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.MissionType;
import com.uav.platform.enums.StationStatus;
import com.uav.platform.enums.UavStatus;
import com.uav.platform.enums.UserRole;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MissionEventMapper;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.MissionDispatchService;
import com.uav.platform.service.MissionExtendedWorkflowService;
import com.uav.platform.service.MissionLifecycleService;
import com.uav.platform.service.MissionMediaService;
import com.uav.platform.service.MissionQueryService;
import com.uav.platform.service.MissionResourceService;
import com.uav.platform.service.PermissionService;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Set;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class BatchCMissionExamCoverageTest {

    @Mock private MissionLifecycleService lifecycle;
    @Mock private MissionQueryService queries;
    @Mock private MissionDispatchService dispatch;
    @Mock private MissionMediaService media;
    @Mock private MissionExtendedWorkflowService extended;

    @Mock private IMissionDao missions;
    @Mock private IUserDao users;
    @Mock private PermissionService permissions;
    @Mock private IMissionEventDao events;
    @Mock private IStationDao stations;
    @Mock private IUavDao uavs;
    @Mock private IMissionReviewDao reviews;
    @Mock private MissionAccessService access;
    @Mock private MissionResourceService resources;
    @Mock private MissionMapper missionMapper;
    @Mock private MissionEventMapper missionEventMapper;

    // -------------------------------------------------------------------------
    // MissionServiceImpl
    // -------------------------------------------------------------------------

    @Test
    void missionServiceImpl_delegatesAllMethodsAndGuardsMissingExtendedService() {
        Authentication auth = auth("admin");
        MissionServiceImpl noExt = new MissionServiceImpl(lifecycle, queries, dispatch, media);
        assertThatThrownBy(() -> noExt.cloneMission(1L, auth))
                .isInstanceOf(IllegalStateException.class);

        MissionServiceImpl svc =
                new MissionServiceImpl(lifecycle, queries, dispatch, media, extended);
        MissionResponse mr = mock(MissionResponse.class);
        MissionCreateRequest createReq = mock(MissionCreateRequest.class);
        MissionUpdateRequest updateReq = mock(MissionUpdateRequest.class);
        ResourceAssignmentRequest assignReq = mock(ResourceAssignmentRequest.class);
        MissionUavReplacementRequest replaceReq = mock(MissionUavReplacementRequest.class);
        MissionUavUnassignmentRequest unassignReq = mock(MissionUavUnassignmentRequest.class);
        MissionResourceRedispatchRequest resRedisp = mock(MissionResourceRedispatchRequest.class);
        MissionEquipmentRedispatchRequest eqRedisp = mock(MissionEquipmentRedispatchRequest.class);
        MissionCompletionRequest compReq = mock(MissionCompletionRequest.class);
        MissionFailureRequest failReq = mock(MissionFailureRequest.class);
        MissionForceFailRequest ffReq = mock(MissionForceFailRequest.class);
        MissionMediaRequest mediaReq = mock(MissionMediaRequest.class);
        MissionAcceptanceRequest accReq = mock(MissionAcceptanceRequest.class);
        MissionPermitUpsertRequest permitUpsert = mock(MissionPermitUpsertRequest.class);
        MissionPermitVerifyRequest permitVerify = mock(MissionPermitVerifyRequest.class);
        MissionReviewUpsertRequest reviewReq = mock(MissionReviewUpsertRequest.class);
        MissionPreflightUpsertRequest preflightReq = mock(MissionPreflightUpsertRequest.class);
        Pageable pageable = PageRequest.of(0, 10);
        LocalDateTime t1 = LocalDateTime.now();
        LocalDateTime t2 = t1.plusHours(1);

        when(lifecycle.create(createReq, "admin")).thenReturn(mr);
        when(queries.get(1L, auth)).thenReturn(mr);
        when(queries.list(any(), eq(pageable), eq(auth)))
                .thenReturn(PageResponse.from(new PageImpl<>(List.of())));
        when(lifecycle.updateDraft(1L, updateReq, auth)).thenReturn(mr);
        when(lifecycle.submit(1L, auth)).thenReturn(mr);
        when(lifecycle.cancel(1L, null, auth)).thenReturn(mr);
        when(lifecycle.cancel(1L, "r", auth)).thenReturn(mr);
        when(dispatch.assignStation(1L, assignReq, auth)).thenReturn(mr);
        when(dispatch.assignUav(1L, assignReq, auth)).thenReturn(mr);
        when(dispatch.replaceUav(1L, replaceReq, auth)).thenReturn(mr);
        when(dispatch.unassignUav(1L, unassignReq, auth)).thenReturn(mr);
        when(dispatch.assignOperator(1L, assignReq, auth)).thenReturn(mr);
        when(dispatch.reserveEquipment(1L, assignReq, auth)).thenReturn(mr);
        when(dispatch.dispatchResources(1L, auth))
                .thenReturn(mock(MissionDispatchResourcesResponse.class));
        when(dispatch.redispatchOperator(1L, resRedisp, auth)).thenReturn(mr);
        when(dispatch.redispatchStation(1L, resRedisp, auth)).thenReturn(mr);
        when(dispatch.redispatchEquipment(1L, eqRedisp, auth)).thenReturn(mr);
        when(lifecycle.confirm(1L, auth)).thenReturn(mr);
        when(lifecycle.reject(1L, "no", auth)).thenReturn(mr);
        when(lifecycle.ready(1L, auth)).thenReturn(mr);
        when(lifecycle.start(1L, auth)).thenReturn(mr);
        when(lifecycle.complete(1L, compReq, auth)).thenReturn(mr);
        when(lifecycle.fail(1L, failReq, auth)).thenReturn(mr);
        when(lifecycle.forceFail(1L, ffReq, auth)).thenReturn(mr);
        when(media.attachMedia(1L, mediaReq, auth)).thenReturn(mock(MissionMediaResponse.class));
        when(media.listMedia(1L, auth)).thenReturn(List.of());
        when(queries.timeline(1L, auth)).thenReturn(List.of());
        when(queries.availability(t1, t2, 1L, 2L, 3L))
                .thenReturn(new MissionAvailabilityResponse(true, true, true, true, "AVAILABLE"));
        when(lifecycle.acceptOperator(1L, accReq, auth)).thenReturn(mr);
        when(lifecycle.reportOperatorConflict(1L, "conflict", auth)).thenReturn(mr);
        when(lifecycle.upsertPermit(1L, permitUpsert, auth)).thenReturn(mr);
        when(lifecycle.verifyPermit(1L, permitVerify, auth)).thenReturn(mr);
        when(extended.cloneMission(1L, auth)).thenReturn(mr);
        when(extended.getReview(1L, auth)).thenReturn(mock(MissionReviewResponse.class));
        when(extended.upsertReview(1L, reviewReq, auth))
                .thenReturn(mock(MissionReviewResponse.class));
        when(extended.getPreflight(1L, auth)).thenReturn(mock(MissionPreflightResponse.class));
        when(extended.upsertPreflight(1L, preflightReq, auth))
                .thenReturn(mock(MissionPreflightResponse.class));
        when(extended.operatorLogbook(5L, auth)).thenReturn(mock(OperatorLogbookResponse.class));
        when(extended.dispatchCandidates(1L, auth))
                .thenReturn(mock(MissionDispatchCandidatesResponse.class));
        when(extended.autoAssign(1L, auth)).thenReturn(mr);
        when(extended.inspectionReport(1L, List.of(), auth))
                .thenReturn(mock(MissionInspectionReportResponse.class));

        svc.validate(createReq);
        verify(lifecycle).validate(createReq);
        assertThat(svc.create(createReq, "admin")).isSameAs(mr);
        assertThat(svc.get(1L, auth)).isSameAs(mr);
        assertThat(svc.list(MissionFilter.empty(), pageable, auth)).isNotNull();
        assertThat(svc.updateDraft(1L, updateReq, auth)).isSameAs(mr);
        assertThat(svc.submit(1L, auth)).isSameAs(mr);
        assertThat(svc.cancel(1L, auth)).isSameAs(mr);
        assertThat(svc.cancel(1L, "r", auth)).isSameAs(mr);
        assertThat(svc.assignStation(1L, assignReq, auth)).isSameAs(mr);
        assertThat(svc.assignUav(1L, assignReq, auth)).isSameAs(mr);
        assertThat(svc.replaceUav(1L, replaceReq, auth)).isSameAs(mr);
        assertThat(svc.unassignUav(1L, unassignReq, auth)).isSameAs(mr);
        assertThat(svc.assignOperator(1L, assignReq, auth)).isSameAs(mr);
        assertThat(svc.reserveEquipment(1L, assignReq, auth)).isSameAs(mr);
        assertThat(svc.dispatchResources(1L, auth)).isNotNull();
        assertThat(svc.redispatchOperator(1L, resRedisp, auth)).isSameAs(mr);
        assertThat(svc.redispatchStation(1L, resRedisp, auth)).isSameAs(mr);
        assertThat(svc.redispatchEquipment(1L, eqRedisp, auth)).isSameAs(mr);
        assertThat(svc.confirm(1L, auth)).isSameAs(mr);
        assertThat(svc.reject(1L, "no", auth)).isSameAs(mr);
        assertThat(svc.ready(1L, auth)).isSameAs(mr);
        assertThat(svc.start(1L, auth)).isSameAs(mr);
        assertThat(svc.complete(1L, compReq, auth)).isSameAs(mr);
        assertThat(svc.fail(1L, failReq, auth)).isSameAs(mr);
        assertThat(svc.forceFail(1L, ffReq, auth)).isSameAs(mr);
        assertThat(svc.attachMedia(1L, mediaReq, auth)).isNotNull();
        assertThat(svc.listMedia(1L, auth)).isEmpty();
        assertThat(svc.timeline(1L, auth)).isEmpty();
        assertThat(svc.availability(t1, t2, 1L, 2L, 3L).available()).isTrue();
        assertThat(svc.acceptOperator(1L, accReq, auth)).isSameAs(mr);
        assertThat(svc.reportOperatorConflict(1L, "conflict", auth)).isSameAs(mr);
        assertThat(svc.upsertPermit(1L, permitUpsert, auth)).isSameAs(mr);
        assertThat(svc.verifyPermit(1L, permitVerify, auth)).isSameAs(mr);
        assertThat(svc.cloneMission(1L, auth)).isSameAs(mr);
        assertThat(svc.getReview(1L, auth)).isNotNull();
        assertThat(svc.upsertReview(1L, reviewReq, auth)).isNotNull();
        assertThat(svc.getPreflight(1L, auth)).isNotNull();
        assertThat(svc.upsertPreflight(1L, preflightReq, auth)).isNotNull();
        assertThat(svc.operatorLogbook(5L, auth)).isNotNull();
        assertThat(svc.dispatchCandidates(1L, auth)).isNotNull();
        assertThat(svc.autoAssign(1L, auth)).isSameAs(mr);
        assertThat(svc.inspectionReport(1L, auth)).isNotNull();

        MissionServiceImpl noMedia =
                new MissionServiceImpl(lifecycle, queries, dispatch, null, extended);
        assertThat(noMedia.inspectionReport(1L, auth)).isNotNull();
    }

    // -------------------------------------------------------------------------
    // MissionQueryServiceImpl
    // -------------------------------------------------------------------------

    @Test
    void missionQueryService_getListTimelineAndAvailability_coversAllMissedBranches() {
        MissionQueryServiceImpl svc =
                new MissionQueryServiceImpl(
                        missions,
                        users,
                        permissions,
                        events,
                        stations,
                        uavs,
                        access,
                        resources,
                        missionMapper,
                        missionEventMapper);
        ReflectionTestUtils.setField(svc, "reviews", reviews);

        // 1) get() when mapper returns null -> line 140
        Mission m = new Mission();
        m.setId(10L);
        AppUser provUser = user(99L, "provOwner", UserRole.ROLE_PILOT);
        ProviderProfile prov = new ProviderProfile();
        prov.setUser(provUser);
        prov.setDisplayName("SkyTeam");
        m.setProvider(prov);
        AppUser op = user(88L, "op1", UserRole.ROLE_OPERATOR);
        op.setFullName("Operator One");
        m.setOperator(op);
        AppUser cust = user(77L, "cust1", UserRole.ROLE_PILOT);
        m.setCustomer(cust);
        Uav uav = new Uav("M350", "SN-777", "DJI");
        uav.setId(55L);
        m.setUav(uav);

        Authentication provAuth = auth("provOwner");
        when(access.find(10L)).thenReturn(m);
        when(reviews.findByMissionId(10L)).thenReturn(Optional.empty());
        when(missionMapper.toResponse(m)).thenReturn(null);
        assertThat(svc.get(10L, provAuth)).isNull();

        // 2) get() as provider user (shouldAnonymizeProvider -> false, line 184) and
        // unauthenticated (true, line 169)
        MissionResponse resp = mock(MissionResponse.class);
        when(missionMapper.toResponse(m)).thenReturn(resp);
        assertThat(svc.get(10L, provAuth)).isSameAs(resp);

        Authentication unauth = new UsernamePasswordAuthenticationToken("anon", null);
        when(resp.withOrderContext(false, true)).thenReturn(resp);
        assertThat(svc.get(10L, unauth)).isSameAs(resp);

        // 3) list() as operator + resolveReviewedMissionIds empty ids branch (line 156)
        MissionReview reviewItem = new MissionReview();
        reviewItem.setMission(m);
        when(permissions.has(provAuth, "MISSION_VIEW_ALL")).thenReturn(false);
        when(permissions.has(provAuth, "MARKETPLACE_MODERATE")).thenReturn(false);
        when(access.user("provOwner")).thenReturn(op);
        when(missions.findAll(any(HibernateSpecification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(m)));
        when(reviews.findByMissionIdIn(List.of(10L))).thenReturn(List.of(reviewItem));
        when(missionMapper.toResponse(m)).thenReturn(resp);
        when(resp.withOrderContext(true, false)).thenReturn(resp);
        assertThat(svc.list(null, PageRequest.of(0, 5), provAuth).content()).hasSize(1);
        Set<Long> emptyIds =
                ReflectionTestUtils.invokeMethod(
                        svc, "resolveReviewedMissionIds", List.of(new Mission()));
        assertThat(emptyIds).isEmpty();

        // 4) timeline() anonymized for customer
        Authentication custAuth = auth("cust1");
        when(access.accessible(10L, custAuth)).thenReturn(m);
        MissionEvent ev = mock(MissionEvent.class);
        when(events.findByMissionIdOrderByCreatedAtAsc(10L)).thenReturn(List.of(ev));
        MissionEventResponse rawEv =
                new MissionEventResponse(
                        1L,
                        MissionEventType.STATUS_CHANGED,
                        "op1",
                        MissionStatus.DRAFT,
                        MissionStatus.CONFIRMED,
                        "Assigned SkyTeam / Operator One / SN-777",
                        "secret",
                        LocalDateTime.now());
        when(missionEventMapper.toResponse(ev)).thenReturn(rawEv);
        List<MissionEventResponse> tl = svc.timeline(10L, custAuth);
        assertThat(tl).hasSize(1);
        assertThat(tl.get(0).actor()).isEqualTo("Điều phối nền tảng UAV PAS");
        assertThat(tl.get(0).description()).doesNotContain("SkyTeam").doesNotContain("SN-777");

        // 5) availability(): invalid time window (null / end <= start)
        LocalDateTime t1 = LocalDateTime.now().plusHours(1);
        LocalDateTime t2 = t1.plusHours(2);
        assertThat(svc.availability(null, t2, null, null, null).message())
                .isEqualTo("MISSION_TIME_CONFLICT");
        assertThat(svc.availability(t1, t1, null, null, null).message())
                .isEqualTo("MISSION_TIME_CONFLICT");

        // All IDs null -> AVAILABLE
        MissionAvailabilityResponse allNull = svc.availability(t1, t2, null, null, null);
        assertThat(allNull.available()).isTrue();
        assertThat(allNull.message()).isEqualTo("AVAILABLE");

        // Station ACTIVE, UAV AVAILABLE + no overlap, Operator eligible + no overlap -> AVAILABLE
        Station activeStation = new Station();
        activeStation.setId(1L);
        activeStation.setStatus(StationStatus.ACTIVE);
        when(stations.findById(1L)).thenReturn(Optional.of(activeStation));
        uav.setStatus(UavStatus.AVAILABLE);
        when(uavs.findById(55L)).thenReturn(Optional.of(uav));
        when(users.findById(88L)).thenReturn(Optional.of(op));
        when(resources.eligibleOperator(op)).thenReturn(true);
        when(resources.excludedStatuses()).thenReturn(List.of(MissionStatus.CANCELLED));
        when(missions.exists(any(HibernateSpecification.class))).thenReturn(false, false);

        MissionAvailabilityResponse ok = svc.availability(t1, t2, 1L, 55L, 88L);
        assertThat(ok.available()).isTrue();
        assertThat(ok.stationAvailable()).isTrue();
        assertThat(ok.uavAvailable()).isTrue();
        assertThat(ok.operatorAvailable()).isTrue();

        // Station INACTIVE, UAV overlapping, Operator overlapping -> MISSION_TIME_CONFLICT
        activeStation.setStatus(StationStatus.INACTIVE);
        when(missions.exists(any(HibernateSpecification.class))).thenReturn(true, true);
        MissionAvailabilityResponse conflict = svc.availability(t1, t2, 1L, 55L, 88L);
        assertThat(conflict.available()).isFalse();
        assertThat(conflict.stationAvailable()).isFalse();
        assertThat(conflict.uavAvailable()).isFalse();
        assertThat(conflict.operatorAvailable()).isFalse();
        assertThat(conflict.message()).isEqualTo("MISSION_TIME_CONFLICT");
    }

    // -------------------------------------------------------------------------
    // MissionAccessServiceImpl
    // -------------------------------------------------------------------------

    @Test
    void missionAccessService_permitEditorVerifierAndVisibilityBranches() {
        MissionAccessServiceImpl svc = new MissionAccessServiceImpl(missions, users, permissions);
        Mission m = new Mission();
        m.setId(1L);
        m.setCustomer(user(1L, "cust", UserRole.ROLE_PILOT));
        m.setOperator(user(2L, "op", UserRole.ROLE_OPERATOR));
        ProviderProfile pp = new ProviderProfile();
        pp.setUser(user(3L, "prov", UserRole.ROLE_PILOT));
        m.setProvider(pp);
        ServiceOffering offering = new ServiceOffering("SRV", "Survey", "desc", 60);
        offering.setMaxWindMs(12.0);
        m.setService(offering);

        Authentication unauth = new UsernamePasswordAuthenticationToken("x", null);
        Authentication stranger = auth("stranger");
        Authentication commander = auth("cmd");
        Authentication admin = auth("admin");

        // requirePermitEditor
        assertThatThrownBy(() -> svc.requirePermitEditor(m, null))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> svc.requirePermitEditor(m, unauth))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> svc.requirePermitEditor(m, stranger))
                .isInstanceOf(AccessDeniedException.class);
        svc.requirePermitEditor(m, auth("cust"));
        svc.requirePermitEditor(m, auth("op"));
        assertThatThrownBy(() -> svc.requirePermitEditor(m, auth("prov")))
                .isInstanceOf(AccessDeniedException.class);
        m.setStatus(MissionStatus.CONFIRMED);
        svc.requirePermitEditor(m, auth("prov"));
        when(permissions.has(commander, "MISSION_CONFIRM")).thenReturn(true);
        svc.requirePermitEditor(m, commander);
        when(permissions.has(admin, "USER_MANAGE")).thenReturn(true);
        svc.requirePermitEditor(m, admin);

        // requirePermitVerifier
        assertThatThrownBy(() -> svc.requirePermitVerifier(null))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> svc.requirePermitVerifier(unauth))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> svc.requirePermitVerifier(stranger))
                .isInstanceOf(AccessDeniedException.class);
        svc.requirePermitVerifier(commander);
        svc.requirePermitVerifier(admin);

        // accessible / accessibleForUpdate / dispatchers / requireAssignedOperator / hasAuthority /
        // find / user
        when(missions.findById(1L)).thenReturn(Optional.of(m));
        when(missions.findByIdForUpdate(1L)).thenReturn(Optional.of(m));
        assertThat(svc.accessible(1L, auth("cust"))).isSameAs(m);
        assertThat(svc.accessibleForUpdate(1L, auth("op"))).isSameAs(m);
        verify(missions).refresh(m);

        svc.requireAssignedOperator(m, auth("op"));
        assertThatThrownBy(() -> svc.requireAssignedOperator(m, auth("cust")))
                .isInstanceOf(AccessDeniedException.class);

        assertThat(svc.hasAuthority(null, "MISSION_CONFIRM")).isFalse();
        assertThat(svc.hasAuthority(commander, "MISSION_CONFIRM")).isTrue();
        assertThat(svc.hasAuthority(admin, "ANY")).isTrue();

        when(users.findByRole(UserRole.ROLE_ADMIN))
                .thenReturn(List.of(user(10L, "adm", UserRole.ROLE_ADMIN)));
        when(users.findByRole(UserRole.ROLE_COMMANDER)).thenReturn(List.of());
        when(users.findByRole(UserRole.ROLE_OPERATOR)).thenReturn(List.of());
        when(permissions.has(any(Authentication.class), eq("MISSION_CONFIRM"))).thenReturn(true);
        assertThat(svc.dispatchers()).hasSize(1);

        when(missions.findById(999L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> svc.find(999L)).isInstanceOf(SystemException.class);
        when(users.findByUsername("ghost")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> svc.user("ghost")).isInstanceOf(SystemException.class);
    }

    // -------------------------------------------------------------------------
    // MissionInspectionOperations
    // -------------------------------------------------------------------------

    @Test
    void missionInspectionOperations_coversPlanFallbackMediaPinsPreflightAndAnonymization() {
        // 1) Mission with null lat/lng, flightPlan containing center, altitude, and mixed vertices
        List<List<Double>> vertices = new ArrayList<>();
        vertices.add(null);
        vertices.add(List.of(21.0));
        vertices.add(Arrays.asList(21.05, null));
        vertices.add(List.of(21.05, 105.85));
        vertices.add(List.of(21.06, 105.86));
        FlightPlanResponse fp =
                new FlightPlanResponse(
                        "POLYGON",
                        vertices,
                        null,
                        21.05,
                        105.85,
                        21.055,
                        105.855,
                        1000.0,
                        120.0,
                        80,
                        3.0,
                        75,
                        65,
                        List.of("RGB"),
                        null,
                        false);

        Mission m = new Mission();
        m.setId(5L);
        m.setCode("MSN-05");
        m.setTitle("Bridge Survey");
        m.setFlightPlan(FlightPlanOperations.write(fp));
        m.setMissionType(null);
        m.setStatus(null);
        m.setPriority(null);
        m.setPermitStatus(null);

        // Uploaded media: item 0 has full MediaAssetResponse with RTK in name; item 1 has null
        // media & null id
        MediaAssetResponse asset =
                new MediaAssetResponse(
                        77L,
                        "IMG_RTK_01.jpg",
                        "k",
                        "image/jpeg",
                        1024L,
                        MediaType.IMAGE,
                        "MISSION",
                        "5",
                        "op",
                        MediaVisibility.PRIVATE,
                        "LOCAL",
                        true,
                        LocalDateTime.now(),
                        LocalDateTime.now());
        MissionMediaResponse mm0 =
                new MissionMediaResponse(
                        1L, 5L, asset, MediaRole.OUTPUT, "op", LocalDateTime.now());
        MissionMediaResponse mm1 =
                new MissionMediaResponse(null, 5L, null, MediaRole.OUTPUT, "op", null);

        MissionPreflightLog pfPassed = new MissionPreflightLog();
        pfPassed.setClearedForTakeoff(true);
        pfPassed.setAirframeAndPropellersSafe(true);
        pfPassed.setBatteryHealthy(true);
        pfPassed.setGnssRtkLocked(true);
        pfPassed.setWeatherWithinLimits(true);
        pfPassed.setAirspaceAndPermitCleared(true);

        MissionReview rev = new MissionReview();
        rev.setOverallRating(5);
        rev.setComment("Excellent");

        MissionInspectionReportResponse report =
                MissionInspectionOperations.buildReport(m, List.of(mm0, mm1), pfPassed, rev);
        assertThat(report.latitude()).isEqualTo(21.055);
        assertThat(report.longitude()).isEqualTo(105.855);
        assertThat(report.maxAltitudeMeters()).isEqualTo(80.0);
        assertThat(report.missionType()).isEqualTo("AREA_INSPECTION");
        assertThat(report.preflightPassed()).isTrue();
        assertThat(report.deliverablePins()).hasSize(2);
        assertThat(report.deliverablePins().get(0).fileName()).isEqualTo("IMG_GNSS_01.jpg");
        assertThat(report.deliverablePins().get(0).phaseLabel()).isEqualTo("BEFORE");
        assertThat(report.deliverablePins().get(1).phaseLabel()).isEqualTo("AFTER");
        assertThat(report.deliverablePins().get(1).fileUrl())
                .isEqualTo("/images/services/area-inspection.webp");

        // 2) Anonymized report with explicit lat/lng, no media (generates 4 default pins),
        // uav/station/operator set
        Mission m2 = new Mission();
        m2.setCode("MSN-06");
        m2.setTitle("Anon Survey");
        m2.setMissionType(MissionType.AREA_INSPECTION);
        m2.setStatus(MissionStatus.COMPLETED);
        m2.setPriority(MissionPriority.HIGH);
        m2.setPermitStatus(FlightPermitStatus.VERIFIED);
        m2.setLatitude(BigDecimal.valueOf(16.05));
        m2.setLongitude(BigDecimal.valueOf(108.2));
        m2.setStartTime(LocalDateTime.of(2026, 5, 1, 9, 0));
        Uav uav = new Uav("Matrice 350 RTK", "SN-RTK-1", "DJI");
        m2.setUav(uav);
        Station st = new Station();
        st.setName("Station Da Nang");
        m2.setStation(st);
        m2.setOperator(user(2L, "op", UserRole.ROLE_OPERATOR));
        m2.setCustomer(user(3L, "cust", UserRole.ROLE_PILOT));

        pfPassed.setAirspaceAndPermitCleared(false);
        MissionInspectionReportResponse anonReport =
                MissionInspectionOperations.buildReport(m2, null, pfPassed, null, true);
        assertThat(anonReport.preflightPassed()).isFalse();
        assertThat(anonReport.stationName()).isNull();
        assertThat(anonReport.operatorName()).isNull();
        assertThat(anonReport.uavSerialNumber()).isNull();
        assertThat(anonReport.deliverablePins()).hasSize(4);
    }

    // -------------------------------------------------------------------------
    // MissionLogbookOperations
    // -------------------------------------------------------------------------

    @Test
    void missionLogbookOperations_coversLogsReviewsDurationsAndBlankFullName() {
        AppUser target = user(1L, "pilot_a", UserRole.ROLE_OPERATOR);
        target.setFullName("   ");

        LocalDateTime start = LocalDateTime.of(2026, 6, 1, 9, 0);

        // m1: COMPLETED with actual duration within cap + preflight cleared + rating 5
        Mission m1 = new Mission();
        m1.setId(1L);
        m1.setCode("M-1");
        m1.setTitle("T1");
        m1.setStatus(MissionStatus.COMPLETED);
        m1.setStartTime(start);
        m1.setExpectedEndTime(start.plusMinutes(60));
        m1.setCompletedAt(start.plusMinutes(90));
        m1.setUav(new Uav("M30", "SN-1", "DJI"));

        // m2: COMPLETED where actual > max(planned*2, 240) -> falls back to plannedMinutes
        Mission m2 = new Mission();
        m2.setId(2L);
        m2.setCode("M-2");
        m2.setTitle("T2");
        m2.setStatus(MissionStatus.COMPLETED);
        m2.setStartTime(start);
        m2.setExpectedEndTime(start.plusMinutes(60));
        m2.setCompletedAt(start.plusMinutes(500));

        // m3: IN_PROGRESS with null startTime (duration 0.5)
        Mission m3 = new Mission();
        m3.setId(3L);
        m3.setCode("M-3");
        m3.setTitle("T3");
        m3.setStatus(MissionStatus.IN_PROGRESS);

        // m4: DRAFT with null expectedEndTime
        Mission m4 = new Mission();
        m4.setId(4L);
        m4.setCode("M-4");
        m4.setTitle("T4");
        m4.setStatus(MissionStatus.DRAFT);
        m4.setStartTime(start);

        List<Mission> allMissions = new ArrayList<>(List.of(m1, m2, m3, m4));
        for (int i = 5; i <= 17; i++) {
            Mission extra = new Mission();
            extra.setId((long) i);
            extra.setStatus(MissionStatus.DRAFT);
            allMissions.add(extra);
        }

        MissionPreflightLog logOk = new MissionPreflightLog();
        logOk.setMission(m1);
        logOk.setClearedForTakeoff(true);
        MissionPreflightLog logNullMission = new MissionPreflightLog();
        MissionPreflightLog logNoId = new MissionPreflightLog();
        logNoId.setMission(new Mission());
        List<MissionPreflightLog> logs = new ArrayList<>();
        logs.add(null);
        logs.add(logNullMission);
        logs.add(logNoId);
        logs.add(logOk);

        MissionReview revOk = new MissionReview();
        revOk.setMission(m1);
        revOk.setOverallRating(5);
        MissionReview revNullRating = new MissionReview();
        revNullRating.setMission(m2);
        revNullRating.setOverallRating(null);
        MissionReview revNullMission = new MissionReview();
        List<MissionReview> revs = new ArrayList<>();
        revs.add(null);
        revs.add(revNullMission);
        revs.add(revNullRating);
        revs.add(revOk);

        OperatorLogbookResponse res =
                MissionLogbookOperations.build(target, allMissions, logs, revs);
        assertThat(res.operatorFullName()).isEqualTo("pilot_a");
        assertThat(res.completedMissions()).isEqualTo(2);
        assertThat(res.preflightSignedCount()).isEqualTo(1);
        assertThat(res.reviewedMissionsCount()).isEqualTo(1);
        assertThat(res.averageCustomerRating()).isEqualTo(5.0);
        assertThat(res.recentFlights()).hasSize(15);

        // Empty case with null logs/reviews
        target.setFullName("Pilot A");
        OperatorLogbookResponse empty =
                MissionLogbookOperations.build(target, List.of(), null, null);
        assertThat(empty.operatorFullName()).isEqualTo("Pilot A");
        assertThat(empty.preflightComplianceRate()).isEqualTo(100.0);
        assertThat(empty.averageCustomerRating()).isNull();
    }

    // -------------------------------------------------------------------------
    // MissionCloneOperations
    // -------------------------------------------------------------------------

    @Test
    void missionCloneOperations_coversSuffixStrippingDefaultTypeAndActiveService() {
        AppUser customer = user(1L, "cust", UserRole.ROLE_PILOT);
        LocalDateTime now = LocalDateTime.of(2026, 6, 10, 23, 30);
        LocalDate today = now.toLocalDate();

        Mission src = new Mission();
        src.setTitle("Survey Alpha" + MissionCloneOperations.CLONE_SUFFIX);
        src.setLocationName("  ");
        src.setMissionType(null);
        src.setPriority(MissionPriority.NORMAL);
        src.setStartTime(LocalDateTime.of(2026, 6, 9, 0, 30));
        src.setExpectedEndTime(LocalDateTime.of(2026, 6, 9, 0, 40)); // 10 min -> clamped to 30
        ServiceOffering activeSvc = new ServiceOffering("S1", "Svc", "d", 60);
        activeSvc.setActive(true);
        src.setService(activeSvc);

        assertThat(MissionCloneOperations.durationMinutes(src)).isEqualTo(30L);
        LocalDateTime nextStart = MissionCloneOperations.nextStart(src, now, today);
        assertThat(nextStart).isEqualTo(now.plusHours(2));

        Mission cloned =
                MissionCloneOperations.draft(src, customer, nextStart, nextStart.plusMinutes(30));
        assertThat(cloned.getTitle())
                .isEqualTo("Survey Alpha" + MissionCloneOperations.CLONE_SUFFIX);
        assertThat(cloned.getMissionType()).isEqualTo(MissionType.AREA_INSPECTION);
        assertThat(cloned.getLocationName()).isEqualTo("Chưa xác định địa điểm");
        assertThat(cloned.getService()).isSameAs(activeSvc);

        // Inactive service + null title + long title + null startTime
        Mission src2 = new Mission();
        src2.setTitle("X".repeat(200));
        src2.setLocationName("Hanoi");
        src2.setMissionType(MissionType.DATA_COLLECTION);
        src2.setPriority(MissionPriority.HIGH);
        ServiceOffering inactiveSvc = new ServiceOffering("S2", "Off", "d", 60);
        inactiveSvc.setActive(false);
        src2.setService(inactiveSvc);

        assertThat(MissionCloneOperations.durationMinutes(src2)).isEqualTo(60L);
        LocalDateTime ns2 = MissionCloneOperations.nextStart(src2, now, today);
        Mission cloned2 = MissionCloneOperations.draft(src2, customer, ns2, ns2.plusHours(1));
        assertThat(cloned2.getTitle()).hasSize(180);
        assertThat(cloned2.getService()).isNull();
    }

    private static Authentication auth(String username) {
        return UsernamePasswordAuthenticationToken.authenticated(username, null, List.of());
    }

    private static AppUser user(Long id, String username, UserRole role) {
        AppUser u = new AppUser();
        u.setId(id);
        u.setUsername(username);
        u.setFullName(username);
        u.setRole(role);
        return u;
    }
}
