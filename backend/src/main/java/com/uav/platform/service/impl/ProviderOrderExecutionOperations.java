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
import com.uav.platform.service.MissionResourceService;
import com.uav.platform.service.SimulationService;
import com.uav.platform.service.SystemConfigService;
import com.uav.platform.transport.RealtimeEventBroadcaster;

import lombok.extern.slf4j.Slf4j;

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
            RealtimeEventBroadcaster realtime) {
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
    }

    List<MissionResponse> listMyOrders(ProviderProfile provider, String username) {
        if (provider == null) return List.of();
        boolean isOwner = MarketplaceProviderOperations.isFleetOwner(provider, username);
        return missions.findByProviderIdOrderByCreatedAtDesc(provider.getId()).stream()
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
            if (mission.getOperator() == null) {
                AppUser ownerOperator = resources.lockOperator(provider.getUser().getId());
                resources.requireOperatorFreeFor(ownerOperator, mission);
                mission.setOperator(ownerOperator);
            }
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
        Uav uav = lockUavForStart(provider, mission);
        uav.setStatus(UavStatus.IN_USE);
        uavs.save(uav);
        mission.setUav(uav);
        updatePilotStatus(mission, ProviderPilotStatus.IN_FLIGHT);

        MissionStatus previous = mission.getStatus();
        mission.setStatus(MissionStatus.IN_PROGRESS);
        Mission saved = missions.save(mission);

        if (simulationService != null) {
            try {
                simulationService.rehearseMission(saved.getId(), 3.2, 115.0, 2.5, username);
            } catch (RuntimeException ex) {
                log.debug(
                        "Skipping best-effort simulation rehearsal for missionId={}: {}",
                        saved.getId(),
                        ex.getMessage());
            }
        }

        missionEvents.save(
                new MissionEvent(
                        saved,
                        MissionEventType.STATUS_CHANGED,
                        provider.getUser(),
                        previous,
                        MissionStatus.IN_PROGRESS,
                        "Đội bay bắt đầu triển khai chuyến bay (mô phỏng)",
                        null));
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
            if (simulationService != null) {
                try {
                    simulationService.stop(uav.getId(), username);
                } catch (RuntimeException ex) {
                    log.debug(
                            "Simulation stop ignored for uavId={}: {}",
                            uav.getId(),
                            ex.getMessage());
                }
            }
            if (uav.getStatus() == UavStatus.IN_USE) {
                uav.setStatus(UavStatus.AVAILABLE);
                uavs.save(uav);
            }
        }
        updatePilotStatus(mission, ProviderPilotStatus.AVAILABLE);
        MissionStatus previous = mission.getStatus();
        mission.setStatus(MissionStatus.COMPLETED);
        mission.setCompletedAt(LocalDateTime.now());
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

    private Uav lockUavForStart(ProviderProfile provider, Mission mission) {
        if (mission.getUav() != null) {
            Uav uav = resources.lockUav(mission.getUav().getId());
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
                        .sorted(Comparator.comparing(Uav::getId))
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

    private void updatePilotStatus(Mission mission, ProviderPilotStatus targetStatus) {
        if (pilots == null || mission.getOperator() == null) return;
        for (var pilot : pilots.findByPilotUserIdAndDeletedFalse(mission.getOperator().getId())) {
            pilot.setPilotStatus(targetStatus);
            pilots.save(pilot);
        }
    }
}
