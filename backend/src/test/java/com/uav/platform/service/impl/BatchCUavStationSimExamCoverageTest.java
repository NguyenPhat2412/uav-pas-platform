package com.uav.platform.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.ISimulationRunLogDao;
import com.uav.platform.dao.IStationDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dao.base.HibernateSpecification;
import com.uav.platform.dto.request.AirspaceCheckRequest;
import com.uav.platform.dto.request.SimulationStartRequest;
import com.uav.platform.dto.request.StationRequest;
import com.uav.platform.dto.request.SurveyPlanRequest;
import com.uav.platform.dto.request.TelemetryReportRequest;
import com.uav.platform.dto.response.AirspaceCheckResponse;
import com.uav.platform.dto.response.AirspaceViolationResponse;
import com.uav.platform.dto.response.FlightPlanResponse;
import com.uav.platform.dto.response.SimulationRunLogResponse;
import com.uav.platform.dto.response.SimulationStateResponse;
import com.uav.platform.dto.response.StationResponse;
import com.uav.platform.dto.response.SurveyPlanResponse;
import com.uav.platform.dto.response.UavHealthAnalyticsResponse;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.RepairOrder;
import com.uav.platform.entity.SimulationRunLog;
import com.uav.platform.entity.Station;
import com.uav.platform.entity.Uav;
import com.uav.platform.enums.AirspaceZoneType;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.RepairStatus;
import com.uav.platform.enums.SimCommand;
import com.uav.platform.enums.SimRunStatus;
import com.uav.platform.enums.StationStatus;
import com.uav.platform.enums.UavStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.StationMapper;
import com.uav.platform.service.AirspaceService;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.TelemetryService;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class BatchCUavStationSimExamCoverageTest {

    @Mock private IStationDao stationDao;
    @Mock private StationMapper stationMapper;
    @Mock private AuditLogService audit;
    @Mock private IUavDao uavDao;
    @Mock private IMissionDao missionDao;
    @Mock private TelemetryService telemetry;
    @Mock private AirspaceService airspace;
    @Mock private ISimulationRunLogDao runLogs;

    // -------------------------------------------------------------------------
    // UavOperations
    // -------------------------------------------------------------------------

    @Test
    void uavOperations_updateAndMarkMaintenance() {
        Uav uav = new Uav("OldModel", "SN-01", "OldMfg");
        UavOperations.update(
                uav,
                new com.uav.platform.dto.request.UavRequest(
                        "Matrice 350 RTK", "SN", "DJI", null, null));
        assertThat(uav.getModel()).isEqualTo("Matrice 350 RTK");
        assertThat(uav.getManufacturer()).isEqualTo("DJI");

        UavOperations.markMaintenance(uav);
        assertThat(uav.getStatus()).isEqualTo(UavStatus.MAINTENANCE);
        assertThat(uav.getLastMaintenanceAt()).isNotNull();
    }

    // -------------------------------------------------------------------------
    // UavHealthOperations
    // -------------------------------------------------------------------------

    @Test
    void uavHealthOperations_coversAllAirframesHealthTiersRecommendationsAndDurations() {
        assertThat(UavHealthOperations.classifyAirframe("Wingtra VTOL", null))
                .isEqualTo("VTOL_FIXED_WING");
        assertThat(UavHealthOperations.classifyAirframe("Heavy Hexa SAR", "SN"))
                .isEqualTo("HEXACOPTER_SAR");
        assertThat(UavHealthOperations.classifyAirframe(null, null)).isEqualTo("QUADCOPTER_RTK");

        assertThat(
                        UavHealthOperations.analyzeFleet(List.of(), List.of(), List.of())
                                .averageHealthScore())
                .isEqualTo(100.0);

        LocalDateTime now = LocalDateTime.now();

        // 1) OPTIMAL (VTOL, AVAILABLE, recent lastMaintenanceAt, mixed missions: DRAFT skipped,
        // COMPLETED with times, IN_PROGRESS without end)
        Uav uOptimal = new Uav("Wingtra VTOL", "SN-VTOL-1", "Wingtra");
        uOptimal.setId(1L);
        uOptimal.setStatus(UavStatus.AVAILABLE);
        uOptimal.setLastMaintenanceAt(now.minusDays(5));
        Station st = new Station();
        st.setName("HN-01");
        uOptimal.setStation(st);

        Mission mDraft = new Mission();
        mDraft.setUav(uOptimal);
        mDraft.setStatus(MissionStatus.DRAFT);

        Mission mDone = new Mission();
        mDone.setUav(uOptimal);
        mDone.setStatus(MissionStatus.COMPLETED);
        mDone.setStartTime(now.minusHours(3));
        mDone.setCompletedAt(now.minusHours(2));

        Mission mRunningNoEnd = new Mission();
        mRunningNoEnd.setUav(uOptimal);
        mRunningNoEnd.setStatus(MissionStatus.IN_PROGRESS);
        mRunningNoEnd.setStartTime(null);

        // 2) ATTENTION (HEXACOPTER_SAR, AVAILABLE, 0 open repairs, createdAt 120d ago, 6 x 240min
        // missions -> score ~75)
        Uav uAttention = new Uav("Matrice 600 SAR", "SN-HEXA-2", "DJI");
        uAttention.setId(2L);
        uAttention.setStatus(UavStatus.AVAILABLE);
        uAttention.setLastMaintenanceAt(null);
        uAttention.setCreatedAt(now.minusDays(120));

        List<Mission> missionsList = new ArrayList<>(List.of(mDraft, mDone, mRunningNoEnd));
        for (int i = 0; i < 6; i++) {
            Mission m = new Mission();
            m.setUav(uAttention);
            m.setStatus(MissionStatus.COMPLETED);
            m.setStartTime(now.minusDays(10 + i).minusHours(4));
            m.setExpectedEndTime(now.minusDays(10 + i));
            missionsList.add(m);
        }

        // 3) CRITICAL with open repair (QUADCOPTER_RTK, AVAILABLE)
        Uav uCriticalRepair = new Uav("M350 RTK", "SN-QUAD-3", "DJI");
        uCriticalRepair.setId(3L);
        uCriticalRepair.setStatus(UavStatus.AVAILABLE);
        RepairOrder openRepair = new RepairOrder();
        openRepair.setUav(uCriticalRepair);
        openRepair.setStatus(RepairStatus.OPEN);

        // 4) CRITICAL with 0 open repairs and INACTIVE status (hits lines 194 & 226)
        Uav uCriticalInactive = new Uav("M30T", "SN-QUAD-4", "DJI");
        uCriticalInactive.setId(4L);
        uCriticalInactive.setStatus(UavStatus.INACTIVE);

        // 5) MAINTENANCE status with 0 open repairs (hits line 193 & 222)
        Uav uMaint = new Uav("M30", "SN-QUAD-5", "DJI");
        uMaint.setId(5L);
        uMaint.setStatus(UavStatus.MAINTENANCE);

        UavHealthAnalyticsResponse analytics =
                UavHealthOperations.analyzeFleet(
                        List.of(uMaint, uCriticalInactive, uCriticalRepair, uAttention, uOptimal),
                        missionsList,
                        List.of(openRepair));

        assertThat(analytics.totalFleetCount()).isEqualTo(5);
        assertThat(analytics.optimalCount()).isEqualTo(1);
        assertThat(analytics.attentionCount()).isEqualTo(1);
        assertThat(analytics.criticalCount()).isEqualTo(3);
        assertThat(analytics.profiles().get(1).healthTier()).isEqualTo("ATTENTION");
        assertThat(analytics.profiles().get(1).recommendation()).contains("bảo dưỡng phòng ngừa");
        assertThat(analytics.profiles().get(2).recommendation()).contains("lệnh sửa chữa");
        assertThat(analytics.profiles().get(3).recommendation()).contains("bảo trì định kỳ ngay");
    }

    // -------------------------------------------------------------------------
    // StationServiceImpl
    // -------------------------------------------------------------------------

    @Test
    @SuppressWarnings("unchecked")
    void stationServiceImpl_coversListSpecGetCrudStatusAndDelete() {
        StationServiceImpl svc = new StationServiceImpl(stationDao, audit, stationMapper);
        Pageable pageable = PageRequest.of(0, 10);
        Station s = new Station();
        s.setId(1L);
        s.setCode("ST-HN");
        s.setStatus(StationStatus.ACTIVE);
        StationResponse sr = mock(StationResponse.class);

        // list(pageable) - line 35
        when(stationDao.findAll(pageable)).thenReturn(new PageImpl<>(List.of(s)));
        when(stationMapper.toResponse(s)).thenReturn(sr);
        PageResponse<StationResponse> p1 = svc.list(pageable);
        assertThat(p1.content()).containsExactly(sr);

        // list(search, status, pageable) - lines 48-58
        when(stationDao.findAll(any(HibernateSpecification.class), eq(pageable)))
                .thenReturn(new PageImpl<>(List.of(s)));
        svc.list("  Hanoi ", StationStatus.ACTIVE, pageable);
        svc.list("   ", null, pageable);

        ArgumentCaptor<HibernateSpecification<Station>> specCaptor =
                ArgumentCaptor.forClass(HibernateSpecification.class);
        verify(stationDao, org.mockito.Mockito.times(2))
                .findAll(specCaptor.capture(), eq(pageable));

        Root<Station> root = mock(Root.class);
        CriteriaQuery<?> query = mock(CriteriaQuery.class);
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        Path<String> strPath = mock(Path.class);
        Expression<String> lowerExpr = mock(Expression.class);
        Predicate pred = mock(Predicate.class);
        when(cb.conjunction()).thenReturn(pred);
        when(root.get(any(String.class))).thenReturn((Path) strPath);
        when(cb.lower(any())).thenReturn(lowerExpr);
        when(cb.like(any(Expression.class), any(String.class))).thenReturn(pred);
        when(cb.or(any(Predicate.class), any(Predicate.class), any(Predicate.class)))
                .thenReturn(pred);
        when(cb.equal(any(Expression.class), any(Object.class))).thenReturn(pred);
        when(cb.and(any(Predicate.class), any(Predicate.class))).thenReturn(pred);

        // Execute both specs (with term+status, and without term/status)
        assertThat(specCaptor.getAllValues().get(0).toPredicate(root, query, cb)).isSameAs(pred);
        assertThat(specCaptor.getAllValues().get(1).toPredicate(root, query, cb)).isSameAs(pred);

        // get(id) found & not found - lines 65-68
        when(stationDao.findById(1L)).thenReturn(Optional.of(s));
        assertThat(svc.get(1L)).isSameAs(sr);
        when(stationDao.findById(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> svc.get(99L)).isInstanceOf(SystemException.class);

        // create conflict & success
        StationRequest req =
                new StationRequest(
                        "ST-HN", "Hanoi", "Addr", 21.0, 105.8, StationStatus.ACTIVE, "d");
        when(stationDao.existsByCode("ST-HN")).thenReturn(true);
        assertThatThrownBy(() -> svc.create(req, "admin")).isInstanceOf(SystemException.class);

        when(stationDao.existsByCode("ST-HN")).thenReturn(false);
        when(stationDao.save(any(Station.class)))
                .thenAnswer(
                        inv -> {
                            Station saved = inv.getArgument(0);
                            saved.setId(10L);
                            return saved;
                        });
        when(stationMapper.toResponse(any(Station.class))).thenReturn(sr);
        assertThat(svc.create(req, "admin")).isSameAs(sr);

        // update + updateStatus (changed & unchanged) + delete (referenced & unreferenced)
        assertThat(svc.update(1L, req, "admin")).isSameAs(sr);
        assertThat(svc.updateStatus(1L, StationStatus.ACTIVE, "admin")).isSameAs(sr);
        assertThat(svc.updateStatus(1L, StationStatus.INACTIVE, "admin")).isSameAs(sr);
        verify(audit)
                .record(
                        eq(null),
                        eq("admin"),
                        eq(AuditAction.STATUS_CHANGE),
                        eq("STATION"),
                        eq("1"),
                        any());

        s.setStatus(StationStatus.ACTIVE);
        when(stationDao.hasReferences(1L)).thenReturn(true);
        assertThat(svc.delete(1L, "admin")).isPresent();

        when(stationDao.hasReferences(1L)).thenReturn(false);
        assertThat(svc.delete(1L, "admin")).isEmpty();
        verify(stationDao).delete(s);
    }

    // -------------------------------------------------------------------------
    // SimulationServiceImpl
    // -------------------------------------------------------------------------

    @Test
    void simulationServiceImpl_rehearseStartValidationWaypointsHomeAndLimit() {
        SimulationServiceImpl svc =
                new SimulationServiceImpl(uavDao, missionDao, telemetry, audit, airspace, runLogs);

        // rehearseMission: mission not found (line 119)
        when(missionDao.findById(999L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> svc.rehearseMission(999L, null, null, null, "op"))
                .isInstanceOf(SystemException.class);

        // rehearseMission: no available UAV in fleet -> throws SIM_NO_UAV_AVAILABLE (line 148)
        Mission mNoUav = new Mission();
        mNoUav.setId(1L);
        mNoUav.setCode("MSN-1");
        mNoUav.setLatitude(BigDecimal.valueOf(21.03));
        mNoUav.setLongitude(BigDecimal.valueOf(105.85));
        when(missionDao.findById(1L)).thenReturn(Optional.of(mNoUav));
        when(uavDao.findAll()).thenReturn(List.of());
        assertThatThrownBy(() -> svc.rehearseMission(1L, null, null, null, "op"))
                .isInstanceOf(SystemException.class);

        // rehearseMission: fallback to non-AVAILABLE UAV (lines 143-146) + CIRCLE plan with
        // radiusMeters (lines 574-586, 604)
        Uav uMaint = new Uav("M30", "SN-M", "DJI");
        uMaint.setId(10L);
        uMaint.setStatus(UavStatus.MAINTENANCE);
        Station st = new Station();
        st.setLatitude(21.02);
        st.setLongitude(105.84);
        uMaint.setStation(st); // triggers home() station coords lines 641-643!

        FlightPlanResponse circlePlan =
                new FlightPlanResponse(
                        "CIRCLE",
                        List.of(List.of(21.03, 105.85)),
                        200,
                        null,
                        null,
                        21.03,
                        105.85,
                        125663.0,
                        1256.0,
                        60,
                        3.0,
                        70,
                        65,
                        List.of("RGB"),
                        null,
                        false);
        mNoUav.setFlightPlan(FlightPlanOperations.write(circlePlan));

        when(uavDao.findAll()).thenReturn(List.of(uMaint));
        when(uavDao.findById(10L)).thenReturn(Optional.of(uMaint));
        when(runLogs.save(any(SimulationRunLog.class)))
                .thenAnswer(
                        inv -> {
                            SimulationRunLog e = inv.getArgument(0);
                            e.setId(501L);
                            return e;
                        });

        SimulationStateResponse circleState = svc.rehearseMission(1L, 4.0, 90.0, 2.0, "op");
        assertThat(circleState.waypoints()).hasSize(13);
        assertThat(circleState.home()).containsExactly(21.02, 105.84);
        svc.stop(10L, "op");

        // start() error branches: UAV not found (line 180), mission not found (line 199), invalid
        // waypoint (line 226)
        when(uavDao.findById(888L)).thenReturn(Optional.empty());
        assertThatThrownBy(
                        () ->
                                svc.start(
                                        new SimulationStartRequest(
                                                888L,
                                                null,
                                                List.of(List.of(21.0, 105.0)),
                                                21.0,
                                                105.0,
                                                null,
                                                null,
                                                null,
                                                null,
                                                null,
                                                null,
                                                null),
                                        "op"))
                .isInstanceOf(SystemException.class);

        Uav u1 = new Uav("M350", "SN-1", "DJI");
        u1.setId(1L);
        when(uavDao.findById(1L)).thenReturn(Optional.of(u1));
        when(missionDao.findById(777L)).thenReturn(Optional.empty());
        assertThatThrownBy(
                        () ->
                                svc.start(
                                        new SimulationStartRequest(
                                                1L,
                                                777L,
                                                List.of(List.of(21.0, 105.0)),
                                                21.0,
                                                105.0,
                                                null,
                                                null,
                                                null,
                                                null,
                                                null,
                                                null,
                                                null),
                                        "op"))
                .isInstanceOf(SystemException.class);

        assertThatThrownBy(
                        () ->
                                svc.start(
                                        new SimulationStartRequest(
                                                1L,
                                                null,
                                                List.of(List.of(95.0, 105.0)),
                                                21.0,
                                                105.0,
                                                null,
                                                null,
                                                null,
                                                null,
                                                null,
                                                null,
                                                null),
                                        "op"))
                .isInstanceOf(SystemException.class);

        // resolveTargetCenter via vertices (lines 607-609) & takeoff (lines 617-618) & null ->
        // SIM_HOME_REQUIRED (lines 620, 650)
        Mission mVert = new Mission();
        mVert.setId(2L);
        mVert.setUav(u1);
        FlightPlanResponse fpVert =
                new FlightPlanResponse(
                        "POINT",
                        List.of(List.of(21.04, 105.86)),
                        null,
                        null,
                        null,
                        null,
                        null,
                        null,
                        null,
                        50,
                        3.0,
                        70,
                        65,
                        List.of(),
                        null,
                        false);
        mVert.setFlightPlan(FlightPlanOperations.write(fpVert));
        when(missionDao.findById(2L)).thenReturn(Optional.of(mVert));
        SimulationStateResponse sVert =
                svc.start(
                        new SimulationStartRequest(
                                1L, 2L, null, null, null, null, null, 0.0, 0, 0, 100, null),
                        "op");
        assertThat(sVert.waypoints()).hasSize(5);
        svc.stop(1L, "op");

        // takeoff fallback in resolveTargetCenter (lines 617-618) + CIRCLE with null radius
        FlightPlanResponse fpTakeoff =
                new FlightPlanResponse(
                        "CIRCLE", List.of(), null, 21.07, 105.87, null, null, null, null, 50, 3.0,
                        70, 65, List.of(), null, false);
        mVert.setFlightPlan(FlightPlanOperations.write(fpTakeoff));
        SimulationStateResponse sTakeoff =
                svc.start(
                        new SimulationStartRequest(
                                1L, 2L, null, null, null, null, null, 0.0, 0, 0, 100, null),
                        "op");
        assertThat(sTakeoff.waypoints()).hasSize(13);
        svc.stop(1L, "op");

        // No home / no waypoints / empty mission -> SIM_HOME_REQUIRED (lines 620, 650)
        Mission mEmpty = new Mission();
        mEmpty.setId(3L);
        mEmpty.setUav(u1);
        when(missionDao.findById(3L)).thenReturn(Optional.of(mEmpty));
        assertThatThrownBy(
                        () ->
                                svc.start(
                                        new SimulationStartRequest(
                                                1L, 3L, null, null, null, null, null, null, null,
                                                null, null, null),
                                        "op"))
                .isInstanceOf(SystemException.class);

        // stop non-existent -> SIM_NOT_FOUND (line 362)
        assertThatThrownBy(() -> svc.stop(999L, "op")).isInstanceOf(SystemException.class);

        // MAX_SESSIONS limit reached (line 190)
        SimulationServiceImpl limitSvc =
                new SimulationServiceImpl(uavDao, missionDao, telemetry, audit);
        for (long i = 1; i <= SimulationServiceImpl.MAX_SESSIONS; i++) {
            Uav ui = new Uav("M30", "SN-" + i, "DJI");
            ui.setId(i);
            when(uavDao.findById(i)).thenReturn(Optional.of(ui));
            limitSvc.start(
                    new SimulationStartRequest(
                            i,
                            null,
                            List.of(List.of(21.0, 105.0)),
                            21.0,
                            105.0,
                            null,
                            null,
                            0.0,
                            0,
                            0,
                            100,
                            null),
                    "op");
        }
        Uav u51 = new Uav("M30", "SN-51", "DJI");
        u51.setId(51L);
        when(uavDao.findById(51L)).thenReturn(Optional.of(u51));
        assertThatThrownBy(
                        () ->
                                limitSvc.start(
                                        new SimulationStartRequest(
                                                51L,
                                                null,
                                                List.of(List.of(21.0, 105.0)),
                                                21.0,
                                                105.0,
                                                null,
                                                null,
                                                0.0,
                                                0,
                                                0,
                                                100,
                                                null),
                                        "op"))
                .isInstanceOf(SystemException.class);
    }

    @Test
    void simulationServiceImpl_runsSurveyPlanTickAirspaceAndFinalizeRunLog() {
        // 4-arg constructor: runLogs == null -> runs() returns empty (line 390)
        SimulationServiceImpl bareSvc =
                new SimulationServiceImpl(uavDao, missionDao, telemetry, audit);
        assertThat(bareSvc.runs(1L, null)).isEmpty();

        // 6-arg constructor: runs(uavId, missionId) for all 3 branches + toRunLogResponse (lines
        // 392-399, 712-740)
        SimulationServiceImpl svc =
                new SimulationServiceImpl(uavDao, missionDao, telemetry, audit, airspace, runLogs);
        SimulationRunLog row = new SimulationRunLog();
        row.setId(7L);
        row.setUavId(1L);
        row.setUavCode("SN-1 · M350");
        row.setMissionId(2L);
        row.setMissionCode("MSN-2");
        row.setStartedBy("op");
        row.setStatus(SimRunStatus.COMPLETED);
        row.setAltitudeM(50.0);
        row.setCruiseSpeedMs(8.0);
        row.setWindSpeedMs(2.0);
        row.setWindDirectionDeg(90.0);
        row.setTimeScale(1.0);
        row.setPacketLossPct(0.0);
        row.setLatencyMs(100);
        row.setStartBatteryPct(100.0);
        row.setEndBatteryPct(88.0);
        row.setWaypointCount(4);
        row.setWaypointsReached(4);
        row.setDistanceFlownM(500.0);
        row.setElapsedSeconds(60.0);
        row.setSamplesSent(60);
        row.setSamplesDelivered(60);
        row.setSamplesLost(0);
        row.setAirspaceBreaches(0);
        row.setGpsDegraded(false);
        row.setOutcomeSummary("Done");
        row.setStartedAt(LocalDateTime.now().minusMinutes(1));
        row.setEndedAt(LocalDateTime.now());

        when(runLogs.findTop25ByMissionIdOrderByStartedAtDesc(2L)).thenReturn(List.of(row));
        when(runLogs.findTop25ByUavIdOrderByStartedAtDesc(1L)).thenReturn(List.of(row));
        when(runLogs.findTop25ByOrderByStartedAtDesc()).thenReturn(List.of(row));

        List<SimulationRunLogResponse> byMission = svc.runs(null, 2L);
        assertThat(byMission).hasSize(1);
        assertThat(byMission.get(0).missionCode()).isEqualTo("MSN-2");
        assertThat(svc.runs(1L, null)).hasSize(1);
        assertThat(svc.runs(null, null)).hasSize(1);

        // surveyPlan: default sideOverlap (line 410) + invalid vertices exception (lines 414-415)
        SurveyPlanResponse sp =
                svc.surveyPlan(
                        new SurveyPlanRequest(
                                List.of(
                                        List.of(21.00, 105.80),
                                        List.of(21.00, 105.81),
                                        List.of(21.01, 105.81),
                                        List.of(21.01, 105.80)),
                                null,
                                null,
                                null));
        assertThat(sp.waypoints()).isNotEmpty();

        assertThatThrownBy(
                        () ->
                                svc.surveyPlan(
                                        new SurveyPlanRequest(
                                                List.of(List.of(21.0, 105.0)), 50.0, 65, 8.0)))
                .isInstanceOf(SystemException.class);

        // tick() covering:
        // (a) airspace clear (line 490)
        // (b) airspace violation with ceilingExceeded (line 496)
        // (c) airspace throwing RuntimeException (lines 507-511)
        // (d) command invalid state (line 340) + LAND -> tick() finishes naturally & finalizeRunLog
        // catches RuntimeException (lines 466, 548-549)
        Uav uav = new Uav("M350", "SN-1", "DJI");
        uav.setId(1L);
        when(uavDao.findById(1L)).thenReturn(Optional.of(uav));
        when(runLogs.save(any(SimulationRunLog.class)))
                .thenAnswer(
                        inv -> {
                            SimulationRunLog e = inv.getArgument(0);
                            if (e.getId() == null) e.setId(901L);
                            return e;
                        });

        svc.start(
                new SimulationStartRequest(
                        1L,
                        null,
                        List.of(List.of(21.01, 105.81)),
                        21.00,
                        105.80,
                        50.0,
                        10.0,
                        0.0,
                        0,
                        0,
                        100,
                        null),
                "op");

        // Invalid command PAUSE while TAKEOFF -> conflict
        assertThatThrownBy(() -> svc.command(1L, SimCommand.PAUSE, "op"))
                .isInstanceOf(SystemException.class);

        // Tick 1: airspace clear
        when(airspace.check(any(AirspaceCheckRequest.class)))
                .thenReturn(new AirspaceCheckResponse(true, false, false, "CLEAR", List.of()));
        svc.tick();

        // Tick 2: airspace throws RuntimeException -> caught (lines 507-511)
        when(airspace.check(any(AirspaceCheckRequest.class)))
                .thenThrow(new RuntimeException("airspace unavailable"));
        svc.tick();

        // Tick 3: airspace violation with requiresPermit=true and maxAltitudeAglM=1 (exceeded!)
        AirspaceViolationResponse viol =
                new AirspaceViolationResponse(
                        null,
                        "Z-1",
                        "Zone 1",
                        AirspaceZoneType.RESTRICTED,
                        "CAAV",
                        1,
                        0.0,
                        false,
                        true,
                        "Ceiling exceeded");
        when(airspace.check(any(AirspaceCheckRequest.class)))
                .thenReturn(
                        new AirspaceCheckResponse(
                                false, false, true, "PERMIT_REQUIRED", List.of(viol)));
        svc.tick();

        // Now command LAND and tick until finished -> calls finalizeRunLog(flight, false, now)
        // (line 466)
        // Make runLogs.findById throw RuntimeException to also cover lines 548-549!
        when(runLogs.findById(901L)).thenThrow(new RuntimeException("db error"));
        svc.command(1L, SimCommand.LAND, "op");
        for (int i = 0; i < 20; i++) {
            svc.tick();
        }
        assertThat(svc.state(1L).finished()).isTrue();
        assertThat(svc.list()).hasSize(1);

        // Also test telemetry.ingest throwing RuntimeException -> aborts flight & finalizes
        Uav uav2 = new Uav("M30", "SN-2", "DJI");
        uav2.setId(2L);
        when(uavDao.findById(2L)).thenReturn(Optional.of(uav2));
        when(runLogs.save(any(SimulationRunLog.class)))
                .thenAnswer(
                        inv -> {
                            SimulationRunLog e = inv.getArgument(0);
                            if (e.getId() == null) e.setId(902L);
                            return e;
                        });
        when(runLogs.findById(902L)).thenReturn(Optional.of(row));
        when(airspace.check(any(AirspaceCheckRequest.class))).thenReturn(null);
        doThrow(new RuntimeException("ingest fail"))
                .when(telemetry)
                .ingest(eq(2L), any(TelemetryReportRequest.class), eq("simulator"));

        svc.start(
                new SimulationStartRequest(
                        2L,
                        null,
                        List.of(List.of(21.01, 105.81)),
                        21.00,
                        105.80,
                        50.0,
                        10.0,
                        0.0,
                        0,
                        0,
                        100,
                        null),
                "op");
        svc.tick();
        assertThatThrownBy(() -> svc.state(2L)).isInstanceOf(SystemException.class);
    }
}
