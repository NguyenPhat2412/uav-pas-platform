package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMissionBidDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IProviderPilotDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dto.request.MissionCreateRequest;
import com.uav.platform.dto.request.ProviderOrderActionRequest;
import com.uav.platform.dto.request.ProviderOrderCompleteRequest;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.MarketplaceListing;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionBid;
import com.uav.platform.entity.MissionEvent;
import com.uav.platform.entity.ProviderPilot;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.Uav;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.enums.ListingModerationStatus;
import com.uav.platform.enums.MissionBidStatus;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.PricingModel;
import com.uav.platform.enums.ProviderOrderStatus;
import com.uav.platform.enums.ProviderPilotStatus;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.enums.UavStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MarketplaceMapper;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.MissionLifecycleService;
import com.uav.platform.service.MissionResourceService;
import com.uav.platform.service.SimulationService;
import com.uav.platform.service.SystemConfigService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.core.Authentication;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** Marketplace provider order rules: start gates, respond window, completion, RFQ losers. */
class MarketplaceOrderSafetyRulesTest {

    private IProviderProfileDao providers;
    private IUavDao uavs;
    private IMissionDao missions;
    private IMissionEventDao missionEvents;
    private IInvoiceDao invoices;
    private MissionResourceService resources;
    private MarketplaceEscrowService escrow;
    private SystemConfigService systemConfig;
    private MissionMapper missionMapper;
    private IProviderPilotDao pilots;
    private SimulationService simulation;
    private MissionLifecycleService lifecycle;
    private ProviderOrderExecutionOperations ops;
    private final List<String> notified = new ArrayList<>();
    private final ProviderOrderExecutionOperations.UserNotifier notifier =
            (target, title, content, type, refType, refId) ->
                    notified.add(target == null ? null : target.getUsername());

    private AppUser owner;
    private ProviderProfile provider;
    private Mission mission;

    @BeforeEach
    void setUp() {
        providers = mock(IProviderProfileDao.class);
        uavs = mock(IUavDao.class);
        missions = mock(IMissionDao.class);
        missionEvents = mock(IMissionEventDao.class);
        invoices = mock(IInvoiceDao.class);
        resources = mock(MissionResourceService.class);
        escrow = mock(MarketplaceEscrowService.class);
        systemConfig = mock(SystemConfigService.class);
        missionMapper = mock(MissionMapper.class);
        pilots = mock(IProviderPilotDao.class);
        simulation = mock(SimulationService.class);
        lifecycle = mock(MissionLifecycleService.class);
        when(systemConfig.valueOrDefault(anyString(), anyString()))
                .thenAnswer(inv -> inv.getArgument(1));
        when(missions.save(any(Mission.class))).thenAnswer(inv -> inv.getArgument(0));
        ops =
                new ProviderOrderExecutionOperations(
                        providers,
                        uavs,
                        missions,
                        missionEvents,
                        invoices,
                        resources,
                        escrow,
                        systemConfig,
                        missionMapper,
                        pilots,
                        simulation,
                        null,
                        lifecycle);

        owner = new AppUser();
        owner.setId(1L);
        owner.setUsername("owner");
        AppUser customer = new AppUser();
        customer.setId(3L);
        customer.setUsername("cust");
        provider = new ProviderProfile();
        provider.setId(10L);
        provider.setUser(owner);
        provider.setVerificationStatus(ProviderVerificationStatus.VERIFIED);
        mission = new Mission();
        mission.setId(100L);
        mission.setCode("MIS-100");
        mission.setProvider(provider);
        mission.setCustomer(customer);
        mission.setOperator(owner);
        mission.setOperatorAccepted(true);
    }

    private Uav uav(UavStatus status) {
        Uav uav = new Uav("M350", "S-1", "DJI");
        uav.setId(6L);
        uav.setProvider(provider);
        uav.setStatus(status);
        return uav;
    }

    private SystemException conflict(Runnable call) {
        return assertThrows(SystemException.class, call::run);
    }

    // ---- Bug 1 + 4: start gates and simulation flag ----

