package com.uav.platform.service.impl;

import com.uav.platform.dao.IEquipmentDao;
import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMarketplaceListingDao;
import com.uav.platform.dao.IMediaAssetDao;
import com.uav.platform.dao.IMissionBidDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IProviderDocumentDao;
import com.uav.platform.dao.IProviderPayoutDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IProviderWalletDao;
import com.uav.platform.dao.IServiceOfferingDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.IWalletTransactionDao;
import com.uav.platform.dto.request.MarketplaceListingUpsertRequest;
import com.uav.platform.dto.request.MissionBidCreateRequest;
import com.uav.platform.dto.request.PayoutCreateRequest;
import com.uav.platform.dto.request.ProviderDocumentCreateRequest;
import com.uav.platform.dto.request.ProviderEquipmentCreateRequest;
import com.uav.platform.dto.request.ProviderOnboardingRequest;
import com.uav.platform.dto.request.ProviderOrderActionRequest;
import com.uav.platform.dto.request.ProviderOrderCompleteRequest;
import com.uav.platform.dto.request.ProviderUavCreateRequest;
import com.uav.platform.dto.response.MarketplaceListingResponse;
import com.uav.platform.dto.response.MissionBidResponse;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.dto.response.ProviderDocumentResponse;
import com.uav.platform.dto.response.ProviderEquipmentResponse;
import com.uav.platform.dto.response.ProviderFleetSummaryResponse;
import com.uav.platform.dto.response.ProviderPayoutResponse;
import com.uav.platform.dto.response.ProviderProfileResponse;
import com.uav.platform.dto.response.ProviderUavResponse;
import com.uav.platform.dto.response.ProviderWalletResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.MarketplaceListing;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MarketplaceMapper;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.MarketplaceProviderService;
import com.uav.platform.service.MediaService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.MissionResourceService;
import com.uav.platform.service.SystemConfigService;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Transactional
public class MarketplaceProviderServiceImpl implements MarketplaceProviderService {

    private final IUserDao users;
    private final IProviderProfileDao providers;
    private final IProviderDocumentDao documents;
    private final IMarketplaceListingDao listings;
    private final IProviderWalletDao wallets;
    private final IProviderPayoutDao payouts;
    private final IWalletTransactionDao ledger;

    @Autowired(required = false)
    private MediaService mediaService;

    private final IMissionBidDao bids;
    private final IServiceOfferingDao serviceOfferings;
    private final IMediaAssetDao mediaAssets;
    private final IUavDao uavs;
    private final IEquipmentDao equipmentDao;
    private final IMissionDao missions;
    private final IMissionEventDao missionEvents;
    private final IInvoiceDao invoices;
    private final MissionAccessService missionAccess;
    private final MissionResourceService resources;
    private final MarketplaceEscrowService escrowService;
    private final SystemConfigService systemConfig;
    private final AuditLogService audit;
    private final MarketplaceMapper mapper;
    private final MissionMapper missionMapper;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private org.springframework.beans.factory.ObjectProvider<
                    com.uav.platform.service.NotificationService>
            notifications;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private NotificationEventOperations notificationEvents;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private NotificationBroadcastOperations notificationBroadcast;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.uav.platform.dao.IProviderPilotDao pilots;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.uav.platform.service.SimulationService simulationService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.uav.platform.transport.RealtimeEventBroadcaster realtime;

    /** Lazy lookup: provider start reuses the operations start gates without a bean cycle. */
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private org.springframework.beans.factory.ObjectProvider<
                    com.uav.platform.service.MissionLifecycleService>
            missionLifecycle;

    private void publishOrderUpdated(Mission mission, String statusGroup) {
        if (realtime == null || mission == null) {
            return;
        }
        Long customerUserId = mission.getCustomer() != null ? mission.getCustomer().getId() : null;
        Long providerUserId =
                mission.getProvider() != null && mission.getProvider().getUser() != null
                        ? mission.getProvider().getUser().getId()
                        : null;
        Long operatorUserId = mission.getOperator() != null ? mission.getOperator().getId() : null;
        realtime.publishOrderUpdated(
                mission.getId(),
                mission.getStatus().name(),
                statusGroup,
                customerUserId,
                providerUserId,
                operatorUserId);
    }

