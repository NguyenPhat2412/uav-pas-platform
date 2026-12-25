package com.uav.platform.service.impl;

import com.uav.platform.common.util.OrderStatusGroups;
import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IProviderPilotDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dto.request.ProviderOrderActionRequest;
import com.uav.platform.dto.request.ProviderOrderCompleteRequest;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionEvent;
import com.uav.platform.entity.ProviderPilot;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.Uav;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.enums.MissionEventType;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.ProviderOrderStatus;
import com.uav.platform.enums.ProviderPilotStatus;
import com.uav.platform.enums.UavStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.MissionLifecycleService;
import com.uav.platform.service.MissionResourceService;
import com.uav.platform.service.SimulationService;
import com.uav.platform.service.SystemConfigService;
import com.uav.platform.transport.RealtimeEventBroadcaster;

import lombok.extern.slf4j.Slf4j;

import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.function.BiConsumer;

/**
 * Provider order execution (list, accept/decline, start, complete) use-cases extracted from {@link
 * MarketplaceProviderServiceImpl}.
 */
@Slf4j
final class ProviderOrderExecutionOperations {

    @FunctionalInterface
    interface UserNotifier {
        void notify(
                AppUser target,
                String title,
                String content,
                NotificationType type,
                String referenceType,
                Long referenceId);
    }

    private final IProviderProfileDao providers;
    private final IUavDao uavs;
    private final IMissionDao missions;
    private final IMissionEventDao missionEvents;
    private final IInvoiceDao invoices;
    private final MissionResourceService resources;
    private final MarketplaceEscrowService escrowService;
    private final SystemConfigService systemConfig;
    private final MissionMapper missionMapper;
    private final IProviderPilotDao pilots;
    private final SimulationService simulationService;
    private final RealtimeEventBroadcaster realtime;

    /** Owns the operations start gates (window, airspace/permit, weather); null only in tests. */
    private final MissionLifecycleService missionLifecycle;

    ProviderOrderExecutionOperations(
            IProviderProfileDao providers,
            IUavDao uavs,
            IMissionDao missions,
            IMissionEventDao missionEvents,
            IInvoiceDao invoices,
            MissionResourceService resources,
            MarketplaceEscrowService escrowService,
            SystemConfigService systemConfig,
            MissionMapper missionMapper,
            IProviderPilotDao pilots,
            SimulationService simulationService,
            RealtimeEventBroadcaster realtime,
            MissionLifecycleService missionLifecycle) {
        this.providers = providers;
        this.uavs = uavs;
        this.missions = missions;
        this.missionEvents = missionEvents;
        this.invoices = invoices;
        this.resources = resources;
        this.escrowService = escrowService;
        this.systemConfig = systemConfig;
        this.missionMapper = missionMapper;
        this.pilots = pilots;
        this.simulationService = simulationService;
        this.realtime = realtime;
        this.missionLifecycle = missionLifecycle;
    }

    List<MissionResponse> listMyOrders(ProviderProfile provider, String username) {
        if (provider == null) return List.of();
        boolean isOwner = MarketplaceProviderOperations.isFleetOwner(provider, username);
        return missions.findByProviderIdOrderByCreatedAtDesc(provider.getId()).stream()
                // A DRAFT is the customer's unsent cart, not an order for the provider yet.
                .filter(m -> m.getStatus() != MissionStatus.DRAFT)
                .filter(
                        m ->
                                isOwner
                                        || (m.getOperator() != null
                                                && username.equalsIgnoreCase(
                                                        m.getOperator().getUsername())))
                .map(missionMapper::toResponse)
                .toList();
    }