    @Test
    void startOrderRunsOperationsStartGatesBeforeTouchingTheUav() {
        mission.setStatus(MissionStatus.READY);
        Uav uav = uav(UavStatus.AVAILABLE);
        mission.setUav(uav);
        when(lifecycle.requireStartGates(mission))
                .thenThrow(SystemException.conflict("MISSION_WEATHER_UNSAFE"));

        conflict(() -> ops.startOrder(provider, mission, "owner", notifier, (m, g) -> {}));

        assertEquals(MissionStatus.READY, mission.getStatus());
        assertEquals(UavStatus.AVAILABLE, uav.getStatus());
        verify(resources, never()).lockUav(any());
        verify(missions, never()).save(any());
    }

    @Test
    void startOrderDoesNotSimulateByDefaultAndRecordsWeatherNote() {
        mission.setStatus(MissionStatus.READY);
        Uav uav = uav(UavStatus.AVAILABLE);
        mission.setUav(uav);
        when(resources.lockUav(6L)).thenReturn(uav);
        when(lifecycle.requireStartGates(mission)).thenReturn("weather GO");

        ops.startOrder(provider, mission, "owner", notifier, (m, g) -> {});

        assertEquals(MissionStatus.IN_PROGRESS, mission.getStatus());
        assertEquals(UavStatus.IN_USE, uav.getStatus());
        verify(simulation, never()).rehearseMission(any(), any(), any(), any(), any());
        ArgumentCaptor<MissionEvent> event = ArgumentCaptor.forClass(MissionEvent.class);
        verify(missionEvents).save(event.capture());
        assertEquals("Đội bay bắt đầu triển khai chuyến bay", event.getValue().getDescription());
        assertEquals("weather GO", event.getValue().getMetadata());
    }

    @Test
    void startOrderRehearsesOnlyWhenSimulateOnStartIsEnabled() {
        mission.setStatus(MissionStatus.READY);
        Uav uav = uav(UavStatus.AVAILABLE);
        mission.setUav(uav);
        when(resources.lockUav(6L)).thenReturn(uav);
        when(systemConfig.valueOrDefault(eq("marketplace.simulate_on_start"), anyString()))
                .thenReturn("true");

        ops.startOrder(provider, mission, "owner", notifier, (m, g) -> {});

        verify(simulation).rehearseMission(100L, 3.2, 115.0, 2.5, "owner");
        ArgumentCaptor<MissionEvent> event = ArgumentCaptor.forClass(MissionEvent.class);
        verify(missionEvents).save(event.capture());
        // The rehearsal is internal; the customer timeline never labels a real order as simulated.
        assertEquals("Đội bay bắt đầu triển khai chuyến bay", event.getValue().getDescription());
    }

    // ---- Bug 2: respond only while pending, decline accepted only before flight ----

    @Test
    void respondRejectedOnceProviderAlreadyResponded() {
        mission.setStatus(MissionStatus.READY);
        mission.setProviderResponseStatus(ProviderOrderStatus.ACCEPTED);
        SystemException accept =
                conflict(
                        () ->
                                ops.respondToOrder(
                                        provider,
                                        mission,
                                        new ProviderOrderActionRequest(true, null, "again"),
                                        notifier,
                                        (m, g) -> {}));
        assertEquals("ORDER_ALREADY_RESPONDED", accept.getCode());

        mission.setStatus(MissionStatus.IN_PROGRESS);
        SystemException midFlight =
                conflict(
                        () ->
                                ops.respondToOrder(
                                        provider,
                                        mission,
                                        new ProviderOrderActionRequest(false, null, "bail"),
                                        notifier,
                                        (m, g) -> {}));
        assertEquals("ORDER_ALREADY_RESPONDED", midFlight.getCode());
        assertSame(provider, mission.getProvider());
    }

    @Test
    void declineOfFundedOrderNeedsSupport() {
        mission.setStatus(MissionStatus.READY);
        mission.setProviderResponseStatus(ProviderOrderStatus.ACCEPTED);
        when(invoices.existsByMissionIdAndStatusIn(100L, List.of(InvoiceStatus.PAID)))
                .thenReturn(true);

        SystemException ex =
                conflict(
                        () ->
                                ops.respondToOrder(
                                        provider,
                                        mission,
                                        new ProviderOrderActionRequest(false, null, "no"),
                                        notifier,
                                        (m, g) -> {}));

        assertEquals("ORDER_FUNDED_CONTACT_SUPPORT", ex.getCode());
        assertSame(provider, mission.getProvider());
        verify(escrow, never()).onMissionCancelledOrFailed(any(), any());
    }

