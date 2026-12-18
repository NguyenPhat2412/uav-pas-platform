package com.uav.platform.service.impl;

import com.uav.platform.dao.IMissionBidDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dto.request.MissionBidCreateRequest;
import com.uav.platform.dto.response.MissionBidResponse;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionBid;
import com.uav.platform.entity.MissionEvent;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.enums.MissionBidStatus;
import com.uav.platform.enums.MissionEventType;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MarketplaceMapper;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.SystemConfigService;

import org.springframework.security.core.Authentication;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * Open RFQ discovery and competitive mission bidding use-cases extracted from {@link
 * MarketplaceProviderServiceImpl}.
 */
final class ProviderRfqBiddingOperations {

    private static final Set<MissionStatus> OPEN_RFQ_STATUSES =
            Set.of(MissionStatus.DRAFT, MissionStatus.PENDING_CONFIRMATION);

    private final IProviderProfileDao providers;
    private final IMissionBidDao bids;
    private final IMissionDao missions;
    private final IMissionEventDao missionEvents;
    private final MissionAccessService missionAccess;
    private final MarketplaceEscrowService escrowService;
    private final SystemConfigService systemConfig;
    private final MarketplaceMapper mapper;
    private final MissionMapper missionMapper;

    ProviderRfqBiddingOperations(
            IProviderProfileDao providers,
            IMissionBidDao bids,
            IMissionDao missions,
            IMissionEventDao missionEvents,
            MissionAccessService missionAccess,
            MarketplaceEscrowService escrowService,
            SystemConfigService systemConfig,
            MarketplaceMapper mapper,
            MissionMapper missionMapper) {
        this.providers = providers;
        this.bids = bids;
        this.missions = missions;
        this.missionEvents = missionEvents;
        this.missionAccess = missionAccess;
        this.escrowService = escrowService;
        this.systemConfig = systemConfig;
        this.mapper = mapper;
        this.missionMapper = missionMapper;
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
            ProviderOrderExecutionOperations.UserNotifier notifier) {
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
            Long missionId,
            Long bidId,
            Authentication authentication,
            ProviderOrderExecutionOperations.UserNotifier notifier) {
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
        List<ProviderProfile> rejectedProviders = new java.util.ArrayList<>();
        for (MissionBid candidate :
                bids.findByMissionIdOrderByProposedPriceVndAscCreatedAtAsc(missionId)) {
            if (Objects.equals(candidate.getId(), winning.getId())) {
                candidate.setStatus(MissionBidStatus.ACCEPTED);
                candidate.setRespondedAt(now);
            } else if (candidate.getStatus() == MissionBidStatus.PENDING) {
                candidate.setStatus(MissionBidStatus.REJECTED);
                candidate.setRespondedAt(now);
                rejectedProviders.add(candidate.getProvider());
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
        for (ProviderProfile loser : rejectedProviders) {
            if (loser == null) continue;
            notifier.notify(
                    loser.getUser(),
                    "Báo giá cho " + saved.getCode() + " không được chọn",
                    "Khách hàng đã chọn đối tác khác cho nhiệm vụ " + saved.getTitle() + ".",
                    NotificationType.MISSION_STATUS_CHANGED,
                    "MISSION",
                    saved.getId());
        }
        return missionMapper.toResponse(saved);
    }
}
