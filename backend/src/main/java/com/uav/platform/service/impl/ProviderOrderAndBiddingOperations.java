package com.uav.platform.service.impl;

import com.uav.platform.common.util.OrderStatusGroups;
import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMissionBidDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IProviderPilotDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dto.request.MissionBidCreateRequest;
import com.uav.platform.dto.request.ProviderOrderActionRequest;
import com.uav.platform.dto.request.ProviderOrderCompleteRequest;
import com.uav.platform.dto.response.MissionBidResponse;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionBid;
import com.uav.platform.entity.MissionEvent;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.Uav;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.enums.MissionBidStatus;
import com.uav.platform.enums.MissionEventType;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.ProviderOrderStatus;
import com.uav.platform.enums.ProviderPilotStatus;
import com.uav.platform.enums.UavStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MarketplaceMapper;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.MissionResourceService;
import com.uav.platform.service.SimulationService;
import com.uav.platform.service.SystemConfigService;
import com.uav.platform.transport.RealtimeEventBroadcaster;

import lombok.extern.slf4j.Slf4j;

import org.springframework.security.core.Authentication;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.function.BiConsumer;

/**
 * Isolated provider order execution (accept/decline/start/complete) and RFQ bidding workflow
 * extracted from {@link MarketplaceProviderServiceImpl}.
 */
@Slf4j
final class ProviderOrderAndBiddingOperations {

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

    private static final Set<MissionStatus> OPEN_RFQ_STATUSES =
            Set.of(MissionStatus.DRAFT, MissionStatus.PENDING_CONFIRMATION);

    private final IProviderProfileDao providers;
    private final IMissionBidDao bids;
    private final IUavDao uavs;
    private final IMissionDao missions;
    private final IMissionEventDao missionEvents;
    private final IInvoiceDao invoices;
    private final MissionAccessService missionAccess;
    private final MissionResourceService resources;
    private final MarketplaceEscrowService escrowService;
    private final SystemConfigService systemConfig;
    private final MarketplaceMapper mapper;
    private final MissionMapper missionMapper;
    private final IProviderPilotDao pilots;
    private final SimulationService simulationService;
    private final RealtimeEventBroadcaster realtime;