    @Test
    void declineOfAcceptedOrderBeforeFlightReleasesResourcesAndUnpaidInvoice() {
        mission.setStatus(MissionStatus.READY);
        mission.setProviderResponseStatus(ProviderOrderStatus.ACCEPTED);
        Uav uav = uav(UavStatus.IN_USE);
        mission.setUav(uav);
        ProviderPilot pilot = new ProviderPilot();
        pilot.setPilotStatus(ProviderPilotStatus.IN_FLIGHT);
        when(pilots.findByPilotUserIdAndDeletedFalse(1L)).thenReturn(List.of(pilot));
        when(invoices.existsByMissionIdAndStatusIn(100L, List.of(InvoiceStatus.PENDING)))
                .thenReturn(true);

        ops.respondToOrder(
                provider,
                mission,
                new ProviderOrderActionRequest(false, null, "Hỏng máy"),
                notifier,
                (m, g) -> {});

        verify(escrow).onMissionCancelledOrFailed(eq(100L), anyString());
        assertEquals(UavStatus.AVAILABLE, uav.getStatus());
        assertEquals(ProviderPilotStatus.AVAILABLE, pilot.getPilotStatus());
        assertNull(mission.getProvider());
        assertNull(mission.getUav());
        assertEquals(ProviderOrderStatus.PENDING_DISPATCH, mission.getProviderResponseStatus());
        assertEquals(MissionStatus.PENDING_CONFIRMATION, mission.getStatus());
        assertEquals("NOT_REQUESTED", mission.getBillingStatus());
    }

    @Test
    void declineWhilePendingProviderKeepsUavOfOtherFlightBusy() {
        mission.setStatus(MissionStatus.PENDING_CONFIRMATION);
        mission.setProviderResponseStatus(ProviderOrderStatus.PENDING_PROVIDER);
        Uav uav = uav(UavStatus.IN_USE);
        mission.setUav(uav);

        ops.respondToOrder(
                provider,
                mission,
                new ProviderOrderActionRequest(false, null, "Bận"),
                notifier,
                (m, g) -> {});

        assertEquals(UavStatus.IN_USE, uav.getStatus());
        verify(escrow, never()).onMissionCancelledOrFailed(any(), any());
        assertEquals(ProviderOrderStatus.PENDING_DISPATCH, mission.getProviderResponseStatus());
    }

    // ---- Bug 3 + 10: completion only from IN_PROGRESS, bookingCount on completion ----

    @Test
    void completeOnlyFromInProgressAndCountsTheBooking() {
        MarketplaceListing listing = new MarketplaceListing();
        listing.setBookingCount(4);
        mission.setListing(listing);
        provider.setCompletedMissionsCount(0);
        ProviderOrderCompleteRequest request = new ProviderOrderCompleteRequest("Xong", "Tốt");

        for (MissionStatus notFlown : List.of(MissionStatus.CONFIRMED, MissionStatus.READY)) {
            mission.setStatus(notFlown);
            SystemException ex =
                    conflict(
                            () ->
                                    ops.completeOrder(
                                            provider,
                                            mission,
                                            request,
                                            "owner",
                                            notifier,
                                            (m, g) -> {}));
            assertEquals("ORDER_CANNOT_COMPLETE", ex.getCode());
        }
        assertEquals(4, listing.getBookingCount());

        mission.setStatus(MissionStatus.IN_PROGRESS);
        ops.completeOrder(provider, mission, request, "owner", notifier, (m, g) -> {});
        assertEquals(MissionStatus.COMPLETED, mission.getStatus());
        assertEquals(5, listing.getBookingCount());
    }

    @Test
    void creatingAListingBookingNoLongerCountsIt() {
        MarketplaceListing listing = new MarketplaceListing();
        listing.setModerationStatus(ListingModerationStatus.PUBLISHED);
        listing.setProvider(provider);
        listing.setPricingModel(PricingModel.PER_HOUR);
        listing.setBasePriceVnd(new BigDecimal("100000"));
        listing.setBookingCount(7);
        AppUser customer = mission.getCustomer();
        MissionCreateRequest request = mock(MissionCreateRequest.class);
        when(request.bookingUnits()).thenReturn(new BigDecimal("2"));

        MissionLifecycleOperations.applyListingBooking(new Mission(), listing, request, customer);

        assertEquals(7, listing.getBookingCount());
    }

    // ---- #75: booking location must be inside Vietnam ----