    private void notifyUser(
            AppUser target,
            String title,
            String content,
            com.uav.platform.enums.NotificationType type,
            String refType,
            Long refId) {
        if (target == null || target.getId() == null) return;
        if (notificationEvents != null) {
            notificationEvents.notifyUser(target.getId(), title, content, type, refType, refId);
            return;
        }
        if (notifications == null) return;
        var svc = notifications.getIfAvailable();
        if (svc == null) return;
        try {
            svc.sendNotification(
                    new com.uav.platform.dto.request.CreateNotificationRequest(
                            target.getId(), title, content, type, refType, refId));
        } catch (RuntimeException ignored) {
            // Best-effort realtime notification.
        }
    }

    private void notifyAdmins(
            String actorUsername,
            String title,
            String content,
            com.uav.platform.enums.NotificationType type,
            String refType,
            Long refId) {
        if (notificationBroadcast != null) {
            notificationBroadcast.notifyAdmins(actorUsername, title, content, type, refType, refId);
        } else if (notificationEvents != null) {
            notificationEvents.notifyRoles(
                    List.of(com.uav.platform.enums.UserRole.ROLE_ADMIN),
                    actorUsername,
                    title,
                    content,
                    type,
                    refType,
                    refId);
        }
    }

    private ProviderOnboardingAndWalletOperations onboardingAndWalletWorkflow() {
        return new ProviderOnboardingAndWalletOperations(
                providers,
                documents,
                wallets,
                payouts,
                ledger,
                mediaService,
                mediaAssets,
                escrowService,
                systemConfig,
                audit,
                mapper);
    }

    private ProviderCatalogAndFleetOperations catalogAndFleetWorkflow() {
        return new ProviderCatalogAndFleetOperations(
                listings, serviceOfferings, uavs, equipmentDao, systemConfig, mapper);
    }

    private ProviderOrderExecutionOperations orderExecutionWorkflow() {
        return new ProviderOrderExecutionOperations(
                providers,
                uavs,
                missions,
                missionEvents,
                invoices,
                resources,
                escrowService,
                systemConfig,
                missionMapper,
                pilots,
                simulationService,
                realtime,
                missionLifecycle == null ? null : missionLifecycle.getIfAvailable());
    }