    ProviderOrderAndBiddingOperations(
            IProviderProfileDao providers,
            IMissionBidDao bids,
            IUavDao uavs,
            IMissionDao missions,
            IMissionEventDao missionEvents,
            IInvoiceDao invoices,
            MissionAccessService missionAccess,
            MissionResourceService resources,
            MarketplaceEscrowService escrowService,
            SystemConfigService systemConfig,
            MarketplaceMapper mapper,
            MissionMapper missionMapper,
            IProviderPilotDao pilots,
            SimulationService simulationService,
            RealtimeEventBroadcaster realtime) {
        this.providers = providers;
        this.bids = bids;
        this.uavs = uavs;
        this.missions = missions;
        this.missionEvents = missionEvents;
        this.invoices = invoices;
        this.missionAccess = missionAccess;
        this.resources = resources;
        this.escrowService = escrowService;
        this.systemConfig = systemConfig;
        this.mapper = mapper;
        this.missionMapper = missionMapper;
        this.pilots = pilots;
        this.simulationService = simulationService;
        this.realtime = realtime;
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
        Uav uav;
        if (mission.getUav() == null) {
            List<Uav> candidates =
                    uavs.findByProviderIdOrderByIdDesc(provider.getId()).stream()
                            .filter(u -> u.getStatus() == UavStatus.AVAILABLE)
                            .sorted(Comparator.comparing(Uav::getId))
                            .toList();
            Uav chosen = null;
            for (Uav candidate : candidates) {
                Uav locked = resources.lockUav(candidate.getId());
                if (locked.getStatus() == UavStatus.AVAILABLE
                        && resources.isUavFreeFor(locked, mission)
                        && !missions.existsByUavIdAndIdNotAndStatus(
                                locked.getId(), mission.getId(), MissionStatus.IN_PROGRESS)) {
                    chosen = locked;
                    break;
                }
            }
            if (chosen == null) {
                throw SystemException.conflict(
                        "Không còn thiết bị bay trống trong khung giờ này.", "NO_UAV_AVAILABLE");
            }
            uav = chosen;
            mission.setUav(uav);
        } else {
            uav = resources.lockUav(mission.getUav().getId());
            if (missions.existsByUavIdAndIdNotAndStatus(
                    uav.getId(), mission.getId(), MissionStatus.IN_PROGRESS)) {
                throw SystemException.conflict(
                        "Thiết bị bay hiện đang thực hiện một chuyến bay khác.", "UAV_IN_USE");
            }
        }
        uav.setStatus(UavStatus.IN_USE);
        uavs.save(uav);
        mission.setUav(uav);
        if (pilots != null && mission.getOperator() != null) {
            for (var p : pilots.findByPilotUserIdAndDeletedFalse(mission.getOperator().getId())) {
                p.setPilotStatus(ProviderPilotStatus.IN_FLIGHT);
                pilots.save(p);
            }
        }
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
        if (pilots != null && mission.getOperator() != null) {
            for (var p : pilots.findByPilotUserIdAndDeletedFalse(mission.getOperator().getId())) {
                p.setPilotStatus(ProviderPilotStatus.AVAILABLE);
                pilots.save(p);
            }
        }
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

    List<MissionResponse> listOpenRfqs(AppUser actor) {
        if (!SystemConfigurationOperations.boolOrDefault(
                systemConfig, "marketplace.rfq_enabled", false)) {
            return List.of();
        }
        return missions.findOpenRfqMissions(OPEN_RFQ_STATUSES).stream()
                .filter(
                        m ->
                                m.getCustomer() == null
                                        || !Objects.equals(m.getCustomer().getId(), actor.getId()))
                .map(missionMapper::toResponse)
                .toList();
    }

    MissionBidResponse submitRfqBid(
            ProviderProfile provider,
            Long missionId,
            MissionBidCreateRequest request,
            UserNotifier notifier) {
        if (!SystemConfigurationOperations.boolOrDefault(
                systemConfig, "marketplace.rfq_enabled", false)) {
            throw SystemException.conflict(
                    "Tính năng đấu thầu báo giá mở (RFQ) hiện đang tạm đóng theo cấu hình hệ thống.",
                    "RFQ_DISABLED");
        }
        Mission mission =
                missions.findByIdForUpdate(missionId)
                        .orElseThrow(() -> SystemException.notFound("MISSION_NOT_FOUND"));
        MarketplaceProviderOperations.validateOpenRfqForBid(mission, provider, OPEN_RFQ_STATUSES);
        MissionBid bid =
                bids.findByMissionIdAndProviderId(missionId, provider.getId())
                        .orElseGet(
                                () -> {
                                    MissionBid created = new MissionBid();
                                    created.setMission(mission);
                                    created.setProvider(provider);
                                    return created;
                                });
        MarketplaceProviderOperations.applyBidFields(bid, request);
        MissionBid savedBid = bids.save(bid);
        notifier.notify(
                mission.getCustomer(),
                "Báo giá mới cho " + mission.getCode(),
                provider.getDisplayName() + " vừa gửi báo giá cạnh tranh.",
                NotificationType.MISSION_STATUS_CHANGED,
                "MISSION",
                mission.getId());
        return mapper.toBidResponse(savedBid);
    }

    List<MissionBidResponse> listMyBids(String username) {
        ProviderProfile provider = providers.findByUserUsername(username).orElse(null);
        if (provider == null) return List.of();
        return bids.findByProviderIdOrderByCreatedAtDesc(provider.getId()).stream()
                .map(mapper::toBidResponse)
                .toList();
    }

    List<MissionBidResponse> listBidsForMission(Long missionId, Authentication authentication) {
        Mission mission = missionAccess.accessible(missionId, authentication);
        return bids.findByMissionIdOrderByProposedPriceVndAscCreatedAtAsc(mission.getId()).stream()
                .map(mapper::toBidResponse)
                .toList();
    }

    MissionResponse acceptMissionBid(
            Long missionId, Long bidId, Authentication authentication, UserNotifier notifier) {
        Mission mission = missionAccess.accessibleForUpdate(missionId, authentication);
        String actorUsername = authentication == null ? null : authentication.getName();
        MarketplaceProviderOperations.validateRfqOpenForAcceptance(
                mission,
                actorUsername,
                missionAccess.hasAuthority(authentication, "USER_MANAGE"),
                OPEN_RFQ_STATUSES);
        MissionBid winning =
                bids.findById(bidId)
                        .filter(b -> Objects.equals(b.getMission().getId(), missionId))
                        .orElseThrow(() -> SystemException.notFound("BID_NOT_FOUND"));
        MarketplaceProviderOperations.validateWinningBid(winning);

        LocalDateTime now = LocalDateTime.now();
        for (MissionBid candidate :
                bids.findByMissionIdOrderByProposedPriceVndAscCreatedAtAsc(missionId)) {
            if (Objects.equals(candidate.getId(), winning.getId())) {
                candidate.setStatus(MissionBidStatus.ACCEPTED);
                candidate.setRespondedAt(now);
            } else if (candidate.getStatus() == MissionBidStatus.PENDING) {
                candidate.setStatus(MissionBidStatus.REJECTED);
                candidate.setRespondedAt(now);
            }
            bids.save(candidate);
        }

        MissionStatus previous = mission.getStatus();
        ProviderProfile provider = winning.getProvider();
        MarketplaceProviderOperations.applyAcceptedBid(mission, winning, now);
        Mission saved = missions.save(mission);

        escrowService.issueOrSyncEscrowInvoiceForMission(saved.getId());
        missionEvents.save(
                new MissionEvent(
                        saved,
                        MissionEventType.OPERATOR_ACCEPTED,
                        mission.getCustomer(),
                        previous,
                        MissionStatus.CONFIRMED,
                        "Khách hàng chốt báo giá của đối tác " + provider.getDisplayName(),
                        null));
        notifier.notify(
                provider.getUser(),
                "Trúng thầu " + saved.getCode(),
                "Khách hàng đã chọn báo giá của bạn cho nhiệm vụ " + saved.getTitle() + ".",
                NotificationType.MISSION_ASSIGNED,
                "MISSION",
                saved.getId());
        return missionMapper.toResponse(saved);
    }
}