    @Test
    void listingBookingRejectsCoordinatesOutsideVietnam() {
        MarketplaceListing listing = new MarketplaceListing();
        listing.setModerationStatus(ListingModerationStatus.PUBLISHED);
        listing.setProvider(provider);
        listing.setBasePriceVnd(new BigDecimal("100000"));
        MissionCreateRequest request = mock(MissionCreateRequest.class);
        when(request.latitude()).thenReturn(BigDecimal.ZERO);
        when(request.longitude()).thenReturn(BigDecimal.ZERO);

        SystemException ex =
                assertThrows(
                        SystemException.class,
                        () ->
                                MissionLifecycleOperations.applyListingBooking(
                                        new Mission(), listing, request, mission.getCustomer()));
        assertEquals("LOCATION_OUTSIDE_SERVICE_COUNTRY", ex.getCode());
        assertEquals("latitude", ex.getField());

        // Bangkok (lng 100.5) is outside too; Hà Nội and Cà Mau are inside.
        when(request.latitude()).thenReturn(new BigDecimal("13.75"));
        when(request.longitude()).thenReturn(new BigDecimal("100.50"));
        assertThrows(
                SystemException.class,
                () ->
                        MissionLifecycleOperations.applyListingBooking(
                                new Mission(), listing, request, mission.getCustomer()));
        when(request.latitude()).thenReturn(new BigDecimal("21.0285"));
        when(request.longitude()).thenReturn(new BigDecimal("105.8542"));
        assertDoesNotThrow(
                () ->
                        MissionLifecycleOperations.applyListingBooking(
                                new Mission(), listing, request, mission.getCustomer()));
        when(request.latitude()).thenReturn(new BigDecimal("9.1769"));
        when(request.longitude()).thenReturn(new BigDecimal("105.1524"));
        assertDoesNotThrow(
                () ->
                        MissionLifecycleOperations.applyListingBooking(
                                new Mission(), listing, request, mission.getCustomer()));
    }

    // ---- Bug 15: RFQ losers are told ----

    @Test
    void acceptingABidNotifiesRejectedBidders() {
        IMissionBidDao bids = mock(IMissionBidDao.class);
        MissionAccessService access = mock(MissionAccessService.class);
        ProviderRfqBiddingOperations rfq =
                new ProviderRfqBiddingOperations(
                        providers,
                        bids,
                        missions,
                        missionEvents,
                        access,
                        escrow,
                        systemConfig,
                        mock(MarketplaceMapper.class),
                        missionMapper);
        Authentication auth = mock(Authentication.class);
        when(auth.getName()).thenReturn("cust");
        mission.setStatus(MissionStatus.PENDING_CONFIRMATION);
        mission.setProviderResponseStatus(ProviderOrderStatus.OPEN_RFQ);
        when(access.accessibleForUpdate(100L, auth)).thenReturn(mission);

        AppUser loserUser = new AppUser();
        loserUser.setId(9L);
        loserUser.setUsername("loser");
        ProviderProfile loser = new ProviderProfile();
        loser.setId(11L);
        loser.setUser(loserUser);
        MissionBid win = new MissionBid();
        win.setId(71L);
        win.setMission(mission);
        win.setProvider(provider);
        win.setStatus(MissionBidStatus.PENDING);
        win.setProposedPriceVnd(new BigDecimal("300000"));
        MissionBid lose = new MissionBid();
        lose.setId(72L);
        lose.setMission(mission);
        lose.setProvider(loser);
        lose.setStatus(MissionBidStatus.PENDING);
        when(bids.findById(71L)).thenReturn(Optional.of(win));
        when(bids.findByMissionIdOrderByProposedPriceVndAscCreatedAtAsc(100L))
                .thenReturn(List.of(win, lose));

        rfq.acceptMissionBid(100L, 71L, auth, notifier);

        assertEquals(MissionBidStatus.REJECTED, lose.getStatus());
        assertEquals(List.of("owner", "loser"), notified);
    }

    // ---- Bug 16: drafts are not orders ----