    private ProviderRfqBiddingOperations rfqBiddingWorkflow() {
        return new ProviderRfqBiddingOperations(
                providers,
                bids,
                missions,
                missionEvents,
                missionAccess,
                escrowService,
                systemConfig,
                mapper,
                missionMapper);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<ProviderProfileResponse> findMyProfile(String username) {
        return onboardingAndWalletWorkflow().findMyProfile(username);
    }

    @Override
    public ProviderProfileResponse upsertMyProfile(
            ProviderOnboardingRequest request, String username) {
        ProviderVerificationStatus before =
                providers
                        .findByUserUsername(username)
                        .map(ProviderProfile::getVerificationStatus)
                        .orElse(null);
        ProviderProfileResponse saved =
                onboardingAndWalletWorkflow()
                        .upsertMyProfile(request, requireUser(username), username);
        if (saved.verificationStatus() == ProviderVerificationStatus.PENDING_REVIEW
                && before != ProviderVerificationStatus.PENDING_REVIEW) {
            if (before == ProviderVerificationStatus.VERIFIED) {
                notifyAdmins(
                        username,
                        "Hồ sơ đối tác chờ duyệt lại: " + saved.displayName(),
                        "Đối tác "
                                + saved.displayName()
                                + " vừa thay đổi thông tin ngân hàng/định danh, cần thẩm định lại.",
                        com.uav.platform.enums.NotificationType.SYSTEM,
                        "PROVIDER",
                        saved.id());
                notifyUser(
                        requireUser(username),
                        "Hồ sơ đối tác đang được duyệt lại",
                        "Bạn vừa thay đổi thông tin ngân hàng/định danh nên hồ sơ cần quản trị viên duyệt lại. Trong thời gian này các gian hàng tạm ẩn với khách hàng và chưa thể rút tiền.",
                        com.uav.platform.enums.NotificationType.SYSTEM,
                        "PROVIDER",
                        saved.id());
            } else {
                notifyKycSubmitted(username, saved);
            }
        }
        return saved;
    }

    @Override
    public ProviderProfileResponse submitForVerification(String username) {
        ProviderProfile provider = requireOwnedProfile(username);
        ProviderVerificationStatus before = provider.getVerificationStatus();
        ProviderProfileResponse saved =
                onboardingAndWalletWorkflow().submitForVerification(provider, username);
        if (before != ProviderVerificationStatus.PENDING_REVIEW) {
            notifyKycSubmitted(username, saved);
        }
        return saved;
    }

    private void notifyKycSubmitted(String username, ProviderProfileResponse saved) {
        notifyAdmins(
                username,
                "Hồ sơ đối tác mới chờ duyệt: " + saved.displayName(),
                "Đối tác " + saved.displayName() + " vừa gửi hồ sơ xác minh pháp lý (KYC).",
                com.uav.platform.enums.NotificationType.SYSTEM,
                "PROVIDER",
                saved.id());
    }

    private void notifyListingSubmitted(String username, MarketplaceListingResponse saved) {
        notifyAdmins(
                username,
                "Gian hàng chờ duyệt: " + saved.title(),
                "Gian hàng \"" + saved.title() + "\" vừa được gửi kiểm duyệt.",
                com.uav.platform.enums.NotificationType.SYSTEM,
                "LISTING",
                saved.id());
    }

    @Override
    public ProviderDocumentResponse addDocument(
            ProviderDocumentCreateRequest request, String username) {
        return onboardingAndWalletWorkflow()
                .addDocument(requireOwnedProfile(username), request, username);
    }

    @Override
    public void deleteDocument(Long documentId, String username) {
        onboardingAndWalletWorkflow()
                .deleteDocument(requireOwnedProfile(username), documentId, username);
    }

    @Override
    @Transactional(readOnly = true)
    public List<MarketplaceListingResponse> listMyListings(String username) {
        return catalogAndFleetWorkflow().listMyListings(resolveProfile(username).orElse(null));
    }

    @Override
    public MarketplaceListingResponse createListing(
            MarketplaceListingUpsertRequest request, String username) {
        MarketplaceListingResponse saved =
                catalogAndFleetWorkflow().createListing(requireOwnedProfile(username), request);
        if (saved.moderationStatus()
                == com.uav.platform.enums.ListingModerationStatus.PENDING_REVIEW) {
            notifyListingSubmitted(username, saved);
        }
        return saved;
    }

    @Override
    public MarketplaceListingResponse updateListing(
            Long listingId, MarketplaceListingUpsertRequest request, String username) {
        ProviderProfile provider = requireOwnedProfile(username);
        com.uav.platform.enums.ListingModerationStatus before =
                listings.findById(listingId)
                        .map(MarketplaceListing::getModerationStatus)
                        .orElse(null);
        MarketplaceListingResponse saved =
                catalogAndFleetWorkflow().updateListing(provider, listingId, request);
        // One admin notification per (re)submission; edits to an already-pending listing are
        // silent.
        if (saved.moderationStatus()
                        == com.uav.platform.enums.ListingModerationStatus.PENDING_REVIEW
                && before != com.uav.platform.enums.ListingModerationStatus.PENDING_REVIEW) {
            notifyListingSubmitted(username, saved);
            if (before == com.uav.platform.enums.ListingModerationStatus.PUBLISHED
                    || before == com.uav.platform.enums.ListingModerationStatus.PAUSED) {
                notifyUser(
                        provider.getUser(),
                        "Gian hàng chờ duyệt lại: " + saved.title(),
                        "Bạn vừa sửa nội dung hiển thị của gian hàng nên gian hàng tạm ẩn với khách hàng cho đến khi quản trị viên duyệt lại.",
                        com.uav.platform.enums.NotificationType.SYSTEM,
                        "LISTING",
                        saved.id());
            }
        }
        return saved;
    }

    @Override
    public MarketplaceListingResponse toggleListingPause(Long listingId, String username) {
        return catalogAndFleetWorkflow()
                .toggleListingPause(requireOwnedProfile(username), listingId);
    }

    @Override
    @Transactional(readOnly = true)
    public ProviderFleetSummaryResponse getMyFleet(String username) {
        return catalogAndFleetWorkflow().getMyFleet(resolveProfile(username).orElse(null));
    }

    @Override
    public ProviderUavResponse registerProviderUav(
            ProviderUavCreateRequest request, String username) {
        return catalogAndFleetWorkflow()
                .registerProviderUav(requireOwnedProfile(username), request);
    }

    @Override
    public ProviderEquipmentResponse registerProviderEquipment(
            ProviderEquipmentCreateRequest request, String username) {
        return catalogAndFleetWorkflow()
                .registerProviderEquipment(requireOwnedProfile(username), request);
    }

    @Override
    @Transactional(readOnly = true)
    public List<MissionResponse> listMyOrders(String username) {
        return orderExecutionWorkflow()
                .listMyOrders(resolveProfile(username).orElse(null), username);
    }

    @Override
    public MissionResponse respondToOrder(
            Long missionId, ProviderOrderActionRequest request, String username) {
        ProviderProfile provider = requireOwnedVerifiedProfile(username);
        Mission mission = requireFleetOrderForUpdate(missionId, provider, username, true);
        return orderExecutionWorkflow()
                .respondToOrder(
                        provider, mission, request, this::notifyUser, this::publishOrderUpdated);
    }

    @Override
    public MissionResponse startOrder(Long missionId, String username) {
        ProviderProfile provider = requireVerifiedProfile(username);
        Mission mission = requireFleetOrderForUpdate(missionId, provider, username, false);
        return orderExecutionWorkflow()
                .startOrder(
                        provider, mission, username, this::notifyUser, this::publishOrderUpdated);
    }

    @Override
    public MissionResponse completeOrder(
            Long missionId, ProviderOrderCompleteRequest request, String username) {
        ProviderProfile provider = requireVerifiedProfile(username);
        Mission mission = requireFleetOrderForUpdate(missionId, provider, username, false);
        return orderExecutionWorkflow()
                .completeOrder(
                        provider,
                        mission,
                        request,
                        username,
                        this::notifyUser,
                        this::publishOrderUpdated);
    }

    @Override
    @Transactional(readOnly = true)
    public List<MissionResponse> listOpenRfqs(String username) {
        return rfqBiddingWorkflow().listOpenRfqs(requireUser(username));
    }

    @Override
    public MissionBidResponse submitRfqBid(
            Long missionId, MissionBidCreateRequest request, String username) {
        return rfqBiddingWorkflow()
                .submitRfqBid(
                        requireOwnedVerifiedProfile(username),
                        missionId,
                        request,
                        this::notifyUser);
    }

    @Override
    @Transactional(readOnly = true)
    public List<MissionBidResponse> listMyBids(String username) {
        return rfqBiddingWorkflow().listMyBids(username);
    }

    @Override
    @Transactional(readOnly = true)
    public List<MissionBidResponse> listBidsForMission(
            Long missionId, Authentication authentication) {
        return rfqBiddingWorkflow().listBidsForMission(missionId, authentication);
    }

    @Override
    public MissionResponse acceptMissionBid(
            Long missionId, Long bidId, Authentication authentication) {
        return rfqBiddingWorkflow()
                .acceptMissionBid(missionId, bidId, authentication, this::notifyUser);
    }

    @Override
    @Transactional(readOnly = true)
    public ProviderWalletResponse getMyWallet(String username) {
        return onboardingAndWalletWorkflow().getMyWallet(requireOwnedProfile(username));
    }

    @Override
    public ProviderPayoutResponse requestPayout(PayoutCreateRequest request, String username) {
        ProviderPayoutResponse saved =
                onboardingAndWalletWorkflow()
                        .requestPayout(requireOwnedVerifiedProfile(username), request);
        notifyAdmins(
                username,
                "Yêu cầu rút tiền đối tác mới",
                "Đơn rút tiền #"
                        + saved.id()
                        + (saved.amountVnd() != null
                                ? " (" + saved.amountVnd().toPlainString() + " VND)"
                                : "")
                        + " đang chờ kế toán đối soát và phê duyệt.",
                com.uav.platform.enums.NotificationType.PAYMENT,
                "PAYOUT",
                saved.id());
        return saved;
    }

    private Optional<ProviderProfile> resolveProfile(String username) {
        Optional<ProviderProfile> owned = providers.findByUserUsername(username);
        if (owned.isPresent() || pilots == null) {
            return owned;
        }
        return users.findByUsername(username)
                .flatMap(
                        u ->
                                pilots.findByPilotUserIdAndDeletedFalse(u.getId()).stream()
                                        .map(com.uav.platform.entity.ProviderPilot::getProvider)
                                        .filter(Objects::nonNull)
                                        .findFirst());
    }

    private ProviderProfile requireMyProfile(String username) {
        return resolveProfile(username)
                .orElseThrow(
                        () ->
                                SystemException.conflict(
                                        "Vui lòng khởi tạo Hồ sơ Đối tác trước khi thực hiện thao tác này.",
                                        "PROVIDER_PROFILE_REQUIRED"));
    }

    private boolean isFleetOwner(ProviderProfile provider, String username) {
        return MarketplaceProviderOperations.isFleetOwner(provider, username);
    }

    private ProviderProfile requireOwnedProfile(String username) {
        ProviderProfile profile = requireMyProfile(username);
        if (!isFleetOwner(profile, username)) {
            throw SystemException.forbidden(
                    "Chỉ chủ đội bay mới có quyền thực hiện thao tác quản trị đội bay này.",
                    "FLEET_OWNER_REQUIRED");
        }
        return profile;
    }

    private ProviderProfile requireOwnedVerifiedProfile(String username) {
        ProviderProfile profile = requireVerifiedProfile(username);
        if (!isFleetOwner(profile, username)) {
            throw SystemException.forbidden(
                    "Chỉ chủ đội bay mới có quyền thực hiện thao tác quản trị đội bay này.",
                    "FLEET_OWNER_REQUIRED");
        }
        return profile;
    }

    private Mission requireFleetOrderForUpdate(
            Long missionId, ProviderProfile provider, String username, boolean ownerOnly) {
        Mission mission =
                missions.findByIdForUpdate(missionId)
                        .orElseThrow(() -> SystemException.notFound("ORDER_NOT_FOUND"));
        if (mission.getProvider() == null
                || !Objects.equals(mission.getProvider().getId(), provider.getId())) {
            throw SystemException.forbidden(
                    "Bạn không có quyền thao tác trên đơn hàng thuộc đội bay khác.",
                    "ORDER_ACCESS_DENIED");
        }
        if (!isFleetOwner(provider, username)) {
            if (ownerOnly
                    || mission.getOperator() == null
                    || !username.equalsIgnoreCase(mission.getOperator().getUsername())) {
                throw SystemException.forbidden(
                        "Kỹ sư chỉ được thao tác trên đơn hàng được phân công cho chính mình.",
                        "PILOT_ORDER_ACCESS_DENIED");
            }
        }
        return mission;
    }

    private ProviderProfile requireVerifiedProfile(String username) {
        ProviderProfile profile = requireMyProfile(username);
        if (profile.getVerificationStatus() != ProviderVerificationStatus.VERIFIED) {
            throw SystemException.forbidden(
                    "Hồ sơ Đối tác cần được Quản trị viên xác minh (VERIFIED) để thực hiện nghiệp vụ này.",
                    "PROVIDER_NOT_VERIFIED");
        }
        return profile;
    }

    private AppUser requireUser(String username) {
        return users.findByUsername(username)
                .orElseThrow(() -> SystemException.unauthorized("USER_NOT_FOUND"));
    }
}