    MissionResponse respondToOrder(
            ProviderProfile provider,
            Mission mission,
            ProviderOrderActionRequest request,
            UserNotifier notifier,
            BiConsumer<Mission, String> publishOrderUpdated) {
        MarketplaceProviderOperations.validateRespondRequest(mission, request);
        if (!request.accept()) {
            releaseDeclinedOrderFunding(mission);
        }

        MissionStatus previous = mission.getStatus();
        mission.setProviderResponseNote(request.effectiveNote());
        mission.setProviderRespondedAt(LocalDateTime.now());

        if (request.accept()) {
            if (request.uavId() != null) {
                Uav uav = resources.lockUav(request.uavId());
                MarketplaceProviderOperations.validateProviderUav(uav, provider);
                resources.requireUavFreeFor(uav, mission);
                mission.setUav(uav);
            }
            if (request.pilotId() != null) {
                mission.setOperator(
                        lockFreeOperator(
                                requireAvailablePilotUser(provider, request.pilotId()),
                                mission,
                                false));
            } else if (mission.getOperator() == null) {
                mission.setOperator(lockFreeOperator(provider.getUser(), mission, true));
            }
            // Without a drone the owner is only a placeholder operator until the order is assigned.
            resources.requireFlightCredentials(
                    mission,
                    mission.getUav(),
                    request.pilotId() != null || mission.getUav() != null
                            ? mission.getOperator()
                            : null,
                    MarketplaceProviderOperations.flightDate(mission));
            mission.setOperatorAccepted(true);
            mission.setProviderResponseStatus(ProviderOrderStatus.ACCEPTED);
            mission.setStatus(
                    mission.getUav() != null ? MissionStatus.READY : MissionStatus.CONFIRMED);
            Mission saved = missions.save(mission);
            escrowService.issueOrSyncEscrowInvoiceForMission(saved.getId());
            missionEvents.save(
                    new MissionEvent(
                            saved,
                            MissionEventType.OPERATOR_ACCEPTED,
                            provider.getUser(),
                            previous,
                            saved.getStatus(),
                            "Đội bay đã xác nhận tiếp nhận đơn",
                            mission.getProviderResponseNote()));
            notifier.notify(
                    saved.getCustomer(),
                    "Đơn " + saved.getCode() + " đã được xác nhận lịch bay",
                    "Đội bay đối tác đã xác nhận tiếp nhận đơn dịch vụ của bạn.",
                    NotificationType.MISSION_STATUS_CHANGED,
                    "MISSION",
                    saved.getId());
            publishOrderUpdated.accept(saved, OrderStatusGroups.SCHEDULED);
            return missionMapper.toResponse(saved);
        }

        if (mission.getProviderResponseStatus() == ProviderOrderStatus.ACCEPTED) {
            releaseDeclinedOrderResources(mission);
        }
        MarketplaceProviderOperations.resetDeclinedOrder(mission);
        Mission saved = missions.save(mission);
        missionEvents.save(
                new MissionEvent(
                        saved,
                        MissionEventType.REJECTED,
                        provider.getUser(),
                        previous,
                        MissionStatus.PENDING_CONFIRMATION,
                        "Đội bay từ chối nhận đơn — chuyển lại hàng đợi điều phối nền tảng",
                        mission.getProviderResponseNote()));
        if (realtime != null) {
            realtime.publishOrderUpdated(
                    saved.getId(),
                    saved.getStatus().name(),
                    OrderStatusGroups.PENDING,
                    saved.getCustomer() != null ? saved.getCustomer().getId() : null,
                    provider.getUser() != null ? provider.getUser().getId() : null,
                    null);
        }
        return missionMapper.toResponse(saved);
    }

