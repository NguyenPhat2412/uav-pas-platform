package com.uav.platform.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.uav.platform.dao.IEquipmentDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEquipmentReservationDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IMissionPreflightLogDao;
import com.uav.platform.dao.IMissionReviewDao;
import com.uav.platform.dao.IRepairOrderDao;
import com.uav.platform.dao.IStationDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dao.IUavTelemetryDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.AirspaceCheckRequest;
import com.uav.platform.dto.request.MissionPreflightUpsertRequest;
import com.uav.platform.dto.request.MissionReviewUpsertRequest;
import com.uav.platform.dto.request.ResourceAssignmentRequest;
import com.uav.platform.dto.response.AirspaceCheckResponse;
import com.uav.platform.dto.response.MissionDispatchCandidatesResponse;
import com.uav.platform.dto.response.MissionInspectionReportResponse;
import com.uav.platform.dto.response.MissionPreflightResponse;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.dto.response.MissionReviewResponse;
import com.uav.platform.dto.response.OperatorLogbookResponse;
import com.uav.platform.dto.response.SlaIntelligenceResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Equipment;
import com.uav.platform.entity.MarketplaceListing;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionEvent;
import com.uav.platform.entity.MissionPreflightLog;
import com.uav.platform.entity.MissionReview;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.Station;
import com.uav.platform.entity.Uav;
import com.uav.platform.entity.UavTelemetry;
import com.uav.platform.enums.EquipmentType;
import com.uav.platform.enums.MissionEventType;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.MissionType;
import com.uav.platform.enums.UavStatus;
import com.uav.platform.enums.UserRole;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.AirspaceService;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.MissionBillingService;
import com.uav.platform.service.MissionDispatchService;
import com.uav.platform.service.MissionInvoiceService;
import com.uav.platform.service.MissionLifecycleService;
import com.uav.platform.service.MissionResourceService;
import com.uav.platform.service.NotificationService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.QuotaService;
import com.uav.platform.transport.RealtimeEventBroadcaster;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;

class SonarBranch1MissionSlaTest {

    private static AppUser user(Long id, String username, String fullName, UserRole role) {
        AppUser u = new AppUser();
        u.setId(id);
        u.setUsername(username);
        u.setFullName(fullName);
        u.setRole(role);
        return u;
    }

    // ==================== MissionBillingServiceImpl ====================

    @Test
    void missionBillingService_coversAllBranches() {
        QuotaService quota = mock(QuotaService.class);
        MissionInvoiceService invoiceSvc = mock(MissionInvoiceService.class);
        MissionBillingServiceImpl svc = new MissionBillingServiceImpl(quota, invoiceSvc);

        LocalDateTime start = LocalDateTime.of(2026, 6, 1, 8, 0);
        LocalDateTime end = start.plusHours(2);

        // customer null -> early return
        Mission mNoCust = new Mission();
        svc.recordCompletion(mNoCust);
        verify(quota, never()).recordMissionUsage(anyLong(), any(Double.class));
        verify(invoiceSvc, never()).enqueue(any(), any(Double.class));

        // customer.id null -> early return
        Mission mNoCustId = new Mission();
        mNoCustId.setCustomer(new AppUser());
        svc.recordCompletion(mNoCustId);
        verify(invoiceSvc, never()).enqueue(any(), any(Double.class));

        AppUser cust = user(7L, "cust", "Customer", UserRole.ROLE_PILOT);

        // listing == null & provider == null -> records quota + enqueues invoice
        Mission mPlatform = new Mission();
        mPlatform.setCustomer(cust);
        mPlatform.setStartTime(start);
        mPlatform.setExpectedEndTime(end);
        svc.recordCompletion(mPlatform);
        verify(quota).recordMissionUsage(7L, 2.0);
        verify(invoiceSvc).enqueue(mPlatform, 2.0);

        // listing != null -> skips quota
        Mission mListing = new Mission();
        mListing.setCustomer(cust);
        mListing.setListing(new MarketplaceListing());
        mListing.setStartTime(start);
        mListing.setExpectedEndTime(end);
        svc.recordCompletion(mListing);
        verify(invoiceSvc).enqueue(mListing, 2.0);

        // provider != null -> skips quota
        Mission mProvider = new Mission();
        mProvider.setCustomer(cust);
        mProvider.setProvider(new ProviderProfile());
        mProvider.setStartTime(start);
        mProvider.setExpectedEndTime(end);
        svc.recordCompletion(mProvider);
        verify(invoiceSvc).enqueue(mProvider, 2.0);

        // null dependencies -> no NPE
        MissionBillingServiceImpl nullDeps = new MissionBillingServiceImpl(null, null);
        nullDeps.recordCompletion(mPlatform);
    }

    // ==================== SlaIntelligenceServiceImpl ====================