    @Test
    void draftMissionCannotBeRespondedToAndIsHiddenFromProviderOrders() {
        mission.setStatus(MissionStatus.DRAFT);
        mission.setProviderResponseStatus(ProviderOrderStatus.PENDING_PROVIDER);
        SystemException ex =
                conflict(
                        () ->
                                ops.respondToOrder(
                                        provider,
                                        mission,
                                        new ProviderOrderActionRequest(true, null, "ok"),
                                        notifier,
                                        (m, g) -> {}));
        assertEquals("ORDER_NOT_SUBMITTED", ex.getCode());

        Mission submitted = new Mission();
        submitted.setStatus(MissionStatus.PENDING_CONFIRMATION);
        when(missions.findByProviderIdOrderByCreatedAtDesc(10L))
                .thenReturn(List.of(mission, submitted));
        when(missionMapper.toResponse(any(Mission.class)))
                .thenReturn(mock(com.uav.platform.dto.response.MissionResponse.class));
        assertEquals(1, ops.listMyOrders(provider, "owner").size());
    }

    // ---- Bug 17: pick a pilot on accept ----

    @Test
    void acceptWithPilotUsesThatPilotAsOperator() {
        mission.setStatus(MissionStatus.PENDING_CONFIRMATION);
        mission.setProviderResponseStatus(ProviderOrderStatus.PENDING_PROVIDER);
        mission.setOperator(null);
        AppUser pilotUser = new AppUser();
        pilotUser.setId(2L);
        pilotUser.setUsername("pilot");
        ProviderPilot pilot = new ProviderPilot();
        pilot.setPilotUser(pilotUser);
        when(pilots.findByIdAndProviderIdAndDeletedFalse(40L, 10L)).thenReturn(Optional.of(pilot));
        when(resources.lockOperator(2L)).thenReturn(pilotUser);

        ops.respondToOrder(
                provider,
                mission,
                new ProviderOrderActionRequest(true, null, "ok", null, 40L),
                notifier,
                (m, g) -> {});

        assertSame(pilotUser, mission.getOperator());
        assertEquals(ProviderOrderStatus.ACCEPTED, mission.getProviderResponseStatus());
        verify(resources, never()).lockOperator(1L);
    }

    @Test
    void acceptRejectsBusyPilotAndExplainsBusyOwner() {
        mission.setStatus(MissionStatus.PENDING_CONFIRMATION);
        mission.setProviderResponseStatus(ProviderOrderStatus.PENDING_PROVIDER);
        mission.setOperator(null);
        ProviderPilot flying = new ProviderPilot();
        flying.setPilotUser(owner);
        flying.setPilotStatus(ProviderPilotStatus.IN_FLIGHT);
        when(pilots.findByIdAndProviderIdAndDeletedFalse(41L, 10L)).thenReturn(Optional.of(flying));
        SystemException busyPilot =
                conflict(
                        () ->
                                ops.respondToOrder(
                                        provider,
                                        mission,
                                        new ProviderOrderActionRequest(true, null, "ok", null, 41L),
                                        notifier,
                                        (m, g) -> {}));
        assertEquals("PILOT_NOT_AVAILABLE", busyPilot.getCode());

        when(resources.lockOperator(1L)).thenReturn(owner);
        doThrow(SystemException.conflict("Kỹ sư đã được phân công", "OPERATOR_TIME_CONFLICT"))
                .when(resources)
                .requireOperatorFreeFor(owner, mission);
        SystemException busyOwner =
                conflict(
                        () ->
                                ops.respondToOrder(
                                        provider,
                                        mission,
                                        new ProviderOrderActionRequest(true, null, "ok"),
                                        notifier,
                                        (m, g) -> {}));
        assertEquals("OPERATOR_TIME_CONFLICT", busyOwner.getCode());
        assertTrue(busyOwner.getMessage().contains("chọn một kỹ sư khác"));
        assertEquals("pilotId", busyOwner.getField());
    }

    // ---- Bug 20: hidden (unverified) listings cannot be booked by id ----

    @Test
    void listingOfUnverifiedProviderCannotBeBooked() {
        MarketplaceListing listing = new MarketplaceListing();
        listing.setModerationStatus(ListingModerationStatus.PUBLISHED);
        listing.setProvider(provider);
        provider.setVerificationStatus(ProviderVerificationStatus.SUSPENDED);
        SystemException ex =
                assertThrows(
                        SystemException.class,
                        () ->
                                MissionLifecycleOperations.applyListingBooking(
                                        new Mission(),
                                        listing,
                                        mock(MissionCreateRequest.class),
                                        mission.getCustomer()));
        assertEquals("LISTING_NOT_PUBLISHED", ex.getCode());
    }
}