    MissionResponse startOrder(
            ProviderProfile provider,
            Mission mission,
            String username,
            UserNotifier notifier,
            BiConsumer<Mission, String> publishOrderUpdated) {
        if (mission.getStatus() != MissionStatus.CONFIRMED
                && mission.getStatus() != MissionStatus.RESOURCE_RESERVED
                && mission.getStatus() != MissionStatus.READY) {
            throw SystemException.conflict(
                    "Đơn hàng phải được Xác nhận trước khi bắt đầu thực hiện.",
                    "ORDER_NOT_CONFIRM_READY");
        }
        if (SystemConfigurationOperations.boolOrDefault(
                        systemConfig, "marketplace.require_escrow_before_start", false)
                && mission.getQuotedSubtotalVnd() != null
                && mission.getQuotedSubtotalVnd().signum() > 0
                && !invoices.existsByMissionIdAndStatusIn(
                        mission.getId(), List.of(InvoiceStatus.PAID))) {
            throw SystemException.conflict(
                    "Khách hàng cần hoàn tất nạp tiền tạm giữ (Escrow) trước khi đối tác bắt đầu thực hiện đơn hàng.",
                    "ESCROW_FUNDING_REQUIRED");
        }
        String weatherNote =
                missionLifecycle == null ? null : missionLifecycle.requireStartGates(mission);
        Uav uav = lockUavForStart(provider, mission);
        resources.requireFlightCredentials(mission, uav, mission.getOperator(), LocalDate.now());
        uav.setStatus(UavStatus.IN_USE);
        uavs.save(uav);
        mission.setUav(uav);
        updatePilotStatus(mission, ProviderPilotStatus.IN_FLIGHT);

        MissionStatus previous = mission.getStatus();
        mission.setStatus(MissionStatus.IN_PROGRESS);
        Mission saved = missions.save(mission);

        boolean simulate =
                simulationService != null
                        && SystemConfigurationOperations.boolOrDefault(
                                systemConfig, "marketplace.simulate_on_start", false);
        if (simulate) {
            Long startedMissionId = saved.getId();
            runBestEffortAfterCommit(
                    () -> {
                        try {
                            simulationService.rehearseMission(
                                    startedMissionId, 3.2, 115.0, 2.5, username);
                        } catch (RuntimeException ex) {
                            log.debug(
                                    "Skipping best-effort simulation rehearsal for missionId={}: {}",
                                    startedMissionId,
                                    ex.getMessage());
                        }
                    });
        }

        missionEvents.save(
                new MissionEvent(
                        saved,
                        MissionEventType.STATUS_CHANGED,
                        provider.getUser(),
                        previous,
                        MissionStatus.IN_PROGRESS,
                        // Customer-visible timeline: a real order is never labelled as simulated.
                        "Đội bay bắt đầu triển khai chuyến bay",
                        weatherNote));
        notifier.notify(
                saved.getCustomer(),
                "Đơn " + saved.getCode() + " đang bay",
                "Chuyến bay của đơn hàng đã khởi hành — bạn có thể theo dõi trực tiếp trên bản đồ.",
                NotificationType.MISSION_STATUS_CHANGED,
                "MISSION",
                saved.getId());
        publishOrderUpdated.accept(saved, OrderStatusGroups.IN_FLIGHT);
        return missionMapper.toResponse(saved);
    }