    @Test
    void slaIntelligenceService_coversAuthEmptyAndFullIntelligenceBranches() {
        IMissionDao missionDao = mock(IMissionDao.class);
        IMissionEventDao eventDao = mock(IMissionEventDao.class);
        IMissionReviewDao reviewDao = mock(IMissionReviewDao.class);
        IMissionPreflightLogDao preflightDao = mock(IMissionPreflightLogDao.class);
        IUavDao uavDao = mock(IUavDao.class);
        IUavTelemetryDao telemetryDao = mock(IUavTelemetryDao.class);
        IRepairOrderDao repairDao = mock(IRepairOrderDao.class);
        IUserDao userDao = mock(IUserDao.class);
        PermissionService perm = mock(PermissionService.class);

        SlaIntelligenceServiceImpl svc =
                new SlaIntelligenceServiceImpl(
                        missionDao,
                        eventDao,
                        reviewDao,
                        preflightDao,
                        uavDao,
                        telemetryDao,
                        repairDao,
                        userDao,
                        perm);

        // Auth guards
        assertThatThrownBy(() -> svc.getIntelligence(null)).isInstanceOf(SystemException.class);
        Authentication unauth = mock(Authentication.class);
        when(unauth.isAuthenticated()).thenReturn(false);
        assertThatThrownBy(() -> svc.getIntelligence(unauth)).isInstanceOf(SystemException.class);
        AnonymousAuthenticationToken anon =
                new AnonymousAuthenticationToken(
                        "k", "anon", AuthorityUtils.createAuthorityList("ROLE_ANONYMOUS"));
        assertThatThrownBy(() -> svc.getIntelligence(anon)).isInstanceOf(SystemException.class);

        Authentication auth = new TestingAuthenticationToken("admin", "pw", "ROLE_ADMIN");
        when(perm.has(auth, "MISSION_VIEW_ALL")).thenReturn(false);
        when(perm.has(auth, "USER_MANAGE")).thenReturn(false);
        assertThatThrownBy(() -> svc.getIntelligence(auth))
                .isInstanceOf(AccessDeniedException.class);

        SlaIntelligenceServiceImpl noPermSvc =
                new SlaIntelligenceServiceImpl(
                        missionDao,
                        eventDao,
                        reviewDao,
                        preflightDao,
                        uavDao,
                        telemetryDao,
                        repairDao,
                        userDao,
                        null);
        assertThatThrownBy(() -> noPermSvc.getIntelligence(auth))
                .isInstanceOf(AccessDeniedException.class);

        // Empty dataset via USER_MANAGE permission
        when(perm.has(auth, "MISSION_VIEW_ALL")).thenReturn(false);
        when(perm.has(auth, "USER_MANAGE")).thenReturn(true);
        when(missionDao.findAllNonDraftWithAssociations()).thenReturn(List.of());
        when(eventDao.findConfirmationTimelineEvents()).thenReturn(List.of());
        when(reviewDao.findAllWithMissionAndCustomer()).thenReturn(List.of());
        when(preflightDao.findAllWithMission()).thenReturn(List.of());
        when(uavDao.findAllWithStation()).thenReturn(List.of());
        when(userDao.findByRole(UserRole.ROLE_OPERATOR)).thenReturn(List.of());
        when(telemetryDao.latestPerUav()).thenReturn(null);
        when(repairDao.findUavIdsWithStatusIn(any())).thenReturn(Set.of());
        when(reviewDao.findTop20ByOrderByUpdatedAtDescIdDesc()).thenReturn(List.of());

        SlaIntelligenceResponse emptyResp = svc.getIntelligence(auth);
        assertThat(emptyResp.onTimeCompletionRate()).isEqualTo(100.0);
        assertThat(emptyResp.preflightComplianceRate()).isEqualTo(100.0);
        assertThat(emptyResp.avgCustomerRating()).isNull();

        // Rich dataset covering every branch
        when(perm.has(auth, "MISSION_VIEW_ALL")).thenReturn(true);
        LocalDateTime now = LocalDateTime.now();

        AppUser op1 = user(1L, "op1", "Operator One", UserRole.ROLE_OPERATOR);
        AppUser op2 = user(2L, "op2", "   ", UserRole.ROLE_OPERATOR);
        AppUser op3 = user(3L, "op3", null, UserRole.ROLE_OPERATOR);
        AppUser nonOp = user(4L, "cust", "Customer", UserRole.ROLE_PILOT);

        Station station = new Station();
        station.setId(1L);
        station.setName("Alpha");

        // 7 UAVs covering all maintenance risk levels & branches
        Uav uavNullMaint = new Uav("M300", "SN-1", "DJI");
        uavNullMaint.setId(101L);
        uavNullMaint.setStatus(UavStatus.AVAILABLE);
        uavNullMaint.setStation(station);
        uavNullMaint.setLastMaintenanceAt(null); // daysSince == null, DUE_SOON with open order

        Uav uavOverdueOpen = new Uav("M300", "SN-2", "DJI");
        uavOverdueOpen.setId(102L);
        uavOverdueOpen.setStatus(UavStatus.AVAILABLE);
        uavOverdueOpen.setStation(station);
        uavOverdueOpen.setLastMaintenanceAt(now.minusDays(100)); // >90, open order

        Uav uavOverdueNoOpen = new Uav("M300", "SN-3", "DJI");
        uavOverdueNoOpen.setId(103L);
        uavOverdueNoOpen.setStatus(UavStatus.AVAILABLE);
        uavOverdueNoOpen.setStation(null);
        uavOverdueNoOpen.setLastMaintenanceAt(
                now.minusDays(100)); // >90, no open order, battery <35

        Uav uavDueSoonDays = new Uav("M300", "SN-4", "DJI");
        uavDueSoonDays.setId(104L);
        uavDueSoonDays.setStatus(UavStatus.AVAILABLE);
        uavDueSoonDays.setLastMaintenanceAt(now.minusDays(60)); // >45, no open order

        Uav uavOverdueHours = new Uav("M300", "SN-5", "DJI");
        uavOverdueHours.setId(105L);
        uavOverdueHours.setStatus(UavStatus.AVAILABLE);
        uavOverdueHours.setLastMaintenanceAt(now.minusDays(5)); // hours >= 25

        Uav uavDueSoonHours = new Uav("M300", "SN-6", "DJI");
        uavDueSoonHours.setId(106L);
        uavDueSoonHours.setStatus(UavStatus.AVAILABLE);
        uavDueSoonHours.setLastMaintenanceAt(now.minusDays(5)); // hours >= 12

        Uav uavNormal = new Uav("M300", "SN-7", "DJI");
        uavNormal.setId(107L);
        uavNormal.setStatus(UavStatus.AVAILABLE);
        uavNormal.setLastMaintenanceAt(now.minusDays(5)); // NORMAL, battery >= 35

        // Missions
        Mission mDraft = new Mission();
        mDraft.setId(10L);
        mDraft.setStatus(MissionStatus.DRAFT);

        // m1: COMPLETED, op1, uavDueSoonDays, on-time (actual within 2x planned), preflight
        // cleared, reviewed(5)
        Mission m1 = new Mission();
        m1.setId(11L);
        m1.setCode("M-11");
        m1.setTitle("Survey 11");
        m1.setStatus(MissionStatus.COMPLETED);
        m1.setOperator(op1);
        m1.setUav(uavDueSoonDays);
        m1.setStartTime(now.minusDays(10));
        m1.setExpectedEndTime(now.minusDays(10).plusHours(2));
        m1.setCompletedAt(now.minusDays(10).plusHours(2));

        // m2: COMPLETED, op1, uavDueSoonDays, late (>15m after expected), actual > max(2x, 240m),
        // preflight NOT cleared, review with null rating
        Mission m2 = new Mission();
        m2.setId(12L);
        m2.setCode("M-12");
        m2.setStatus(MissionStatus.COMPLETED);
        m2.setOperator(op1);
        m2.setUav(uavDueSoonDays);
        m2.setStartTime(now.minusDays(9));
        m2.setExpectedEndTime(now.minusDays(9).plusHours(1));
        m2.setCompletedAt(now.minusDays(9).plusHours(10));

        // m3: COMPLETED, op2, uavOverdueHours, completedAt == null, expectedEndTime == null, long
        // planned 30h -> hoursSince >= 25
        Mission m3 = new Mission();
        m3.setId(13L);
        m3.setCode("M-13");
        m3.setStatus(MissionStatus.COMPLETED);
        m3.setOperator(op2);
        m3.setUav(uavOverdueHours);
        m3.setStartTime(now.minusDays(2));
        m3.setExpectedEndTime(now.minusDays(2).plusHours(30));
        m3.setCompletedAt(null);

        // m4: COMPLETED, op2, uavDueSoonHours, expectedEndTime == null, completedAt != null (before
        // startTime -> ignored), 14h via m4b
        Mission m4 = new Mission();
        m4.setId(14L);
        m4.setCode("M-14");
        m4.setStatus(MissionStatus.COMPLETED);
        m4.setOperator(op2);
        m4.setUav(uavDueSoonHours);
        m4.setStartTime(now.minusDays(2));
        m4.setExpectedEndTime(null);
        m4.setCompletedAt(now.minusDays(3)); // before startTime

        Mission m4b = new Mission();
        m4b.setId(15L);
        m4b.setCode("M-15");
        m4b.setStatus(MissionStatus.IN_PROGRESS);
        m4b.setOperator(op1);
        m4b.setUav(uavDueSoonHours);
        m4b.setStartTime(now.minusDays(1));
        m4b.setExpectedEndTime(now.minusDays(1).plusHours(15));

        // m5: IN_PROGRESS with op2, uavNullMaint, startTime == null
        Mission m5 = new Mission();
        m5.setId(16L);
        m5.setCode("M-16");
        m5.setStatus(MissionStatus.IN_PROGRESS);
        m5.setOperator(op2);
        m5.setUav(uavNullMaint);
        m5.setStartTime(null);

        // m6: CONFIRMED (not completed/in-progress), null operator, uavDueSoonDays
        Mission m6 = new Mission();
        m6.setId(17L);
        m6.setStatus(MissionStatus.CONFIRMED);
        m6.setOperator(null);
        m6.setUav(uavDueSoonDays);

        // m7: COMPLETED before uavDueSoonDays lastMaintenanceAt (should not count in hoursSince),
        // expectedEndTime before startTime
        Mission m7 = new Mission();
        m7.setId(18L);
        m7.setStatus(MissionStatus.COMPLETED);
        m7.setOperator(null);
        m7.setUav(uavDueSoonDays);
        m7.setStartTime(now.minusDays(90));
        m7.setExpectedEndTime(now.minusDays(91));
        m7.setCompletedAt(now.minusDays(80));

        // m8: COMPLETED with null uav & refTime == null on uavNormal
        Mission m8 = new Mission();
        m8.setId(19L);
        m8.setStatus(MissionStatus.COMPLETED);
        m8.setUav(uavNormal);
        m8.setStartTime(null);
        m8.setCompletedAt(null);

        // Events: null mission, null createdAt, duplicate SUBMITTED (asc & desc order),
        // PENDING_CONFIRMATION, duplicate CONFIRMED (asc & desc), confirmed without submitted,
        // confirmed before submitted
        MissionEvent evNullMission =
                new MissionEvent(null, MissionEventType.SUBMITTED, op1, null, null, "", null);
        evNullMission.setCreatedAt(now);
        MissionEvent evNullTime =
                new MissionEvent(m1, MissionEventType.SUBMITTED, op1, null, null, "", null);
        evNullTime.setCreatedAt(null);

        MissionEvent evSub1 =
                new MissionEvent(m1, MissionEventType.SUBMITTED, op1, null, null, "", null);
        evSub1.setCreatedAt(now.minusMinutes(50));
        MissionEvent evSub2 =
                new MissionEvent(
                        m1,
                        MissionEventType.STATUS_CHANGED,
                        op1,
                        null,
                        MissionStatus.PENDING_CONFIRMATION,
                        "",
                        null);
        evSub2.setCreatedAt(now.minusMinutes(60)); // earlier -> triggers merge b
        MissionEvent evSub3 =
                new MissionEvent(m1, MissionEventType.SUBMITTED, op1, null, null, "", null);
        evSub3.setCreatedAt(now.minusMinutes(40)); // later -> triggers merge a

        MissionEvent evConf1 =
                new MissionEvent(
                        m1,
                        MissionEventType.STATUS_CHANGED,
                        op1,
                        null,
                        MissionStatus.CONFIRMED,
                        "",
                        null);
        evConf1.setCreatedAt(now.minusMinutes(20));
        MissionEvent evConf2 =
                new MissionEvent(
                        m1,
                        MissionEventType.STATUS_CHANGED,
                        op1,
                        null,
                        MissionStatus.CONFIRMED,
                        "",
                        null);
        evConf2.setCreatedAt(now.minusMinutes(30)); // earlier -> merge b
        MissionEvent evConf3 =
                new MissionEvent(
                        m1,
                        MissionEventType.STATUS_CHANGED,
                        op1,
                        null,
                        MissionStatus.CONFIRMED,
                        "",
                        null);
        evConf3.setCreatedAt(now.minusMinutes(10)); // later -> merge a

        MissionEvent evConfNoSub =
                new MissionEvent(
                        m2,
                        MissionEventType.STATUS_CHANGED,
                        op1,
                        null,
                        MissionStatus.CONFIRMED,
                        "",
                        null);
        evConfNoSub.setCreatedAt(now);

        MissionEvent evSubLate =
                new MissionEvent(m3, MissionEventType.SUBMITTED, op1, null, null, "", null);
        evSubLate.setCreatedAt(now);
        MissionEvent evConfEarly =
                new MissionEvent(
                        m3,
                        MissionEventType.STATUS_CHANGED,
                        op1,
                        null,
                        MissionStatus.CONFIRMED,
                        "",
                        null);
        evConfEarly.setCreatedAt(now.minusMinutes(5));

        // Preflights
        MissionPreflightLog pfNull = new MissionPreflightLog();
        pfNull.setMission(null);
        MissionPreflightLog pfOk = new MissionPreflightLog();
        pfOk.setMission(m1);
        pfOk.setClearedForTakeoff(true);
        MissionPreflightLog pfFail = new MissionPreflightLog();
        pfFail.setMission(m2);
        pfFail.setClearedForTakeoff(false);

        // Reviews
        MissionReview revNullMission = new MissionReview();
        revNullMission.setId(500L);
        revNullMission.setMission(null);
        revNullMission.setCustomer(null);
        revNullMission.setOverallRating(null);
        revNullMission.setDataQualityRating(null);
        revNullMission.setTimelinessRating(null);
        revNullMission.setDeliverablesAccepted(false);

        MissionReview revM1 = new MissionReview();
        revM1.setId(501L);
        revM1.setMission(m1);
        revM1.setCustomer(nonOp);
        revM1.setOverallRating(5);
        revM1.setDataQualityRating(4);
        revM1.setTimelinessRating(5);
        revM1.setDeliverablesAccepted(true);

        MissionReview revM2 = new MissionReview();
        revM2.setId(502L);
        revM2.setMission(m2);
        revM2.setCustomer(nonOp);
        revM2.setOverallRating(null);
        revM2.setDeliverablesAccepted(true);

        MissionReview revM7NoOp = new MissionReview();
        revM7NoOp.setId(503L);
        revM7NoOp.setMission(m7);
        revM7NoOp.setCustomer(nonOp);
        revM7NoOp.setOverallRating(4);

        // Telemetry list with null item, null uavId, low battery (<35), normal battery (>=35)
        UavTelemetry telNullId = new UavTelemetry();
        telNullId.setUavId(null);
        UavTelemetry telLow = new UavTelemetry();
        telLow.setUavId(103L);
        telLow.setBatteryPct(20);
        UavTelemetry telOk = new UavTelemetry();
        telOk.setUavId(107L);
        telOk.setBatteryPct(80);
        List<UavTelemetry> telemetryList = new ArrayList<>();
        telemetryList.add(null);
        telemetryList.add(telNullId);
        telemetryList.add(telLow);
        telemetryList.add(telOk);

        when(missionDao.findAllNonDraftWithAssociations())
                .thenReturn(List.of(mDraft, m1, m2, m3, m4, m4b, m5, m6, m7, m8));
        when(eventDao.findConfirmationTimelineEvents())
                .thenReturn(
                        List.of(
                                evNullMission,
                                evNullTime,
                                evSub1,
                                evSub2,
                                evSub3,
                                evConf1,
                                evConf2,
                                evConf3,
                                evConfNoSub,
                                evSubLate,
                                evConfEarly));
        when(preflightDao.findAllWithMission()).thenReturn(List.of(pfNull, pfOk, pfFail));
        when(reviewDao.findAllWithMissionAndCustomer())
                .thenReturn(List.of(revNullMission, revM1, revM2));
        when(reviewDao.findTop20ByOrderByUpdatedAtDescIdDesc())
                .thenReturn(List.of(revNullMission, revM1, revM7NoOp));
        when(uavDao.findAllWithStation())
                .thenReturn(
                        List.of(
                                uavNullMaint,
                                uavOverdueOpen,
                                uavOverdueNoOpen,
                                uavDueSoonDays,
                                uavOverdueHours,
                                uavDueSoonHours,
                                uavNormal));
        when(userDao.findByRole(UserRole.ROLE_OPERATOR)).thenReturn(List.of(op1, op2, op3, nonOp));
        when(telemetryDao.latestPerUav()).thenReturn(telemetryList);
        when(repairDao.findUavIdsWithStatusIn(any())).thenReturn(Set.of(101L, 102L));

        SlaIntelligenceResponse resp = svc.getIntelligence(auth);
        assertThat(resp.totalEvaluatedMissions()).isEqualTo(9);
        assertThat(resp.completedMissions()).isEqualTo(6);
        assertThat(resp.avgConfirmationMinutes()).isEqualTo(30.0);
        assertThat(resp.operatorLeaderboard()).hasSize(3);
        assertThat(resp.fleetMaintenanceRisks()).hasSize(7);
        assertThat(resp.overdueUavCount()).isEqualTo(3);
        assertThat(resp.dueSoonUavCount()).isEqualTo(3);
        assertThat(resp.recentReviews()).hasSize(3);
    }

