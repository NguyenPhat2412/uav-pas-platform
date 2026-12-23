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
import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMarketplaceListingDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IMissionReviewDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.base.HibernateSpecification;
import com.uav.platform.dto.request.AutoDispatchRequest;
import com.uav.platform.dto.request.CreateNotificationRequest;
import com.uav.platform.dto.request.ManualDispatchRequest;
import com.uav.platform.dto.response.DispatchQueueItemResponse;
import com.uav.platform.dto.response.MarketplaceAdminStatsResponse;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.dto.response.OrderSummaryResponse;
import com.uav.platform.dto.response.OrderTrackingResponse;
import com.uav.platform.dto.response.SimulationStateResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Invoice;
import com.uav.platform.entity.MarketplaceListing;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionReview;
import com.uav.platform.entity.Project;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.Uav;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.ProviderOrderStatus;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.enums.SimFlightMode;
import com.uav.platform.enums.UavStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.NotificationService;
import com.uav.platform.service.SimulationService;
import com.uav.platform.transport.RealtimeEventBroadcaster;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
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
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class BatchCMarketplaceOrderExamCoverageTest {

    @Mock private IMissionDao missions;
    @Mock private IMissionEventDao missionEvents;
    @Mock private IMissionReviewDao reviews;
    @Mock private IProviderProfileDao providers;
    @Mock private IMarketplaceListingDao listings;
    @Mock private IUavDao uavs;
    @Mock private IInvoiceDao invoices;
    @Mock private IUserDao users;
    @Mock private AuditLogService audit;
    @Mock private MissionMapper missionMapper;
    @Mock private MissionAccessService access;
    @Mock private SimulationService simulationService;
    @Mock private ObjectProvider<NotificationService> notificationProvider;
    @Mock private NotificationService notificationService;
    @Mock private RealtimeEventBroadcaster realtime;

    // -------------------------------------------------------------------------
    // MarketplaceSlugOperations
    // -------------------------------------------------------------------------

    @Test
    void slugOperations_coversNullBlankSymbolsTruncationAndCollisionLoop() {
        String fromNull = MarketplaceSlugOperations.slugify(null, "listing");
        assertThat(fromNull).startsWith("listing-");

        String fromBlank = MarketplaceSlugOperations.slugify("   ", "prov");
        assertThat(fromBlank).startsWith("prov-");

        String fromSymbols = MarketplaceSlugOperations.slugify("!!!@@@###", "item");
        assertThat(fromSymbols).startsWith("item-");

        assertThat(MarketplaceSlugOperations.slugify("Đà Nẵng — Đội bay #1!", "p"))
                .isEqualTo("da-nang-doi-bay-1");

        String veryLong = MarketplaceSlugOperations.slugify("a".repeat(150), "p");
        assertThat(veryLong).hasSize(120);

        assertThat(MarketplaceSlugOperations.uniqueSlug("Alpha Team", "p", s -> false))
                .isEqualTo("alpha-team");

        assertThat(
                        MarketplaceSlugOperations.uniqueSlug(
                                "Alpha Team",
                                "p",
                                s -> s.equals("alpha-team") || s.equals("alpha-team-2")))
                .isEqualTo("alpha-team-3");
    }

    // -------------------------------------------------------------------------
    // OrderTrackingServiceImpl
    // -------------------------------------------------------------------------

    @Test
    void orderTracking_getCustomerSummary_emptyAndAllStatusBuckets() {
        OrderTrackingServiceImpl svc = new OrderTrackingServiceImpl(missions, reviews, access);
        Authentication auth =
                UsernamePasswordAuthenticationToken.authenticated("cust1", null, List.of());
        AppUser customer = user(10L, "cust1");
        when(access.user("cust1")).thenReturn(customer);

        when(missions.findAll(any(HibernateSpecification.class))).thenReturn(List.of());
        OrderSummaryResponse empty = svc.getCustomerSummary(auth);
        assertThat(empty.pending()).isZero();
        assertThat(empty.inFlight()).isZero();

        Mission mPending = mission(1L, MissionStatus.PENDING_CONFIRMATION);
        Mission mScheduled = mission(2L, MissionStatus.CONFIRMED);
        Mission mInFlight = mission(3L, MissionStatus.IN_PROGRESS);
        Mission mCompletedReviewed = mission(4L, MissionStatus.COMPLETED);
        Mission mCompletedUnreviewed = mission(5L, MissionStatus.COMPLETED);
        Mission mCancelled = mission(6L, MissionStatus.CANCELLED);

        MissionReview revValid = new MissionReview();
        revValid.setMission(mCompletedReviewed);
        MissionReview revNullMission = new MissionReview();
        MissionReview revNullId = new MissionReview();
        revNullId.setMission(new Mission());

        when(missions.findAll(any(HibernateSpecification.class)))
                .thenReturn(
                        List.of(
                                mPending,
                                mScheduled,
                                mInFlight,
                                mCompletedReviewed,
                                mCompletedUnreviewed,
                                mCancelled));
        when(reviews.findByMissionIdIn(List.of(4L, 5L)))
                .thenReturn(List.of(revValid, revNullMission, revNullId));

        OrderSummaryResponse summary = svc.getCustomerSummary(auth);
        assertThat(summary.pending()).isEqualTo(1);
        assertThat(summary.scheduled()).isEqualTo(1);
        assertThat(summary.inFlight()).isEqualTo(1);
        assertThat(summary.delivered()).isEqualTo(2);
        assertThat(summary.toReview()).isEqualTo(1);
    }

    @Test
    void orderTracking_getOrderTracking_fallbackBranchesWithAndWithoutCoords() {
        OrderTrackingServiceImpl svc = new OrderTrackingServiceImpl(missions, reviews, access);
        Authentication auth =
                UsernamePasswordAuthenticationToken.authenticated("cust1", null, List.of());

        // 1) COMPLETED mission with explicit lat/lng and updatedAt, simulationService == null
        Mission mCompleted = mission(11L, MissionStatus.COMPLETED);
        mCompleted.setLatitude(BigDecimal.valueOf(21.03));
        mCompleted.setLongitude(BigDecimal.valueOf(105.85));
        mCompleted.setUpdatedAt(LocalDateTime.now().minusMinutes(5));
        when(access.accessible(11L, auth)).thenReturn(mCompleted);
        when(reviews.findByMissionId(11L)).thenReturn(Optional.of(new MissionReview()));

        OrderTrackingResponse resCompleted = svc.getOrderTracking(11L, auth);
        assertThat(resCompleted.activeSimulation()).isFalse();
        assertThat(resCompleted.progressPct()).isEqualTo(100.0);
        assertThat(resCompleted.battery()).isNull();
        assertThat(resCompleted.etaMinutes()).isZero();
        assertThat(resCompleted.position().latitude()).isEqualTo(21.03);
        assertThat(resCompleted.position().altitudeMeters()).isEqualTo(0.0);

        // 2) IN_PROGRESS mission with null lat/lng (falls back to province coords) and null
        // updatedAt
        Mission mInFlight = mission(12L, MissionStatus.IN_PROGRESS);
        mInFlight.setLocationName("Đà Nẵng");
        when(access.accessible(12L, auth)).thenReturn(mInFlight);
        when(reviews.findByMissionId(12L)).thenReturn(Optional.empty());

        OrderTrackingResponse resInFlight = svc.getOrderTracking(12L, auth);
        assertThat(resInFlight.progressPct()).isEqualTo(35.0);
        assertThat(resInFlight.battery()).isNull();
        assertThat(resInFlight.etaMinutes()).isNull();
        assertThat(resInFlight.position().altitudeMeters()).isEqualTo(50.0);
        assertThat(resInFlight.position().speedMs()).isEqualTo(8.0);

        // 3) PENDING_CONFIRMATION mission with simulationService present but no match and uav ==
        // null
        ReflectionTestUtils.setField(svc, "simulationService", simulationService);
        Mission mPending = mission(13L, MissionStatus.PENDING_CONFIRMATION);
        mPending.setLocationName("Hà Nội");
        when(access.accessible(13L, auth)).thenReturn(mPending);
        when(reviews.findByMissionId(13L)).thenReturn(Optional.empty());
        when(simulationService.list()).thenReturn(List.of());

        OrderTrackingResponse resPending = svc.getOrderTracking(13L, auth);
        assertThat(resPending.progressPct()).isEqualTo(0.0);
        assertThat(resPending.etaMinutes()).isNull();
    }

    @Test
    void orderTracking_getOrderTracking_liveSimulationMatchFallbackAndErrorBranches() {
        OrderTrackingServiceImpl svc = new OrderTrackingServiceImpl(missions, reviews, access);
        ReflectionTestUtils.setField(svc, "simulationService", simulationService);
        Authentication auth =
                UsernamePasswordAuthenticationToken.authenticated("cust1", null, List.of());

        // 1) Matched in simulationService.list() with link, waypoints, track, progress > 5 &
        // elapsed > 5
        Mission m1 = mission(21L, MissionStatus.IN_PROGRESS);
        when(access.accessible(21L, auth)).thenReturn(m1);
        when(reviews.findByMissionId(21L)).thenReturn(Optional.empty());
        SimulationStateResponse sim1 =
                simState(
                        21L,
                        100L,
                        false,
                        30.0,
                        2,
                        4,
                        new SimulationStateResponse.Link(10, 9, 1, 10.0, 120.0, 200),
                        List.of(List.of(21.0, 105.0)),
                        List.of(List.of(21.0, 105.0)));
        when(simulationService.list()).thenReturn(List.of(sim1));

        OrderTrackingResponse r1 = svc.getOrderTracking(21L, auth);
        assertThat(r1.activeSimulation()).isTrue();
        assertThat(r1.progressPct()).isEqualTo(50.0);
        assertThat(r1.etaMinutes()).isEqualTo(1);
        assertThat(r1.link().sent()).isEqualTo(10);

        // 2) Not in list() -> fallback to simulationService.state(uavId); null
        // link/waypoints/track, waypointCount == 0
        Mission m2 = mission(22L, MissionStatus.IN_PROGRESS);
        Uav uav2 = new Uav("M350", "SN-22", "DJI");
        uav2.setId(200L);
        m2.setUav(uav2);
        when(access.accessible(22L, auth)).thenReturn(m2);
        when(reviews.findByMissionId(22L)).thenReturn(Optional.empty());
        when(simulationService.list()).thenReturn(List.of(sim1));
        SimulationStateResponse foreignSim =
                simState(999L, 200L, false, 2.0, 0, 0, null, null, null);
        when(simulationService.state(200L)).thenReturn(foreignSim);
        OrderTrackingResponse rForeign = svc.getOrderTracking(22L, auth);
        assertThat(rForeign.activeSimulation()).isFalse();

        SimulationStateResponse sim2 = simState(22L, 200L, false, 2.0, 0, 0, null, null, null);
        when(simulationService.state(200L)).thenReturn(sim2);

        OrderTrackingResponse r2 = svc.getOrderTracking(22L, auth);
        assertThat(r2.activeSimulation()).isTrue();
        assertThat(r2.progressPct()).isEqualTo(2.0);
        assertThat(r2.etaMinutes()).isGreaterThanOrEqualTo(1);
        assertThat(r2.waypoints()).isEmpty();
        assertThat(r2.track()).isEmpty();

        // 3) Finished sim -> progress 100, eta 0
        Mission m3 = mission(23L, MissionStatus.IN_PROGRESS);
        m3.setUav(uav2);
        when(access.accessible(23L, auth)).thenReturn(m3);
        when(reviews.findByMissionId(23L)).thenReturn(Optional.empty());
        when(simulationService.list()).thenReturn(List.of());
        SimulationStateResponse sim3 = simState(23L, 200L, true, 120.0, 4, 4, null, null, null);
        when(simulationService.state(200L)).thenReturn(sim3);

        OrderTrackingResponse r3 = svc.getOrderTracking(23L, auth);
        assertThat(r3.activeSimulation()).isFalse();
        assertThat(r3.progressPct()).isEqualTo(100.0);
        assertThat(r3.etaMinutes()).isZero();

        // 4) simulationService.state throws RuntimeException -> falls back cleanly
        Mission m4 = mission(24L, MissionStatus.IN_PROGRESS);
        m4.setUav(uav2);
        m4.setLocationName("TP. Hồ Chí Minh");
        when(access.accessible(24L, auth)).thenReturn(m4);
        when(reviews.findByMissionId(24L)).thenReturn(Optional.empty());
        when(simulationService.list()).thenReturn(List.of());
        when(simulationService.state(200L)).thenThrow(new RuntimeException("not running"));

        OrderTrackingResponse r4 = svc.getOrderTracking(24L, auth);
        assertThat(r4.activeSimulation()).isFalse();
        assertThat(r4.progressPct()).isEqualTo(35.0);
    }

    // -------------------------------------------------------------------------
    // MarketplaceDispatchServiceImpl
    // -------------------------------------------------------------------------

    @Test
    @SuppressWarnings("unchecked")
    void dispatch_topCandidateIsAlwaysOneWithAFreeUav() {
        MarketplaceDispatchServiceImpl svc = buildDispatchService();
        // Near, top-rated but no free UAV: scores higher, yet must not be "#1".
        ProviderProfile nearNoUav =
                provider(2L, user(11L, "near"), "Hà Nội", ProviderVerificationStatus.VERIFIED);
        nearNoUav.setRatingAvg(BigDecimal.valueOf(5));
        nearNoUav.setCompletedMissionsCount(20);
        ProviderProfile farWithUav =
                provider(3L, user(12L, "far"), "Cà Mau", ProviderVerificationStatus.VERIFIED);
        Mission m = mission(1L, MissionStatus.PENDING_CONFIRMATION);
        m.setLocationName("Hà Nội");
        Uav free = new Uav("M350", "SN-9", "DJI");
        free.setId(900L);
        free.setStatus(UavStatus.AVAILABLE);
        when(missions.findAll(any(HibernateSpecification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(m)));
        when(providers.findAll(any(HibernateSpecification.class)))
                .thenReturn(List.of(nearNoUav, farWithUav));
        when(uavs.findByProviderIdOrderByIdDesc(2L)).thenReturn(List.of());
        when(uavs.findByProviderIdOrderByIdDesc(3L)).thenReturn(List.of(free));

        var candidates = svc.listDispatchQueue(PageRequest.of(0, 10)).content().get(0).candidates();
        assertThat(candidates.get(0).providerId()).isEqualTo(3L);
        assertThat(candidates.get(0).score()).isLessThan(candidates.get(1).score());
    }

    @Test
    @SuppressWarnings("unchecked")
    void dispatch_listDispatchQueue_exercisesSpecCoordsRankingAndUavAvailability() {
        MarketplaceDispatchServiceImpl svc = buildDispatchService();

        AppUser customer = user(10L, "cust");
        AppUser pUser1 = user(11L, "prov1");
        AppUser pUser2 = user(12L, "prov2");

        ProviderProfile selfProv =
                provider(1L, customer, "Hà Nội", ProviderVerificationStatus.VERIFIED);
        ProviderProfile preferredProv =
                provider(2L, pUser1, "Hà Nội", ProviderVerificationStatus.VERIFIED);
        preferredProv.setRatingAvg(BigDecimal.valueOf(4.8));
        preferredProv.setCompletedMissionsCount(10);
        preferredProv.setServiceRadiusKm(100);

        ProviderProfile farProv =
                provider(3L, pUser2, "Cà Mau", ProviderVerificationStatus.VERIFIED);
        farProv.setRatingAvg(null);
        farProv.setServiceRadiusKm(30);

        // Mission with project province (no lat/lng)
        Mission mProject = mission(1L, MissionStatus.PENDING_CONFIRMATION);
        mProject.setCustomer(customer);
        Project proj = new Project();
        proj.setProvince("Hà Nội");
        mProject.setProject(proj);
        MarketplaceListing listing = new MarketplaceListing();
        listing.setProvider(preferredProv);
        mProject.setListing(listing);
        mProject.setStartTime(LocalDateTime.now().plusHours(1));
        mProject.setExpectedEndTime(LocalDateTime.now().plusHours(2));

        // Mission with listing province (no lat/lng, no project)
        Mission mListing = mission(2L, MissionStatus.PENDING_CONFIRMATION);
        mListing.setCustomer(customer);
        MarketplaceListing listing2 = new MarketplaceListing();
        listing2.setProvince("Đà Nẵng");
        mListing.setListing(listing2);

        // Mission with locationName fallback
        Mission mLoc = mission(3L, MissionStatus.PENDING_CONFIRMATION);
        mLoc.setLocationName("Hải Phòng");

        // Mission with explicit lat/lng
        Mission mCoords = mission(4L, MissionStatus.PENDING_CONFIRMATION);
        mCoords.setLatitude(BigDecimal.valueOf(21.02));
        mCoords.setLongitude(BigDecimal.valueOf(105.85));

        Uav uavMaint = new Uav("M30", "SN-1", "DJI");
        uavMaint.setId(501L);
        uavMaint.setStatus(UavStatus.MAINTENANCE);
        Uav uavFree = new Uav("M350", "SN-2", "DJI");
        uavFree.setId(502L);
        uavFree.setStatus(UavStatus.AVAILABLE);
        Uav uavBusy = new Uav("M350", "SN-3", "DJI");
        uavBusy.setId(503L);
        uavBusy.setStatus(UavStatus.AVAILABLE);

        when(missions.findAll(any(HibernateSpecification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(mProject, mListing, mLoc, mCoords)));
        when(providers.findAll(any(HibernateSpecification.class)))
                .thenReturn(List.of(selfProv, preferredProv, farProv));
        when(uavs.findByProviderIdOrderByIdDesc(2L))
                .thenReturn(List.of(uavMaint, uavFree, uavBusy));
        when(uavs.findByProviderIdOrderByIdDesc(3L)).thenReturn(List.of());
        when(missions.exists(any(HibernateSpecification.class))).thenReturn(false, true);
        when(missionMapper.toResponse(any(Mission.class))).thenReturn(mock(MissionResponse.class));

        PageResponse<DispatchQueueItemResponse> page = svc.listDispatchQueue(PageRequest.of(0, 10));
        assertThat(page.content()).hasSize(4);
        assertThat(page.content().get(0).candidates()).hasSize(2);
        assertThat(page.content().get(0).candidates().get(0).providerId()).isEqualTo(2L);
        assertThat(page.content().get(0).candidates().get(0).availableUavCount()).isEqualTo(1);

        // Execute captured pendingDispatchSpecification lambda directly
        ArgumentCaptor<HibernateSpecification<Mission>> specCaptor =
                ArgumentCaptor.forClass(HibernateSpecification.class);
        verify(missions).findAll(specCaptor.capture(), any(Pageable.class));
        Root<Mission> root = mock(Root.class);
        CriteriaQuery<?> query = mock(CriteriaQuery.class);
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        Path<Object> path = mock(Path.class);
        Predicate pred = mock(Predicate.class);
        when(root.get(any(String.class))).thenReturn(path);
        when(cb.equal(any(jakarta.persistence.criteria.Expression.class), any(Object.class)))
                .thenReturn(pred);
        when(cb.and(any(Predicate.class), any(Predicate.class))).thenReturn(pred);
        assertThat(specCaptor.getValue().toPredicate(root, query, cb)).isSameAs(pred);
    }

    @Test
    void dispatch_dispatchManual_validationErrorsAndNotificationBranches() {
        MarketplaceDispatchServiceImpl svc = buildDispatchService();

        // Invalid statuses
        for (MissionStatus bad :
                List.of(
                        MissionStatus.IN_PROGRESS,
                        MissionStatus.COMPLETED,
                        MissionStatus.CANCELLED,
                        MissionStatus.FAILED)) {
            Mission m = mission(10L, bad);
            when(missions.findByIdForUpdate(10L)).thenReturn(Optional.of(m));
            assertThatThrownBy(
                            () ->
                                    svc.dispatchManual(
                                            10L, new ManualDispatchRequest(2L, "note"), "admin"))
                    .isInstanceOf(SystemException.class);
        }

        // Provider not verified
        Mission mPending = mission(11L, MissionStatus.PENDING_CONFIRMATION);
        AppUser customer = user(10L, "cust");
        mPending.setCustomer(customer);
        ProviderProfile unverified =
                provider(2L, user(20L, "p"), "Hà Nội", ProviderVerificationStatus.PENDING_REVIEW);
        when(missions.findByIdForUpdate(11L)).thenReturn(Optional.of(mPending));
        when(providers.findById(2L)).thenReturn(Optional.of(unverified));
        assertThatThrownBy(
                        () -> svc.dispatchManual(11L, new ManualDispatchRequest(2L, "n"), "admin"))
                .isInstanceOf(SystemException.class);

        // Self dispatch forbidden
        ProviderProfile selfProv =
                provider(3L, customer, "Hà Nội", ProviderVerificationStatus.VERIFIED);
        when(providers.findById(3L)).thenReturn(Optional.of(selfProv));
        assertThatThrownBy(
                        () -> svc.dispatchManual(11L, new ManualDispatchRequest(3L, "n"), "admin"))
                .isInstanceOf(SystemException.class);

        // Happy path 1: notifications == null, realtime == null, blank note -> trimOrNull returns
        // null
        ProviderProfile validProv =
                provider(4L, user(40L, "p4"), "Hà Nội", ProviderVerificationStatus.VERIFIED);
        when(providers.findById(4L)).thenReturn(Optional.of(validProv));
        when(missions.save(any(Mission.class))).thenAnswer(inv -> inv.getArgument(0));
        when(users.findByUsername("admin")).thenReturn(Optional.empty());
        when(missionMapper.toResponse(any(Mission.class))).thenReturn(mock(MissionResponse.class));

        assertThat(svc.dispatchManual(11L, new ManualDispatchRequest(4L, "   "), "admin"))
                .isNotNull();
        assertThat(mPending.getProviderResponseNote()).isNull();

        // Happy path 2: notifications provider present but getIfAvailable() returns null
        ReflectionTestUtils.setField(svc, "notifications", notificationProvider);
        when(notificationProvider.getIfAvailable()).thenReturn(null);
        svc.dispatchManual(11L, new ManualDispatchRequest(4L, "ok"), "admin");

        // Happy path 3: notification throws RuntimeException (swallowed) + realtime present + actor
        // found
        ReflectionTestUtils.setField(svc, "realtime", realtime);
        when(notificationProvider.getIfAvailable()).thenReturn(notificationService);
        doThrow(new RuntimeException("mail down"))
                .when(notificationService)
                .sendNotification(any(CreateNotificationRequest.class));
        when(users.findByUsername("admin")).thenReturn(Optional.of(user(1L, "admin")));

        svc.dispatchManual(11L, new ManualDispatchRequest(4L, "  manual  "), "admin");
        verify(realtime)
                .publishOrderUpdated(
                        eq(11L), eq("PENDING_CONFIRMATION"), any(), eq(10L), eq(40L), eq(null));
    }

    @Test
    void dispatch_dispatchAutoAndAutoNext_coversEmptyCandidatesCustomNoteAndQueue() {
        MarketplaceDispatchServiceImpl svc = buildDispatchService();

        Mission m = mission(30L, MissionStatus.PENDING_CONFIRMATION);
        m.setCustomer(user(10L, "cust"));
        when(missions.findById(30L)).thenReturn(Optional.of(m));

        // No eligible providers
        when(providers.findAll(any(HibernateSpecification.class))).thenReturn(List.of());
        assertThatThrownBy(() -> svc.dispatchAuto(30L, null, "admin"))
                .isInstanceOf(SystemException.class);

        // dispatchAutoNext with explicit missionId and non-blank note
        ProviderProfile prov =
                provider(5L, user(50L, "p5"), "Hà Nội", ProviderVerificationStatus.VERIFIED);
        when(providers.findAll(any(HibernateSpecification.class))).thenReturn(List.of(prov));
        when(uavs.findByProviderIdOrderByIdDesc(5L)).thenReturn(List.of());
        when(missions.findByIdForUpdate(30L)).thenReturn(Optional.of(m));
        when(providers.findById(5L)).thenReturn(Optional.of(prov));
        when(missions.save(any(Mission.class))).thenAnswer(inv -> inv.getArgument(0));
        when(users.findByUsername("admin")).thenReturn(Optional.empty());
        when(missionMapper.toResponse(any(Mission.class))).thenReturn(mock(MissionResponse.class));

        svc.dispatchAutoNext(new AutoDispatchRequest(30L, "  priority dispatch  "), "admin");
        assertThat(m.getProviderResponseNote()).isEqualTo("priority dispatch");

        // dispatchAutoNext with null missionId & empty queue -> conflict
        when(missions.findAll(any(HibernateSpecification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));
        assertThatThrownBy(() -> svc.dispatchAutoNext(new AutoDispatchRequest(null, "n"), "admin"))
                .isInstanceOf(SystemException.class);

        // dispatchAutoNext with null request & non-empty queue -> dispatches oldest with autoNote
        when(missions.findAll(any(HibernateSpecification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(m)));
        svc.dispatchAutoNext(null, "admin");
        assertThat(m.getProviderResponseNote()).startsWith("Giao tự động");
    }

    @Test
    void dispatch_getStats_coversAllMissionBucketsAndInvoiceFeeFallback() {
        MarketplaceDispatchServiceImpl svc = buildDispatchService();

        Mission mPendingDispatch = mission(1L, MissionStatus.PENDING_CONFIRMATION);
        mPendingDispatch.setProviderResponseStatus(ProviderOrderStatus.PENDING_DISPATCH);
        Mission mDraftOther = mission(2L, MissionStatus.DRAFT);
        mDraftOther.setProviderResponseStatus(ProviderOrderStatus.PENDING_PROVIDER);
        Mission mScheduled = mission(3L, MissionStatus.CONFIRMED);
        Mission mInFlight = mission(4L, MissionStatus.IN_PROGRESS);
        Mission mCompleted1 = mission(5L, MissionStatus.COMPLETED);
        mCompleted1.setQuotedSubtotalVnd(BigDecimal.valueOf(2_000_000));
        Mission mCompleted2 = mission(6L, MissionStatus.COMPLETED);
        mCompleted2.setQuotedSubtotalVnd(null);
        Mission mCancelled = mission(7L, MissionStatus.CANCELLED);

        when(missions.findAll())
                .thenReturn(
                        List.of(
                                mPendingDispatch,
                                mDraftOther,
                                mScheduled,
                                mInFlight,
                                mCompleted1,
                                mCompleted2,
                                mCancelled));
        when(reviews.count()).thenReturn(2L);
        when(providers.count(any(HibernateSpecification.class))).thenReturn(3L, 1L);
        when(listings.count(any(HibernateSpecification.class))).thenReturn(5L, 2L);

        // Case 1: no PAID invoices with fee -> fallback 10% of illustrativeGross
        Invoice invPending =
                new Invoice(
                        "INV-1",
                        user(1L, "u"),
                        mCompleted1,
                        null,
                        BigDecimal.valueOf(2_000_000),
                        LocalDateTime.now(),
                        null);
        invPending.setStatus(InvoiceStatus.PENDING);
        when(invoices.findAll()).thenReturn(List.of(invPending));

        MarketplaceAdminStatsResponse statsFallback = svc.getStats();
        assertThat(statsFallback.totalOrders()).isEqualTo(7);
        assertThat(statsFallback.pendingDispatchCount()).isEqualTo(1);
        assertThat(statsFallback.pendingProviderCount()).isEqualTo(1);
        assertThat(statsFallback.scheduledCount()).isEqualTo(1);
        assertThat(statsFallback.inFlightCount()).isEqualTo(1);
        assertThat(statsFallback.deliveredCount()).isEqualTo(2);
        assertThat(statsFallback.cancelledCount()).isEqualTo(1);
        assertThat(statsFallback.illustrativeGrossRevenueVnd()).isEqualByComparingTo("2000000");
        assertThat(statsFallback.illustrativePlatformFeeVnd()).isEqualByComparingTo("200000");

        // Case 2: PAID invoice with explicit platformFeeVnd
        Invoice invPaid =
                new Invoice(
                        "INV-2",
                        user(1L, "u"),
                        mCompleted1,
                        null,
                        BigDecimal.valueOf(2_000_000),
                        LocalDateTime.now(),
                        null);
        invPaid.setStatus(InvoiceStatus.PAID);
        invPaid.setPlatformFeeVnd(BigDecimal.valueOf(350_000));
        when(invoices.findAll()).thenReturn(List.of(invPaid));

        MarketplaceAdminStatsResponse statsPaid = svc.getStats();
        assertThat(statsPaid.illustrativePlatformFeeVnd()).isEqualByComparingTo("350000");
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private MarketplaceDispatchServiceImpl buildDispatchService() {
        return new MarketplaceDispatchServiceImpl(
                missions,
                missionEvents,
                reviews,
                providers,
                listings,
                uavs,
                invoices,
                users,
                audit,
                missionMapper);
    }

    private static AppUser user(Long id, String username) {
        AppUser u = new AppUser();
        u.setId(id);
        u.setUsername(username);
        u.setFullName(username);
        return u;
    }

    private static Mission mission(Long id, MissionStatus status) {
        Mission m = new Mission();
        m.setId(id);
        m.setCode("MSN-" + id);
        m.setTitle("Mission " + id);
        m.setStatus(status);
        return m;
    }

    private static ProviderProfile provider(
            Long id, AppUser u, String province, ProviderVerificationStatus status) {
        ProviderProfile p = new ProviderProfile();
        p.setId(id);
        p.setUser(u);
        p.setDisplayName("Provider " + id);
        p.setProvince(province);
        p.setVerificationStatus(status);
        return p;
    }

    private static SimulationStateResponse simState(
            Long missionId,
            Long uavId,
            boolean finished,
            double elapsedSeconds,
            int nextWaypoint,
            int waypointCount,
            SimulationStateResponse.Link link,
            List<List<Double>> waypoints,
            List<List<Double>> track) {
        return new SimulationStateResponse(
                1L,
                uavId,
                "UAV-" + uavId,
                missionId,
                "MSN-" + missionId,
                finished ? SimFlightMode.LANDED : SimFlightMode.MISSION,
                finished,
                LocalDateTime.now(),
                elapsedSeconds,
                21.03,
                105.85,
                55.0,
                9.5,
                180.0,
                84.0,
                "FIXED",
                16,
                0,
                false,
                nextWaypoint,
                waypointCount,
                300.0,
                120.0,
                List.of(21.03, 105.85),
                waypoints,
                track,
                null,
                link,
                List.of());
    }
}