    MissionResponse completeOrder(
            ProviderProfile provider,
            Mission mission,
            ProviderOrderCompleteRequest request,
            String username,
            UserNotifier notifier,
            BiConsumer<Mission, String> publishOrderUpdated) {
        MarketplaceProviderOperations.validateCompleteOrder(mission, request);
        if (mission.getUav() != null) {
            Uav uav = mission.getUav();
            // Run stop() after commit so a @Transactional(REQUIRED) exception cannot mark the
            // completion transaction rollback-only.
            if (simulationService != null
                    && simulationService.list().stream()
                            .anyMatch(s -> uav.getId().equals(s.uavId()))) {
                Long uavIdToStop = uav.getId();
                runBestEffortAfterCommit(
                        () -> {
                            try {
                                simulationService.stop(uavIdToStop, username);
                            } catch (RuntimeException ex) {
                                log.debug(
                                        "Simulation stop ignored for uavId={}: {}",
                                        uavIdToStop,
                                        ex.getMessage());
                            }
                        });
            }
        }
        if (resources != null) {
            resources.releaseResources(mission, username);
        }
        if (mission.getUav() != null
                && mission.getUav().getStatus() == UavStatus.IN_USE
                && !missions.existsByUavIdAndIdNotAndStatus(
                        mission.getUav().getId(), mission.getId(), MissionStatus.IN_PROGRESS)) {
            mission.getUav().setStatus(UavStatus.AVAILABLE);
            uavs.save(mission.getUav());
        }
        updatePilotStatus(mission, ProviderPilotStatus.AVAILABLE);
        MissionStatus previous = mission.getStatus();
        mission.setStatus(MissionStatus.COMPLETED);
        MissionOperations.endOneOffSubscription(mission);
        mission.setCompletedAt(LocalDateTime.now());
        MissionLifecycleOperations.countCompletedBooking(mission);
        mission.setCompletionNote(request.completionNote().trim());
        mission.setEquipmentCondition(
                MarketplaceProviderOperations.trimOrNull(request.equipmentCondition()));
        Mission saved = missions.save(mission);

        provider.setCompletedMissionsCount(provider.getCompletedMissionsCount() + 1);
        providers.save(provider);
        escrowService.issueOrSyncEscrowInvoiceForMission(saved.getId());

        missionEvents.save(
                new MissionEvent(
                        saved,
                        MissionEventType.COMPLETED,
                        provider.getUser(),
                        previous,
                        MissionStatus.COMPLETED,
                        "Đội bay hoàn tất và bàn giao kết quả",
                        saved.getCompletionNote()));
        notifier.notify(
                saved.getCustomer(),
                "Đã bàn giao kết quả " + saved.getCode(),
                "Đơn hàng đã hoàn tất bàn giao. Vui lòng kiểm tra dữ liệu và đánh giá dịch vụ.",
                NotificationType.MISSION_STATUS_CHANGED,
                "MISSION",
                saved.getId());
        publishOrderUpdated.accept(saved, OrderStatusGroups.TO_REVIEW);
        return missionMapper.toResponse(saved);
    }

    private AppUser requireAvailablePilotUser(ProviderProfile provider, Long pilotId) {
        ProviderPilot pilot =
                pilots == null
                        ? null
                        : pilots.findByIdAndProviderIdAndDeletedFalse(pilotId, provider.getId())
                                .orElse(null);
        if (pilot == null || pilot.getPilotUser() == null) {
            throw SystemException.forbidden(
                            "Kỹ sư không thuộc đội bay của bạn.", "PROVIDER_PILOT_MISMATCH")
                    .at("pilotId");
        }
        if (pilot.getPilotStatus() != ProviderPilotStatus.AVAILABLE) {
            throw SystemException.conflict(
                            "Kỹ sư đang bay, bảo trì hoặc nghỉ. Vui lòng chọn kỹ sư khác.",
                            "PILOT_NOT_AVAILABLE")
                    .at("pilotId");
        }
        return pilot.getPilotUser();
    }

    /** Locks the operator and rejects a time-slot clash with a message that names who is busy. */
    private AppUser lockFreeOperator(AppUser candidate, Mission mission, boolean isOwner) {
        AppUser operator = resources.lockOperator(candidate.getId());
        try {
            resources.requireOperatorFreeFor(operator, mission);
        } catch (SystemException ex) {
            if (!"OPERATOR_TIME_CONFLICT".equals(ex.getCode())) throw ex;
            throw SystemException.conflict(
                            isOwner
                                    ? "Chủ đội bay đã có lịch bay khác trùng khung giờ này. Vui lòng chọn một kỹ sư khác trong đội để nhận đơn."
                                    : "Kỹ sư được chọn đã có lịch bay khác trùng khung giờ này. Vui lòng chọn kỹ sư khác.",
                            "OPERATOR_TIME_CONFLICT")
                    .at("pilotId");
        }
        return operator;
    }

    /**
     * A declined order goes back to dispatch, so its escrow invoice must not stay tied to this
     * provider: unpaid invoices are cancelled (re-issued on the next acceptance); a funded order
     * holds money in this provider's escrow and needs support to unwind.
     */
    private void releaseDeclinedOrderFunding(Mission mission) {
        if (invoices.existsByMissionIdAndStatusIn(mission.getId(), List.of(InvoiceStatus.PAID))) {
            throw SystemException.conflict(
                    "Khách hàng đã thanh toán ký quỹ cho đơn này. Vui lòng liên hệ bộ phận hỗ trợ để từ chối đơn.",
                    "ORDER_FUNDED_CONTACT_SUPPORT");
        }
        if (invoices.existsByMissionIdAndStatusIn(
                mission.getId(), List.of(InvoiceStatus.PENDING))) {
            escrowService.onMissionCancelledOrFailed(
                    mission.getId(),
                    "Đội bay từ chối đơn — hóa đơn sẽ phát hành lại khi có đội bay mới");
        }
        // Nothing is billed any more; the next acceptance issues a fresh invoice (ISSUED).
        mission.setBillingStatus("NOT_REQUESTED");
    }