    // ==================== MissionExtendedWorkflowServiceImpl ====================

    @Test
    @SuppressWarnings("unchecked")
    void missionExtendedWorkflow_coversCloneReviewPreflightLogbookDispatchAndInspection() {
        IMissionDao missions = mock(IMissionDao.class);
        IMissionEventDao events = mock(IMissionEventDao.class);
        IMissionReviewDao reviews = mock(IMissionReviewDao.class);
        IMissionPreflightLogDao preflightLogs = mock(IMissionPreflightLogDao.class);
        IMissionEquipmentReservationDao reservations = mock(IMissionEquipmentReservationDao.class);
        IStationDao stations = mock(IStationDao.class);
        IUavDao uavs = mock(IUavDao.class);
        IUavTelemetryDao telemetry = mock(IUavTelemetryDao.class);
        IEquipmentDao equipmentDao = mock(IEquipmentDao.class);
        IUserDao users = mock(IUserDao.class);
        MissionAccessService access = mock(MissionAccessService.class);
        MissionLifecycleService lifecycle = mock(MissionLifecycleService.class);
        MissionDispatchService dispatch = mock(MissionDispatchService.class);
        MissionResourceService resources = mock(MissionResourceService.class);
        MissionBillingService billing = mock(MissionBillingService.class);
        QuotaService quotaService = mock(QuotaService.class);
        AuditLogService audit = mock(AuditLogService.class);
        MissionMapper missionMapper = mock(MissionMapper.class);
        PermissionService permissionService = mock(PermissionService.class);
        ObjectProvider<AirspaceService> airspaceProvider = mock(ObjectProvider.class);
        ObjectProvider<NotificationService> notifProvider = mock(ObjectProvider.class);
        IRepairOrderDao repairOrders = mock(IRepairOrderDao.class);
        MarketplaceEscrowService escrow = mock(MarketplaceEscrowService.class);
        RealtimeEventBroadcaster realtime = mock(RealtimeEventBroadcaster.class);

        MissionExtendedWorkflowServiceImpl svc =
                new MissionExtendedWorkflowServiceImpl(
                        missions,
                        events,
                        reviews,
                        preflightLogs,
                        reservations,
                        stations,
                        uavs,
                        telemetry,
                        equipmentDao,
                        users,
                        access,
                        lifecycle,
                        dispatch,
                        resources,
                        billing,
                        quotaService,
                        audit,
                        missionMapper,
                        permissionService,
                        airspaceProvider,
                        notifProvider,
                        repairOrders);
        ReflectionTestUtils.setField(svc, "marketplaceEscrow", escrow);
        ReflectionTestUtils.setField(svc, "realtime", realtime);

        // Also instantiate 21-arg constructor with null optionals
        MissionExtendedWorkflowServiceImpl minimalSvc =
                new MissionExtendedWorkflowServiceImpl(
                        missions,
                        events,
                        reviews,
                        preflightLogs,
                        null,
                        stations,
                        uavs,
                        null,
                        equipmentDao,
                        users,
                        access,
                        lifecycle,
                        dispatch,
                        resources,
                        billing,
                        null,
                        null,
                        missionMapper,
                        null,
                        null,
                        null);

        AppUser customer = user(10L, "cust", "Customer", UserRole.ROLE_PILOT);
        AppUser operator = user(20L, "op1", "Operator 1", UserRole.ROLE_OPERATOR);
        AppUser provUser = user(30L, "prov1", "Provider 1", UserRole.ROLE_COMMANDER);
        ProviderProfile provider = new ProviderProfile();
        provider.setId(5L);
        provider.setUser(provUser);
        AppUser admin = user(1L, "admin", "Admin", UserRole.ROLE_ADMIN);

        Authentication custAuth = new TestingAuthenticationToken("cust", "pw", "ROLE_PILOT");
        Authentication opAuth = new TestingAuthenticationToken("op1", "pw", "ROLE_OPERATOR");
        Authentication provAuth = new TestingAuthenticationToken("prov1", "pw", "ROLE_COMMANDER");
        Authentication adminAuth = new TestingAuthenticationToken("admin", "pw", "ROLE_ADMIN");

        // ---------- 1. cloneMission ----------
        Mission src = new Mission();
        src.setId(1L);
        src.setCode("MSN-001");
        src.setTitle("Bridge Inspection");
        src.setMissionType(MissionType.AREA_INSPECTION);
        src.setCustomer(customer);
        src.setLatitude(new BigDecimal("21.0285"));
        src.setLongitude(new BigDecimal("105.8542"));
        src.setStartTime(LocalDateTime.now().plusDays(1));
        src.setExpectedEndTime(LocalDateTime.now().plusDays(1).plusHours(2));

        AirspaceService airspaceSvc = mock(AirspaceService.class);
        when(access.accessible(1L, adminAuth)).thenReturn(src);
        when(access.user("admin")).thenReturn(admin);
        when(access.hasAuthority(adminAuth, "MISSION_VIEW_ALL")).thenReturn(true);
        when(billing.calculateDurationHours(any(), any())).thenReturn(2.0);
        when(lifecycle.nextCode(any(Integer.class))).thenReturn("MSN-002");
        when(airspaceProvider.getIfAvailable()).thenReturn(airspaceSvc);
        when(airspaceSvc.check(any(AirspaceCheckRequest.class)))
                .thenReturn(new AirspaceCheckResponse(false, false, true, "PERMIT", List.of()));
        when(missions.save(any(Mission.class)))
                .thenAnswer(
                        inv -> {
                            Mission m = inv.getArgument(0);
                            m.setId(2L);
                            return m;
                        });
        MissionResponse clonedResp = mock(MissionResponse.class);
        when(missionMapper.toResponse(any(Mission.class))).thenReturn(clonedResp);

        assertThat(svc.cloneMission(1L, adminAuth)).isSameAs(clonedResp);
        verify(quotaService).checkCanSchedule(eq(10L), eq(2.0), eq(null));
        verify(audit).record(eq(1L), eq("admin"), any(), eq("MISSION"), eq("2"), anyString());

        // cloneMission: no lat/lng (checkReq == null) & non-admin actor & minimalSvc (null
        // quota/airspace/audit)
        Mission srcNoCoords = new Mission();
        srcNoCoords.setId(3L);
        srcNoCoords.setCode("MSN-003");
        srcNoCoords.setTitle("No Coords");
        srcNoCoords.setMissionType(MissionType.DATA_COLLECTION);
        srcNoCoords.setCustomer(null);
        srcNoCoords.setFlightPlan("{\"areaType\":\"POINT\",\"permitSupport\":true}");
        when(access.accessible(3L, custAuth)).thenReturn(srcNoCoords);
        when(access.user("cust")).thenReturn(customer);
        when(access.hasAuthority(custAuth, "MISSION_VIEW_ALL")).thenReturn(false);

        svc.cloneMission(3L, custAuth);
        minimalSvc.cloneMission(3L, custAuth);

        // ---------- 2. getReview ----------
        when(access.accessible(1L, custAuth)).thenReturn(src);
        when(reviews.findByMissionId(1L)).thenReturn(Optional.empty());
        MissionReviewResponse emptyRev = svc.getReview(1L, custAuth);
        assertThat(emptyRev.reviewed()).isFalse();

        MissionReview existingRev = new MissionReview();
        existingRev.setId(50L);
        existingRev.setMission(src);
        existingRev.setCustomer(null);
        existingRev.setOverallRating(5);
        when(reviews.findByMissionId(1L)).thenReturn(Optional.of(existingRev));
        MissionReviewResponse foundRev = svc.getReview(1L, custAuth);
        assertThat(foundRev.reviewed()).isTrue();

        // ---------- 3. upsertReview ----------
        Mission completedMission = new Mission();
        completedMission.setId(10L);
        completedMission.setCode("MSN-010");
        completedMission.setCustomer(customer);
        completedMission.setOperator(operator);
        completedMission.setProvider(provider);
        completedMission.setStatus(MissionStatus.COMPLETED);

        when(access.accessibleForUpdate(10L, opAuth)).thenReturn(completedMission);
        when(access.accessibleForUpdate(10L, null)).thenReturn(completedMission);
        when(access.hasAuthority(opAuth, "USER_MANAGE")).thenReturn(false);
        assertThatThrownBy(
                        () ->
                                svc.upsertReview(
                                        10L,
                                        new MissionReviewUpsertRequest(5, 5, 5, true, "ok"),
                                        opAuth))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(
                        () ->
                                svc.upsertReview(
                                        10L,
                                        new MissionReviewUpsertRequest(5, 5, 5, true, "ok"),
                                        null))
                .isInstanceOf(AccessDeniedException.class);

        // Non-completed status -> conflict
        Mission draftMission = new Mission();
        draftMission.setId(11L);
        draftMission.setCustomer(customer);
        draftMission.setStatus(MissionStatus.DRAFT);
        when(access.accessibleForUpdate(11L, custAuth)).thenReturn(draftMission);
        assertThatThrownBy(
                        () ->
                                svc.upsertReview(
                                        11L,
                                        new MissionReviewUpsertRequest(5, 5, 5, true, "ok"),
                                        custAuth))
                .isInstanceOf(SystemException.class);

        // Released escrow prevents rejection
        when(access.accessibleForUpdate(10L, custAuth)).thenReturn(completedMission);
        when(reviews.findByMissionId(10L)).thenReturn(Optional.empty());
        when(escrow.hasReleasedEscrow(10L)).thenReturn(true);
        assertThatThrownBy(
                        () ->
                                svc.upsertReview(
                                        10L,
                                        new MissionReviewUpsertRequest(3, 3, 3, false, "redo"),
                                        custAuth))
                .isInstanceOf(SystemException.class);

        // Null effective overall rating -> badRequest
        when(escrow.hasReleasedEscrow(10L)).thenReturn(false);
        assertThatThrownBy(
                        () ->
                                svc.upsertReview(
                                        10L,
                                        new MissionReviewUpsertRequest(null, null, null, true, " "),
                                        custAuth))
                .isInstanceOf(SystemException.class);

        // Happy create + notification throws RuntimeException (lines 728-732)
        NotificationService notifSvc = mock(NotificationService.class);
        when(notifProvider.getIfAvailable()).thenReturn(notifSvc);
        doThrow(new RuntimeException("notif fail")).when(notifSvc).sendNotification(any());
        when(reviews.save(any(MissionReview.class))).thenAnswer(inv -> inv.getArgument(0));

        MissionReviewResponse createdRev =
                svc.upsertReview(
                        10L, new MissionReviewUpsertRequest(5, 4, 5, null, "  "), custAuth);
        assertThat(createdRev.overallRating()).isEqualTo(5);
        verify(escrow).onMissionReviewed(10L);
        verify(realtime).publishOrderUpdated(eq(10L), any(), any(), eq(10L), eq(30L), eq(20L));

        // Update existing review (customer == null on review -> populated; admin auth; non-blank
        // comment; minimalSvc)
        when(access.accessibleForUpdate(10L, adminAuth)).thenReturn(completedMission);
        when(access.hasAuthority(adminAuth, "USER_MANAGE")).thenReturn(true);
        when(reviews.findByMissionId(10L)).thenReturn(Optional.of(existingRev));
        completedMission.setCustomer(null);
        completedMission.setProvider(null);
        completedMission.setOperator(null);
        svc.upsertReview(
                10L, new MissionReviewUpsertRequest(4, 4, 4, false, "Good job"), adminAuth);
        minimalSvc.upsertReview(
                10L, new MissionReviewUpsertRequest(4, 4, 4, true, null), adminAuth);
        completedMission.setCustomer(customer);
        completedMission.setProvider(provider);
        completedMission.setOperator(operator);

        // ---------- 4. getPreflight ----------
        when(preflightLogs.findByMissionId(1L)).thenReturn(Optional.empty());
        MissionPreflightResponse emptyPf = svc.getPreflight(1L, custAuth);
        assertThat(emptyPf.recorded()).isFalse();

        MissionPreflightLog pfLog = new MissionPreflightLog();
        pfLog.setId(60L);
        pfLog.setMission(src);
        when(preflightLogs.findByMissionId(1L)).thenReturn(Optional.of(pfLog));
        assertThat(svc.getPreflight(1L, custAuth).recorded()).isTrue();

        // ---------- 5. upsertPreflight ----------
        Mission readyMission = new Mission();
        readyMission.setId(20L);
        readyMission.setCode("MSN-020");
        readyMission.setOperator(operator);
        readyMission.setStatus(MissionStatus.READY);

        when(access.accessibleForUpdate(20L, custAuth)).thenReturn(readyMission);
        when(access.hasAuthority(custAuth, "MISSION_CONFIRM")).thenReturn(false);
        assertThatThrownBy(
                        () ->
                                svc.upsertPreflight(
                                        20L,
                                        new MissionPreflightUpsertRequest(
                                                true, true, true, true, true, 80, 10, 5.0, "ok"),
                                        custAuth))
                .isInstanceOf(AccessDeniedException.class);

        // Invalid status -> conflict
        when(access.accessibleForUpdate(11L, adminAuth)).thenReturn(draftMission);
        when(access.hasAuthority(adminAuth, "MISSION_CONFIRM")).thenReturn(true);
        assertThatThrownBy(
                        () ->
                                svc.upsertPreflight(
                                        11L,
                                        new MissionPreflightUpsertRequest(
                                                true, true, true, true, true, 80, 10, 5.0, "ok"),
                                        adminAuth))
                .isInstanceOf(SystemException.class);

        // All cleared-boolean branches
        when(access.accessibleForUpdate(20L, opAuth)).thenReturn(readyMission);
        when(access.user("op1")).thenReturn(operator);
        when(preflightLogs.findByMissionId(20L)).thenReturn(Optional.empty());
        when(preflightLogs.save(any(MissionPreflightLog.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        // Cleared = true with null telemetry & blank notes
        MissionPreflightResponse pfCleared1 =
                svc.upsertPreflight(
                        20L,
                        new MissionPreflightUpsertRequest(
                                true, true, true, true, true, null, null, null, "  "),
                        opAuth);
        assertThat(pfCleared1.clearedForTakeoff()).isTrue();

        // Cleared = true with valid telemetry & non-blank notes, updating existing log
        when(preflightLogs.findByMissionId(20L)).thenReturn(Optional.of(pfLog));
        MissionPreflightResponse pfCleared2 =
                svc.upsertPreflight(
                        20L,
                        new MissionPreflightUpsertRequest(
                                true, true, true, true, true, 50, 12, 8.0, "Ready"),
                        opAuth);
        assertThat(pfCleared2.clearedForTakeoff()).isTrue();

        // Each false branch of cleared
        List<MissionPreflightUpsertRequest> failedRequests =
                List.of(
                        new MissionPreflightUpsertRequest(
                                false, true, true, true, true, 50, 10, 5.0, null),
                        new MissionPreflightUpsertRequest(
                                true, false, true, true, true, 50, 10, 5.0, null),
                        new MissionPreflightUpsertRequest(
                                true, true, false, true, true, 50, 10, 5.0, null),
                        new MissionPreflightUpsertRequest(
                                true, true, true, false, true, 50, 10, 5.0, null),
                        new MissionPreflightUpsertRequest(
                                true, true, true, true, false, 50, 10, 5.0, null),
                        new MissionPreflightUpsertRequest(
                                true, true, true, true, true, 20, 10, 5.0, null),
                        new MissionPreflightUpsertRequest(
                                true, true, true, true, true, 50, 4, 5.0, null),
                        new MissionPreflightUpsertRequest(
                                true, true, true, true, true, 50, 10, 20.0, null));
        for (MissionPreflightUpsertRequest req : failedRequests) {
            assertThat(minimalSvc.upsertPreflight(20L, req, opAuth).clearedForTakeoff()).isFalse();
        }

        // ---------- 6. operatorLogbook ----------
        assertThatThrownBy(() -> svc.operatorLogbook(null, null))
                .isInstanceOf(SystemException.class);
        Authentication unauth = mock(Authentication.class);
        when(unauth.isAuthenticated()).thenReturn(false);
        assertThatThrownBy(() -> svc.operatorLogbook(null, unauth))
                .isInstanceOf(SystemException.class);

        // Own logbook with empty missions
        when(missions.findAll(any(), any(Sort.class))).thenReturn(List.of());
        OperatorLogbookResponse ownEmpty = svc.operatorLogbook(20L, opAuth);
        assertThat(ownEmpty.totalAssignedMissions()).isEqualTo(0);

        // Other operator without MISSION_VIEW_ALL -> AccessDenied
        when(access.hasAuthority(opAuth, "MISSION_VIEW_ALL")).thenReturn(false);
        assertThatThrownBy(() -> svc.operatorLogbook(99L, opAuth))
                .isInstanceOf(AccessDeniedException.class);

        // Other operator with MISSION_VIEW_ALL, user not found -> SystemException
        when(users.findById(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> svc.operatorLogbook(99L, adminAuth))
                .isInstanceOf(SystemException.class);

        // Other operator found with non-empty missions
        when(users.findById(20L)).thenReturn(Optional.of(operator));
        when(missions.findAll(any(), any(Sort.class))).thenReturn(List.of(completedMission));
        when(preflightLogs.findByMissionIdIn(List.of(10L))).thenReturn(List.of());
        when(reviews.findByMissionIdIn(List.of(10L))).thenReturn(List.of());
        OperatorLogbookResponse otherLogbook = svc.operatorLogbook(20L, adminAuth);
        assertThat(otherLogbook.totalAssignedMissions()).isEqualTo(1);

        // ---------- 7. dispatchCandidates & autoAssign ----------
        when(permissionService.has(any(), anyString())).thenReturn(false);
        assertThatThrownBy(() -> svc.dispatchCandidates(10L, custAuth))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> svc.autoAssign(10L, custAuth))
                .isInstanceOf(AccessDeniedException.class);

        // Permission checks for autoAssign (missing each write permission in turn)
        Mission unassigned = new Mission();
        unassigned.setId(30L);
        unassigned.setCode("MSN-030");
        unassigned.setStatus(MissionStatus.CONFIRMED);
        when(access.accessibleForUpdate(30L, adminAuth)).thenReturn(unassigned);
        when(access.accessible(30L, adminAuth)).thenReturn(unassigned);
        when(reservations.existsByMissionIdAndReleasedFalse(30L)).thenReturn(false);

        // Only RESERVE_EQUIPMENT -> fails on missing ASSIGN_STATION
        when(permissionService.has(adminAuth, "MISSION_RESERVE_EQUIPMENT")).thenReturn(true);
        assertThatThrownBy(() -> svc.autoAssign(30L, adminAuth))
                .isInstanceOf(AccessDeniedException.class);

        // Add ASSIGN_STATION -> fails on missing ASSIGN_UAV
        when(permissionService.has(adminAuth, "MISSION_ASSIGN_STATION")).thenReturn(true);
        assertThatThrownBy(() -> svc.autoAssign(30L, adminAuth))
                .isInstanceOf(AccessDeniedException.class);

        // Add ASSIGN_UAV -> fails on missing ASSIGN_OPERATOR
        when(permissionService.has(adminAuth, "MISSION_ASSIGN_UAV")).thenReturn(true);
        assertThatThrownBy(() -> svc.autoAssign(30L, adminAuth))
                .isInstanceOf(AccessDeniedException.class);

        // Add ASSIGN_OPERATOR, remove RESERVE_EQUIPMENT -> fails on missing RESERVE_EQUIPMENT
        when(permissionService.has(adminAuth, "MISSION_ASSIGN_OPERATOR")).thenReturn(true);
        when(permissionService.has(adminAuth, "MISSION_RESERVE_EQUIPMENT")).thenReturn(false);
        assertThatThrownBy(() -> svc.autoAssign(30L, adminAuth))
                .isInstanceOf(AccessDeniedException.class);

        // Grant all permissions, empty stations -> AUTO_DISPATCH_NO_CANDIDATES (needStation)
        when(permissionService.has(adminAuth, "MISSION_RESERVE_EQUIPMENT")).thenReturn(true);
        when(resources.excludedStatuses()).thenReturn(List.of(MissionStatus.CANCELLED));
        when(stations.findAll()).thenReturn(List.of());
        when(uavs.findAllWithStation()).thenReturn(List.of());
        when(equipmentDao.findAllWithStation()).thenReturn(List.of());
        when(users.findByRole(UserRole.ROLE_OPERATOR)).thenReturn(List.of());
        when(missions.findActiveWithResourcesNotIn(anyList())).thenReturn(List.of());
        when(missions.countCompletedByOperator()).thenReturn(List.of());
        when(reviews.averageOverallRatingByOperator()).thenReturn(List.of());
        when(reservations.findByMissionIdAndReleasedFalse(30L)).thenReturn(List.of());
        when(telemetry.latestPerUav()).thenReturn(List.of());
        when(repairOrders.findUavIdsWithStatusIn(any())).thenReturn(Set.of());

        assertThatThrownBy(() -> svc.autoAssign(30L, adminAuth))
                .isInstanceOf(SystemException.class);

        // Station already assigned, uav/op/eq needed but no candidates -> !assignedAny throws
        Station st = new Station();
        st.setId(1L);
        st.setCode("ST-1");
        st.setName("Alpha");
        unassigned.setStation(st);
        assertThatThrownBy(() -> svc.autoAssign(30L, adminAuth))
                .isInstanceOf(SystemException.class);

        // Happy path autoAssign: assign station, uav, operator, equipment
        unassigned.setStation(null);
        Uav uav1 = new Uav("M300", "SN-10", "DJI");
        uav1.setId(100L);
        uav1.setStatus(UavStatus.AVAILABLE);
        uav1.setStation(st);
        Equipment eq1 = new Equipment("Cam", EquipmentType.CAMERA, "EQ-1", st);
        eq1.setId(200L);
        eq1.setAvailableQuantity(2);
        eq1.setQuantity(2);

        when(stations.findAll()).thenReturn(List.of(st));
        when(uavs.findAllWithStation()).thenReturn(List.of(uav1));
        when(equipmentDao.findAllWithStation()).thenReturn(List.of(eq1));
        when(users.findByRole(UserRole.ROLE_OPERATOR)).thenReturn(List.of(operator));
        when(resources.eligibleOperator(operator)).thenReturn(true);
        when(dispatch.assignStation(eq(30L), any(ResourceAssignmentRequest.class), eq(adminAuth)))
                .thenReturn(clonedResp);
        when(dispatch.assignUav(eq(30L), any(ResourceAssignmentRequest.class), eq(adminAuth)))
                .thenReturn(clonedResp);
        when(dispatch.assignOperator(eq(30L), any(ResourceAssignmentRequest.class), eq(adminAuth)))
                .thenReturn(clonedResp);
        when(dispatch.reserveEquipment(
                        eq(30L), any(ResourceAssignmentRequest.class), eq(adminAuth)))
                .thenReturn(clonedResp);

        assertThat(svc.autoAssign(30L, adminAuth)).isSameAs(clonedResp);
        verify(dispatch).assignStation(eq(30L), any(), eq(adminAuth));
        verify(dispatch).assignUav(eq(30L), any(), eq(adminAuth));
        verify(dispatch).assignOperator(eq(30L), any(), eq(adminAuth));
        verify(dispatch).reserveEquipment(eq(30L), any(), eq(adminAuth));

        // All already assigned -> returns latest directly
        unassigned.setStation(st);
        unassigned.setUav(uav1);
        unassigned.setOperator(operator);
        when(reservations.existsByMissionIdAndReleasedFalse(30L)).thenReturn(true);
        assertThat(svc.autoAssign(30L, adminAuth)).isSameAs(clonedResp);

        // minimalSvc dispatchCandidates (exercises null reservations/telemetry/repairOrders & null
        // permissionService fallback)
        when(access.hasAuthority(adminAuth, "MISSION_VIEW_ALL")).thenReturn(true);
        MissionDispatchCandidatesResponse minCandidates =
                minimalSvc.dispatchCandidates(30L, adminAuth);
        assertThat(minCandidates.missionId()).isEqualTo(30L);

        // ---------- 8. inspectionReport ----------
        when(access.accessible(10L, adminAuth)).thenReturn(completedMission);
        when(access.accessible(10L, opAuth)).thenReturn(completedMission);
        when(access.accessible(10L, provAuth)).thenReturn(completedMission);
        when(access.accessible(10L, custAuth)).thenReturn(completedMission);
        when(access.accessible(10L, null)).thenReturn(completedMission);
        when(preflightLogs.findByMissionId(10L)).thenReturn(Optional.of(pfLog));
        when(reviews.findByMissionId(10L)).thenReturn(Optional.of(existingRev));

        // MARKETPLACE_MODERATE grants internal fleet view
        when(permissionService.has(adminAuth, "MISSION_VIEW_ALL")).thenReturn(false);
        when(permissionService.has(adminAuth, "MARKETPLACE_MODERATE")).thenReturn(true);
        MissionInspectionReportResponse repMod = svc.inspectionReport(10L, List.of(), adminAuth);
        assertThat(repMod).isNotNull();

        // Operator viewer -> internal fleet view
        when(permissionService.has(opAuth, "MISSION_VIEW_ALL")).thenReturn(false);
        when(permissionService.has(opAuth, "MARKETPLACE_MODERATE")).thenReturn(false);
        assertThat(svc.inspectionReport(10L, List.of(), opAuth)).isNotNull();

        // Provider viewer -> internal fleet view
        when(permissionService.has(provAuth, "MISSION_VIEW_ALL")).thenReturn(false);
        when(permissionService.has(provAuth, "MARKETPLACE_MODERATE")).thenReturn(false);
        assertThat(svc.inspectionReport(10L, List.of(), provAuth)).isNotNull();

        // Customer viewer -> redacted internal fleet
        when(permissionService.has(custAuth, "MISSION_VIEW_ALL")).thenReturn(false);
        when(permissionService.has(custAuth, "MARKETPLACE_MODERATE")).thenReturn(false);
        assertThat(svc.inspectionReport(10L, List.of(), custAuth)).isNotNull();

        // Null authentication -> redacted internal fleet
        assertThat(svc.inspectionReport(10L, List.of(), null)).isNotNull();
    }
}
