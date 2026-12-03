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
import com.uav.platform.entity.Equipment;
import com.uav.platform.entity.MarketplaceListing;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.ServiceOffering;
import com.uav.platform.entity.Uav;
import com.uav.platform.enums.EquipmentStatus;
import com.uav.platform.enums.ListingModerationStatus;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.enums.UavStatus;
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
    private final IEquipmentDao equipmentRepository;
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
    private com.uav.platform.dao.IProviderPilotDao pilots;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.uav.platform.service.SimulationService simulationService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.uav.platform.transport.RealtimeEventBroadcaster realtime;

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
        if (target == null || target.getId() == null || notifications == null) return;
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

    private ProviderOrderAndBiddingOperations orderAndBiddingWorkflow() {
        return new ProviderOrderAndBiddingOperations(
                providers,
                bids,
                uavs,
                missions,
                missionEvents,
                invoices,
                missionAccess,
                resources,
                escrowService,
                systemConfig,
                mapper,
                missionMapper,
                pilots,
                simulationService,
                realtime);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<ProviderProfileResponse> findMyProfile(String username) {
        return onboardingAndWalletWorkflow().findMyProfile(username);
    }

    @Override
    public ProviderProfileResponse upsertMyProfile(
            ProviderOnboardingRequest request, String username) {
        return onboardingAndWalletWorkflow()
                .upsertMyProfile(request, requireUser(username), username);
    }

    @Override
    public ProviderProfileResponse submitForVerification(String username) {
        return onboardingAndWalletWorkflow()
                .submitForVerification(requireOwnedProfile(username), username);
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
        ProviderProfile provider = resolveProfile(username).orElse(null);
        if (provider == null) return List.of();
        return listings.findByProviderIdOrderByCreatedAtDesc(provider.getId()).stream()
                .filter(l -> !l.isDeleted())
                .map(mapper::toListingResponse)
                .toList();
    }

    @Override
    public MarketplaceListingResponse createListing(
            MarketplaceListingUpsertRequest request, String username) {
        ProviderProfile provider = requireMyProfile(username);
        if (provider.getVerificationStatus() == ProviderVerificationStatus.SUSPENDED) {
            throw SystemException.forbidden("Đối tác đang bị tạm đình chỉ.", "PROVIDER_SUSPENDED");
        }
        MarketplaceListing listing = new MarketplaceListing();
        listing.setProvider(provider);
        listing.setSlug(
                MarketplaceSlugOperations.uniqueSlug(
                        request.title(), "listing", listings::existsBySlug));
        applyListingFields(listing, request);
        listing.setModerationStatus(
                Boolean.TRUE.equals(request.submitForReview())
                        ? ListingModerationStatus.PENDING_REVIEW
                        : ListingModerationStatus.DRAFT);
        MarketplaceListing saved = listings.save(listing);
        return mapper.toListingResponse(saved);
    }

    @Override
    public MarketplaceListingResponse updateListing(
            Long listingId, MarketplaceListingUpsertRequest request, String username) {
        ProviderProfile provider = requireMyProfile(username);
        MarketplaceListing listing = requireOwnedListing(listingId, provider);
        applyListingFields(listing, request);
        if (Boolean.TRUE.equals(request.submitForReview())
                && listing.getModerationStatus() != ListingModerationStatus.PUBLISHED) {
            listing.setModerationStatus(ListingModerationStatus.PENDING_REVIEW);
        }
        return mapper.toListingResponse(listings.save(listing));
    }

    @Override
    public MarketplaceListingResponse toggleListingPause(Long listingId, String username) {
        ProviderProfile provider = requireMyProfile(username);
        MarketplaceListing listing = requireOwnedListing(listingId, provider);
        if (listing.getModerationStatus() == ListingModerationStatus.PUBLISHED) {
            listing.setModerationStatus(ListingModerationStatus.PAUSED);
        } else if (listing.getModerationStatus() == ListingModerationStatus.PAUSED) {
            if (provider.getVerificationStatus() != ProviderVerificationStatus.VERIFIED) {
                throw SystemException.conflict(
                        "Hồ sơ đối tác phải ở trạng thái Đã xác minh mới có thể mở lại tin đăng.",
                        "PROVIDER_NOT_VERIFIED");
            }
            listing.setModerationStatus(ListingModerationStatus.PUBLISHED);
        } else {
            throw SystemException.conflict(
                    "Chỉ tin đăng Đang hiển thị hoặc Tạm dừng mới đổi trạng thái được.",
                    "INVALID_LISTING_STATE");
        }
        return mapper.toListingResponse(listings.save(listing));
    }

    @Override
    @Transactional(readOnly = true)
    public ProviderFleetSummaryResponse getMyFleet(String username) {
        ProviderProfile provider = resolveProfile(username).orElse(null);
        if (provider == null) return new ProviderFleetSummaryResponse(List.of(), List.of());
        var myUavs =
                uavs.findByProviderIdOrderByIdDesc(provider.getId()).stream()
                        .filter(u -> u.getStatus() != UavStatus.INACTIVE)
                        .map(mapper::toUavResponse)
                        .toList();
        var myEquipment =
                equipmentRepository.findByProviderIdOrderByIdDesc(provider.getId()).stream()
                        .filter(e -> e.getStatus() != EquipmentStatus.INACTIVE)
                        .map(mapper::toEquipmentResponse)
                        .toList();
        return new ProviderFleetSummaryResponse(myUavs, myEquipment);
    }

    @Override
    public ProviderUavResponse registerProviderUav(
            ProviderUavCreateRequest request, String username) {
        ProviderProfile provider = requireMyProfile(username);
        String serial = request.serialNumber().trim();
        if (uavs.existsBySerialNumber(serial)) {
            throw SystemException.conflict("Số serial UAV đã tồn tại trên hệ thống.")
                    .at("serialNumber");
        }
        Uav uav = new Uav(request.model().trim(), serial, request.manufacturer().trim());
        uav.setProvider(provider);
        uav.setStatus(UavStatus.AVAILABLE);
        return mapper.toUavResponse(uavs.save(uav));
    }

    @Override
    public ProviderEquipmentResponse registerProviderEquipment(
            ProviderEquipmentCreateRequest request, String username) {
        ProviderProfile provider = requireMyProfile(username);
        String serial = trimOrNull(request.serialNumber());
        if (serial != null && equipmentRepository.existsBySerialNumber(serial)) {
            throw SystemException.conflict("Số serial thiết bị đã tồn tại.").at("serialNumber");
        }
        Equipment eq = new Equipment(request.name().trim(), request.type(), serial, null);
        eq.setProvider(provider);
        eq.setQuantity(request.quantity());
        eq.setAvailableQuantity(request.quantity());
        eq.setReservedQuantity(0);
        eq.setStatus(EquipmentStatus.ACTIVE);
        return mapper.toEquipmentResponse(equipmentRepository.save(eq));
    }

    @Override
    @Transactional(readOnly = true)
    public List<MissionResponse> listMyOrders(String username) {
        ProviderProfile provider = resolveProfile(username).orElse(null);
        if (provider == null) return List.of();
        boolean isOwner = isFleetOwner(provider, username);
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

    @Override
    public MissionResponse respondToOrder(
            Long missionId, ProviderOrderActionRequest request, String username) {
        ProviderProfile provider = requireOwnedVerifiedProfile(username);
        Mission mission = requireFleetOrderForUpdate(missionId, provider, username, true);
        return orderAndBiddingWorkflow()
                .respondToOrder(
                        provider, mission, request, this::notifyUser, this::publishOrderUpdated);
    }

    @Override
    public MissionResponse startOrder(Long missionId, String username) {
        ProviderProfile provider = requireVerifiedProfile(username);
        Mission mission = requireFleetOrderForUpdate(missionId, provider, username, false);
        return orderAndBiddingWorkflow()
                .startOrder(
                        provider, mission, username, this::notifyUser, this::publishOrderUpdated);
    }

    @Override
    public MissionResponse completeOrder(
            Long missionId, ProviderOrderCompleteRequest request, String username) {
        ProviderProfile provider = requireVerifiedProfile(username);
        Mission mission = requireFleetOrderForUpdate(missionId, provider, username, false);
        return orderAndBiddingWorkflow()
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
        return orderAndBiddingWorkflow().listOpenRfqs(requireUser(username));
    }

    @Override
    public MissionBidResponse submitRfqBid(
            Long missionId, MissionBidCreateRequest request, String username) {
        return orderAndBiddingWorkflow()
                .submitRfqBid(
                        requireVerifiedProfile(username), missionId, request, this::notifyUser);
    }

    @Override
    @Transactional(readOnly = true)
    public List<MissionBidResponse> listMyBids(String username) {
        return orderAndBiddingWorkflow().listMyBids(username);
    }

    @Override
    @Transactional(readOnly = true)
    public List<MissionBidResponse> listBidsForMission(
            Long missionId, Authentication authentication) {
        return orderAndBiddingWorkflow().listBidsForMission(missionId, authentication);
    }

    @Override
    public MissionResponse acceptMissionBid(
            Long missionId, Long bidId, Authentication authentication) {
        return orderAndBiddingWorkflow()
                .acceptMissionBid(missionId, bidId, authentication, this::notifyUser);
    }

    @Override
    @Transactional(readOnly = true)
    public ProviderWalletResponse getMyWallet(String username) {
        return onboardingAndWalletWorkflow().getMyWallet(requireMyProfile(username));
    }

    @Override
    public ProviderPayoutResponse requestPayout(PayoutCreateRequest request, String username) {
        return onboardingAndWalletWorkflow()
                .requestPayout(requireVerifiedProfile(username), request);
    }

    private void applyListingFields(
            MarketplaceListing listing, MarketplaceListingUpsertRequest request) {
        if (request.categoryServiceId() != null) {
            ServiceOffering cat =
                    serviceOfferings
                            .findById(request.categoryServiceId())
                            .orElseThrow(
                                    () ->
                                            SystemException.notFound("SERVICE_NOT_FOUND")
                                                    .at("categoryServiceId"));
            listing.setCategoryService(cat);
        } else {
            listing.setCategoryService(null);
        }
        int defaultRadius =
                SystemConfigurationOperations.intOrDefault(
                        systemConfig, "marketplace.default_service_radius_km", 100);
        MarketplaceProviderOperations.applyListingCoreFields(listing, request, defaultRadius);
    }

    private MarketplaceListing requireOwnedListing(Long listingId, ProviderProfile provider) {
        return listings.findWithDetailsById(listingId)
                .filter(l -> !l.isDeleted())
                .filter(
                        l ->
                                l.getProvider() != null
                                        && Objects.equals(
                                                l.getProvider().getId(), provider.getId()))
                .orElseThrow(() -> SystemException.notFound("LISTING_NOT_FOUND"));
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

    private static String trimOrNull(String value) {
        return MarketplaceProviderOperations.trimOrNull(value);
    }
}