    /** Frees the UAV/pilot an accepted (not yet flown) order may have marked busy. */
    private void releaseDeclinedOrderResources(Mission mission) {
        Uav uav = mission.getUav();
        if (uav != null
                && uav.getStatus() == UavStatus.IN_USE
                && !missions.existsByUavIdAndIdNotAndStatus(
                        uav.getId(), mission.getId(), MissionStatus.IN_PROGRESS)) {
            uav.setStatus(UavStatus.AVAILABLE);
            uavs.save(uav);
        }
        if (pilots == null
                || mission.getOperator() == null
                || missions.existsByOperatorIdAndIdNotAndStatus(
                        mission.getOperator().getId(), mission.getId(), MissionStatus.IN_PROGRESS))
            return;
        for (var pilot : pilots.findByPilotUserIdAndDeletedFalse(mission.getOperator().getId())) {
            if (pilot.getPilotStatus() == ProviderPilotStatus.IN_FLIGHT) {
                pilot.setPilotStatus(ProviderPilotStatus.AVAILABLE);
                pilots.save(pilot);
            }
        }
    }

    private Uav lockUavForStart(ProviderProfile provider, Mission mission) {
        if (mission.getUav() != null) {
            Uav uav = resources.lockUav(mission.getUav().getId());
            if (uav.getStatus() == UavStatus.MAINTENANCE || uav.getStatus() == UavStatus.INACTIVE) {
                throw SystemException.conflict(
                        "Thiết bị bay đang bảo trì hoặc ngừng khai thác.", "UAV_NOT_AVAILABLE");
            }
            if (missions.existsByUavIdAndIdNotAndStatus(
                    uav.getId(), mission.getId(), MissionStatus.IN_PROGRESS)) {
                throw SystemException.conflict(
                        "Thiết bị bay hiện đang thực hiện một chuyến bay khác.", "UAV_IN_USE");
            }
            return uav;
        }
        List<Uav> candidates =
                uavs.findByProviderIdOrderByIdDesc(provider.getId()).stream()
                        .filter(u -> u.getStatus() == UavStatus.AVAILABLE)
                        // Registered drones first; an unregistered one is refused at take-off.
                        .sorted(
                                Comparator.comparing(
                                                (Uav u) ->
                                                        !FlightCredentialOperations.isRegistered(u))
                                        .thenComparing(Uav::getId))
                        .toList();
        for (Uav candidate : candidates) {
            Uav locked = resources.lockUav(candidate.getId());
            if (locked.getStatus() == UavStatus.AVAILABLE
                    && resources.isUavFreeFor(locked, mission)
                    && !missions.existsByUavIdAndIdNotAndStatus(
                            locked.getId(), mission.getId(), MissionStatus.IN_PROGRESS)) {
                return locked;
            }
        }
        throw SystemException.conflict(
                "Không còn thiết bị bay trống trong khung giờ này.", "NO_UAV_AVAILABLE");
    }

    private static void runBestEffortAfterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(
                    new TransactionSynchronization() {
                        @Override
                        public void afterCommit() {
                            action.run();
                        }
                    });
        } else {
            action.run();
        }
    }

    private void updatePilotStatus(Mission mission, ProviderPilotStatus targetStatus) {
        if (pilots == null || mission.getOperator() == null) return;
        for (var pilot : pilots.findByPilotUserIdAndDeletedFalse(mission.getOperator().getId())) {
            pilot.setPilotStatus(targetStatus);
            pilots.save(pilot);
        }
    }
}
