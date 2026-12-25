package com.uav.platform.service.impl;

import com.uav.platform.common.util.OrderStatusGroups;
import com.uav.platform.common.util.SecureTokens;
import com.uav.platform.dao.IEquipmentDao;
import com.uav.platform.dao.IMarketplaceListingDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IProviderDocumentDao;
import com.uav.platform.dao.IProviderPilotDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IServiceOfferingDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.CreateListingFromTemplateRequest;
import com.uav.platform.dto.request.ProviderOrderAssignRequest;
import com.uav.platform.dto.request.ProviderPilotPatchRequest;
import com.uav.platform.dto.request.ProviderPilotUpsertRequest;
import com.uav.platform.dto.request.ProviderUavUpdateRequest;
import com.uav.platform.dto.response.MarketplaceListingResponse;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.dto.response.ProviderDocumentResponse;
import com.uav.platform.dto.response.ProviderPilotResponse;
import com.uav.platform.dto.response.ProviderUavResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Equipment;
import com.uav.platform.entity.MarketplaceListing;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionEvent;
import com.uav.platform.entity.ProviderPilot;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.ServiceOffering;
import com.uav.platform.entity.Uav;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.EquipmentStatus;
import com.uav.platform.enums.ListingModerationStatus;
import com.uav.platform.enums.ListingType;
import com.uav.platform.enums.MissionEventType;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.MissionType;
import com.uav.platform.enums.PricingModel;
import com.uav.platform.enums.ProviderOrderStatus;
import com.uav.platform.enums.ProviderPilotStatus;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.enums.UavStatus;
import com.uav.platform.enums.UserRole;
import com.uav.platform.enums.UserStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MarketplaceMapper;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.MarketplaceProviderFleetService;
import com.uav.platform.service.MissionResourceService;
import com.uav.platform.specification.MissionSpecifications;
import com.uav.platform.transport.RealtimeEventBroadcaster;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Transactional
public class MarketplaceProviderFleetServiceImpl implements MarketplaceProviderFleetService {

    private final IProviderProfileDao providers;
    private final IProviderDocumentDao documents;
    private final IProviderPilotDao pilots;
    private final IMarketplaceListingDao listings;
    private final IServiceOfferingDao serviceOfferings;
    private final IUavDao uavs;
    private final IEquipmentDao equipmentDao;
    private final IMissionDao missions;
    private final IMissionEventDao missionEvents;
    private final IUserDao users;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService audit;
    private final MissionResourceService resources;
    private final MarketplaceMapper mapper;
    private final MissionMapper missionMapper;

    @Autowired(required = false)
    private RealtimeEventBroadcaster realtime;

    @Autowired(required = false)
    private NotificationBroadcastOperations notificationBroadcast;

    @Autowired(required = false)
    private MarketplaceEscrowService escrowService;

    @Override
    @Transactional(readOnly = true)
    public List<ProviderDocumentResponse> listMyDocuments(String username) {
        ProviderProfile provider = resolveProfile(username).orElse(null);
        if (provider == null) {
            return List.of();
        }
        return documents.findByProviderIdOrderByCreatedAtDesc(provider.getId()).stream()
                .map(mapper::toDocumentResponse)
                .toList();
    }

    @Override
    public MarketplaceListingResponse createListingFromTemplate(
            CreateListingFromTemplateRequest request, String username) {
        ProviderProfile provider = requireMyProfile(username);
        if (provider.getVerificationStatus() == ProviderVerificationStatus.SUSPENDED) {
            throw SystemException.forbidden("Đối tác đang bị tạm đình chỉ.", "PROVIDER_SUSPENDED");
        }
        ServiceOffering template =
                serviceOfferings
                        .findById(request.serviceOfferingId())
                        .orElseThrow(
                                () ->
                                        SystemException.notFound(
                                                        "Không tìm thấy mẫu dịch vụ.",
                                                        "SERVICE_TEMPLATE_NOT_FOUND")
                                                .at("serviceOfferingId"));

        String title =
                trimOrNull(request.title()) != null ? request.title().trim() : template.getName();
        MissionType missionType = mapMissionType(template.getCode());
        PricingModel pricingModel =
                request.pricingModel() != null
                        ? request.pricingModel()
                        : ("DATA_COLLECTION".equalsIgnoreCase(template.getCode())
                                ? PricingModel.PER_HECTARE
                                : PricingModel.PER_HOUR);
        BigDecimal defaultPrice =
                pricingModel == PricingModel.PER_HECTARE
                        ? new BigDecimal("450000")
                        : new BigDecimal("2800000");
        BigDecimal basePrice =
                request.basePriceVnd() != null && request.basePriceVnd().signum() > 0
                        ? request.basePriceVnd().setScale(0, RoundingMode.HALF_UP)
                        : defaultPrice;

        MarketplaceListing listing = new MarketplaceListing();
        listing.setProvider(provider);
        listing.setCategoryService(template);
        listing.setSlug(
                MarketplaceSlugOperations.uniqueSlug(title, "listing", listings::existsBySlug));
        listing.setTitle(title);
        listing.setSummary(
                template.getDescription() != null && !template.getDescription().isBlank()
                        ? truncate(template.getDescription().trim(), 500)
                        : "Gói dịch vụ bay theo mẫu chuẩn trên nền tảng UAV PAS — dữ liệu minh hoạ.");
        listing.setDescription(
                template.getDescription() != null && !template.getDescription().isBlank()
                        ? template.getDescription().trim()
                        : "Dịch vụ triển khai theo mẫu kỹ thuật của nền tảng — minh hoạ.");
        listing.setListingType(
                "UAV_RENTAL".equalsIgnoreCase(template.getCode())
                        ? ListingType.WET_LEASE
                        : ListingType.FLIGHT_SERVICE);
        listing.setMissionType(missionType);
        listing.setPricingModel(pricingModel);
        listing.setBasePriceVnd(basePrice);
        listing.setMinBookingUnits(
                request.minBookingUnits() != null && request.minBookingUnits().signum() > 0
                        ? request.minBookingUnits()
                        : BigDecimal.ONE);
        listing.setSecurityDepositVnd(BigDecimal.ZERO);
        listing.setProvince(
                trimOrNull(request.province()) != null
                        ? request.province().trim()
                        : (provider.getProvince() != null ? provider.getProvince() : "Toàn quốc"));
        listing.setServiceRadiusKm(
                request.serviceRadiusKm() != null && request.serviceRadiusKm() > 0
                        ? request.serviceRadiusKm()
                        : Math.max(50, provider.getServiceRadiusKm()));
        listing.setEquipmentSpecs(
                trimOrNull(request.equipmentSpecs()) != null
                        ? request.equipmentSpecs().trim()
                        : (template.getSensors() != null && !template.getSensors().isBlank()
                                ? "Cảm biến hỗ trợ: " + template.getSensors()
                                : "Tàu bay đa cánh quạt cảm biến quang học — minh hoạ"));
        listing.setDeliverablesSummary(
                trimOrNull(request.deliverablesSummary()) != null
                        ? request.deliverablesSummary().trim()
                        : "Ảnh chụp thực địa, bản đồ trực quan & biên bản bàn giao số — minh hoạ");
        listing.setCoverImageUrl(validateOptionalHttpUrl(request.coverImageUrl()));
        listing.setOnSiteSlaHours(
                request.onSiteSlaHours() != null
                        ? request.onSiteSlaHours()
                        : (template.getOnSiteHours() != null ? template.getOnSiteHours() : 24));
        listing.setDeliverySlaHours(
                request.deliverySlaHours() != null
                        ? request.deliverySlaHours()
                        : (template.getDeliveryHours() != null ? template.getDeliveryHours() : 48));
        listing.setModerationStatus(
                Boolean.FALSE.equals(request.submitForReview())
                        ? ListingModerationStatus.DRAFT
                        : ListingModerationStatus.PENDING_REVIEW);
        listing.setDeleted(false);

        MarketplaceListing saved = listings.save(listing);
        audit.record(
                provider.getUser() != null ? provider.getUser().getId() : null,
                username,
                AuditAction.CREATE,
                "MARKETPLACE_LISTING",
                saved.getId().toString(),
                "template=" + template.getCode());
        if (notificationBroadcast != null
                && saved.getModerationStatus() == ListingModerationStatus.PENDING_REVIEW) {
            notificationBroadcast.notifyAdmins(
                    username,
                    "Gian hàng chờ duyệt: " + saved.getTitle(),
                    "Gian hàng \"" + saved.getTitle() + "\" vừa được gửi kiểm duyệt.",
                    com.uav.platform.enums.NotificationType.SYSTEM,
                    "LISTING",
                    saved.getId());
        }
        return mapper.toListingResponse(saved);
    }

    @Override
    public void deleteListing(Long listingId, String username) {
        ProviderProfile provider = requireMyProfile(username);
        MarketplaceListing listing =
                listings.findWithDetailsById(listingId)
                        .filter(l -> !l.isDeleted())
                        .orElseThrow(() -> SystemException.notFound("LISTING_NOT_FOUND"));
        if (listing.getProvider() == null
                || !Objects.equals(listing.getProvider().getId(), provider.getId())) {
            throw SystemException.forbidden(
                    "Chỉ được xoá dịch vụ thuộc đội bay của bạn.", "LISTING_ACCESS_DENIED");
        }
        Long id = listing.getId();
        if (missions.exists(
                (root, query, cb) ->
                        cb.and(
                                cb.equal(root.get("listing").get("id"), id),
                                cb.not(
                                        root.get("status")
                                                .in(
                                                        OrderStatusGroups
                                                                .TERMINAL_NON_ACTIVE_STATUSES))))) {
            throw SystemException.conflict(
                    "Không thể xoá dịch vụ đang có đơn hàng chưa kết thúc.",
                    "LISTING_HAS_OPEN_ORDERS");
        }
        listing.setModerationStatus(ListingModerationStatus.PAUSED);
        listing.setDeleted(true);
        listings.save(listing);
        audit.record(
                provider.getUser() != null ? provider.getUser().getId() : null,
                username,
                AuditAction.DELETE,
                "MARKETPLACE_LISTING",
                listing.getId().toString(),
                listing.getSlug());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProviderUavResponse> listMyUavs(String username) {
        ProviderProfile provider = resolveProfile(username).orElse(null);
        if (provider == null) {
            return List.of();
        }
        return uavs.findByProviderIdOrderByIdDesc(provider.getId()).stream()
                .filter(u -> u.getStatus() != UavStatus.INACTIVE)
                .map(mapper::toUavResponse)
                .toList();
    }

    @Override
    public ProviderUavResponse updateMyUav(
            Long uavId, ProviderUavUpdateRequest request, String username) {
        ProviderProfile provider = requireMyProfile(username);
        Uav uav = requireOwnedUav(uavId, provider);
        if (request.serialNumber() != null && !request.serialNumber().isBlank()) {
            String nextSerial = request.serialNumber().trim();
            if (!nextSerial.equals(uav.getSerialNumber())
                    && uavs.existsBySerialNumber(nextSerial)) {
                throw SystemException.conflict("Số serial UAV đã tồn tại trên hệ thống.")
                        .at("serialNumber");
            }
            uav.setSerialNumber(nextSerial);
        }
        if (request.model() != null && !request.model().isBlank()) {
            uav.setModel(request.model().trim());
        }
        if (request.manufacturer() != null && !request.manufacturer().isBlank()) {
            uav.setManufacturer(request.manufacturer().trim());
        }
        if (request.registrationNumber() != null && !request.registrationNumber().isBlank()) {
            uav.setRegistrationNumber(request.registrationNumber().trim());
        }
        if (request.maxTakeoffWeightKg() != null) {
            uav.setMaxTakeoffWeightKg(request.maxTakeoffWeightKg());
        }
        if (request.status() != null) {
            if (request.status() != UavStatus.IN_USE
                    && missions.findFirstByUavIdAndStatusOrderByIdDesc(
                                    uav.getId(), MissionStatus.IN_PROGRESS)
                            .isPresent()) {
                throw SystemException.conflict(
                        "Không thể đổi trạng thái khi UAV đang thực hiện chuyến bay.",
                        "UAV_CURRENTLY_IN_FLIGHT");
            }
            uav.setStatus(request.status());
        }
        return mapper.toUavResponse(uavs.save(uav));
    }

    @Override
    public void deleteMyUav(Long uavId, String username) {
        ProviderProfile provider = requireMyProfile(username);
        Uav uav = requireOwnedUav(uavId, provider);
        if (missions.existsByUavIdAndStatusNotIn(
                uav.getId(), OrderStatusGroups.TERMINAL_NON_ACTIVE_STATUSES)) {
            throw SystemException.conflict(
                    "Không thể xoá UAV đang được phân công trong đơn hàng chưa kết thúc.",
                    "UAV_IN_ACTIVE_ORDER");
        }
        for (ProviderPilot pilot :
                pilots.findByProviderIdAndDeletedFalseOrderByCreatedAtDesc(provider.getId())) {
            if (pilot.getAssignedUav() != null
                    && Objects.equals(pilot.getAssignedUav().getId(), uav.getId())) {
                pilot.setAssignedUav(null);
                pilots.save(pilot);
            }
        }
        uav.setProvider(null);
        uav.setStatus(UavStatus.INACTIVE);
        uavs.save(uav);
        audit.record(
                provider.getUser() != null ? provider.getUser().getId() : null,
                username,
                AuditAction.DELETE,
                "PROVIDER_UAV",
                uav.getId().toString(),
                uav.getSerialNumber());
    }

    @Override
    public void deleteMyEquipment(Long equipmentId, String username) {
        ProviderProfile provider = requireMyProfile(username);
        Equipment eq =
                equipmentDao
                        .findById(equipmentId)
                        .filter(
                                e ->
                                        e.getProvider() != null
                                                && Objects.equals(
                                                        e.getProvider().getId(), provider.getId()))
                        .orElseThrow(() -> SystemException.notFound("EQUIPMENT_NOT_FOUND"));
        eq.setProvider(null);
        eq.setStatus(EquipmentStatus.INACTIVE);
        equipmentDao.save(eq);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProviderPilotResponse> listMyPilots(String username) {
        ProviderProfile provider = resolveProfile(username).orElse(null);
        if (provider == null) {
            return List.of();
        }
        return pilots.findByProviderIdAndDeletedFalseOrderByCreatedAtDesc(provider.getId()).stream()
                .map(p -> mapper.toPilotResponse(p, countCompletedForPilot(p)))
                .toList();
    }

    @Override
    public ProviderPilotResponse createPilot(ProviderPilotUpsertRequest request, String username) {
        ProviderProfile provider = requireVerifiedProfile(username);
        Long requestedUserId =
                request.pilotUserId() != null ? request.pilotUserId() : request.userId();
        AppUser pilotUser = resolveOrCreatePilotUser(provider, requestedUserId, request);

        ProviderPilot pilot = new ProviderPilot();
        pilot.setProvider(provider);
        pilot.setPilotUser(pilotUser);
        pilot.setFullName(request.fullName().trim());
        pilot.setEmail(trimOrNull(request.email()));
        pilot.setPhone(trimOrNull(request.phone()));
        pilot.setLicenseNumber(trimOrNull(request.licenseNumber()));
        pilot.setLicenseClass(request.licenseClass());
        pilot.setLicenseExpiresOn(request.licenseExpiresOn());
        pilot.setSpecialization(trimOrNull(request.specialization()));
        pilot.setPilotStatus(
                request.status() != null ? request.status() : ProviderPilotStatus.AVAILABLE);
        if (request.assignedUavId() != null) {
            pilot.setAssignedUav(requireOwnedUav(request.assignedUavId(), provider));
        }
        pilot.setDeleted(false);
        ProviderPilot saved = pilots.save(pilot);
        audit.record(
                provider.getUser() != null ? provider.getUser().getId() : null,
                username,
                AuditAction.CREATE,
                "PROVIDER_PILOT",
                saved.getId().toString(),
                saved.getFullName());
        return mapper.toPilotResponse(saved, countCompletedForPilot(saved));
    }

    @Override
    public ProviderPilotResponse updatePilot(
            Long pilotId, ProviderPilotPatchRequest request, String username) {
        ProviderProfile provider = requireMyProfile(username);
        ProviderPilot pilot =
                pilots.findByIdAndProviderIdAndDeletedFalse(pilotId, provider.getId())
                        .orElseThrow(() -> SystemException.notFound("PILOT_NOT_FOUND"));
        if (request.fullName() != null && !request.fullName().isBlank()) {
            pilot.setFullName(request.fullName().trim());
        }
        if (request.email() != null) {
            pilot.setEmail(trimOrNull(request.email()));
        }
        if (request.phone() != null) {
            pilot.setPhone(trimOrNull(request.phone()));
        }
        if (request.licenseNumber() != null) {
            if (request.licenseNumber().isBlank()) {
                throw SystemException.badRequest(
                                "Số giấy phép/chứng chỉ điều khiển UAV của kỹ sư là bắt buộc.",
                                "VALIDATION_ERROR")
                        .at("licenseNumber");
            }
            pilot.setLicenseNumber(request.licenseNumber().trim());
        }
        if (request.licenseClass() != null) {
            pilot.setLicenseClass(request.licenseClass());
        }
        if (request.licenseExpiresOn() != null) {
            pilot.setLicenseExpiresOn(request.licenseExpiresOn());
        }
        if (request.specialization() != null) {
            pilot.setSpecialization(trimOrNull(request.specialization()));
        }
        if (request.status() != null) {
            pilot.setPilotStatus(request.status());
        }
        if (request.assignedUavId() != null) {
            pilot.setAssignedUav(requireOwnedUav(request.assignedUavId(), provider));
        }
        ProviderPilot saved = pilots.save(pilot);
        return mapper.toPilotResponse(saved, countCompletedForPilot(saved));
    }

    @Override
    public void deletePilot(Long pilotId, String username) {
        ProviderProfile provider = requireMyProfile(username);
        ProviderPilot pilot =
                pilots.findById(pilotId)
                        .filter(p -> !p.isDeleted())
                        .orElseThrow(() -> SystemException.notFound("PILOT_NOT_FOUND"));
        if (pilot.getProvider() == null
                || !Objects.equals(pilot.getProvider().getId(), provider.getId())) {
            throw SystemException.forbidden(
                    "Chỉ được thao tác trên kỹ sư thuộc đội bay của bạn.",
                    "PROVIDER_PILOT_MISMATCH");
        }
        if (pilot.getPilotStatus() == ProviderPilotStatus.IN_FLIGHT
                || (pilot.getPilotUser() != null
                        && missions.exists(
                                (root, query, cb) ->
                                        cb.and(
                                                cb.equal(
                                                        root.get("operator").get("id"),
                                                        pilot.getPilotUser().getId()),
                                                cb.not(
                                                        root.get("status")
                                                                .in(
                                                                        OrderStatusGroups
                                                                                .TERMINAL_NON_ACTIVE_STATUSES)))))) {
            throw SystemException.conflict(
                    "Không thể xoá kỹ sư đang bay hoặc đang được phân công trong đơn hàng chưa kết thúc.",
                    "PILOT_IN_ACTIVE_ORDER");
        }
        pilot.setPilotStatus(ProviderPilotStatus.OFF_DUTY);
        pilot.setAssignedUav(null);
        pilot.setDeleted(true);
        pilots.save(pilot);
        audit.record(
                provider.getUser() != null ? provider.getUser().getId() : null,
                username,
                AuditAction.DELETE,
                "PROVIDER_PILOT",
                pilot.getId().toString(),
                pilot.getFullName());
    }

    @Override
    @Transactional(readOnly = true)
    public MissionResponse getMyOrder(Long missionId, String username) {
        ProviderProfile provider =
                resolveProfile(username)
                        .orElseThrow(
                                () ->
                                        SystemException.forbidden(
                                                "Tài khoản không thuộc đội bay nào.",
                                                "PROVIDER_PROFILE_REQUIRED"));
        Mission mission =
                missions.findById(missionId)
                        .orElseThrow(() -> SystemException.notFound("ORDER_NOT_FOUND"));
        if (mission.getProvider() == null
                || !Objects.equals(mission.getProvider().getId(), provider.getId())) {
            throw SystemException.forbidden(
                    "Bạn không có quyền xem đơn hàng thuộc đội bay khác.", "ORDER_ACCESS_DENIED");
        }
        if (mission.getStatus() == MissionStatus.DRAFT) {
            throw SystemException.forbidden(
                    "Đơn hàng ở trạng thái nháp chưa được khách hàng gửi.", "ORDER_ACCESS_DENIED");
        }
        if (!isFleetOwner(provider, username)
                && (mission.getOperator() == null
                        || !username.equalsIgnoreCase(mission.getOperator().getUsername()))) {
            throw SystemException.forbidden(
                    "Kỹ sư chỉ được xem đơn hàng được phân công cho chính mình.",
                    "PILOT_ORDER_ACCESS_DENIED");
        }
        return missionMapper.toResponse(mission);
    }

    @Override
    public MissionResponse assignOrder(
            Long missionId, ProviderOrderAssignRequest request, String username) {
        ProviderProfile provider = requireVerifiedProfile(username);
        Mission mission =
                missions.findByIdForUpdate(missionId)
                        .orElseThrow(() -> SystemException.notFound("ORDER_NOT_FOUND"));
        if (mission.getProvider() == null
                || !Objects.equals(mission.getProvider().getId(), provider.getId())) {
            throw SystemException.forbidden(
                    "Bạn không có quyền phân công đơn hàng thuộc đội bay khác.",
                    "ORDER_ACCESS_DENIED");
        }
        if (request == null || request.uavId() == null) {
            throw SystemException.badRequest(
                            "Vui lòng chọn tàu bay UAV phân công cho đơn hàng.", "VALIDATION_ERROR")
                    .at("uavId");
        }
        if (mission.getStatus() == MissionStatus.DRAFT) {
            throw SystemException.conflict(
                    "Đơn hàng ở trạng thái nháp chưa được khách hàng gửi, không thể phân công.",
                    "ORDER_NOT_SUBMITTED");
        }
        if (OrderStatusGroups.TERMINAL_NON_ACTIVE_STATUSES.contains(mission.getStatus())
                || mission.getStatus() == MissionStatus.IN_PROGRESS) {
            throw SystemException.conflict(
                    "Đơn hàng đang bay hoặc đã kết thúc, không thể đổi phân công.",
                    "ORDER_CANNOT_ASSIGN");
        }

        Uav uav = resources.lockUav(request.uavId());
        if (uav.getProvider() == null
                || !Objects.equals(uav.getProvider().getId(), provider.getId())) {
            throw SystemException.forbidden(
                    "Chỉ được thao tác trên UAV thuộc đội bay của bạn.", "PROVIDER_UAV_MISMATCH");
        }
        if (uav.getStatus() == UavStatus.MAINTENANCE || uav.getStatus() == UavStatus.INACTIVE) {
            throw SystemException.conflict(
                    "Thiết bị bay đang bảo trì hoặc ngừng khai thác.", "UAV_NOT_AVAILABLE");
        }
        resources.requireUavFreeFor(uav, mission);

        AppUser candidateOperator = resolveAssignedOperator(provider, request);
        AppUser assignedOperator = resources.lockOperator(candidateOperator.getId());
        resources.requireOperatorFreeFor(assignedOperator, mission);
        resources.requireFlightCredentials(
                mission, uav, assignedOperator, MarketplaceProviderOperations.flightDate(mission));
        MissionStatus previous = mission.getStatus();
        mission.setUav(uav);
        mission.setOperator(assignedOperator);
        mission.setOperatorAccepted(true);
        mission.setProviderResponseStatus(ProviderOrderStatus.ACCEPTED);
        mission.setProviderRespondedAt(LocalDateTime.now());
        if (request.note() != null && !request.note().isBlank()) {
            mission.setProviderResponseNote(request.note().trim());
        }
        mission.setStatus(MissionStatus.READY);
        Mission saved = missions.save(mission);
        if (escrowService != null) {
            escrowService.issueOrSyncEscrowInvoiceForMission(saved.getId());
        }

        missionEvents.save(
                new MissionEvent(
                        saved,
                        MissionEventType.OPERATOR_ACCEPTED,
                        assignedOperator,
                        previous,
                        MissionStatus.READY,
                        "Đã phân công kỹ sư "
                                + assignedOperator.getFullName()
                                + " & UAV "
                                + uav.getSerialNumber(),
                        trimOrNull(request.note())));

        if (realtime != null) {
            realtime.publishOrderUpdated(
                    saved.getId(),
                    saved.getStatus().name(),
                    OrderStatusGroups.SCHEDULED,
                    saved.getCustomer() != null ? saved.getCustomer().getId() : null,
                    provider.getUser() != null ? provider.getUser().getId() : null,
                    assignedOperator.getId());
        }

        return missionMapper.toResponse(saved);
    }

    private AppUser resolveAssignedOperator(
            ProviderProfile provider, ProviderOrderAssignRequest request) {
        if (request.pilotId() != null) {
            ProviderPilot pilot =
                    pilots.findByIdAndProviderIdAndDeletedFalse(request.pilotId(), provider.getId())
                            .orElseThrow(
                                    () ->
                                            SystemException.forbidden(
                                                    "Kỹ sư không thuộc đội bay của bạn.",
                                                    "PROVIDER_PILOT_MISMATCH"));
            requirePilotAvailable(pilot);
            if (pilot.getPilotUser() != null) {
                return pilot.getPilotUser();
            }
        }
        if (request.pilotUserId() != null) {
            List<ProviderPilot> linked =
                    pilots.findByPilotUserIdAndDeletedFalse(request.pilotUserId());
            for (ProviderPilot p : linked) {
                if (p.getProvider() != null
                        && Objects.equals(p.getProvider().getId(), provider.getId())
                        && p.getPilotUser() != null) {
                    requirePilotAvailable(p);
                    return p.getPilotUser();
                }
            }
            Optional<ProviderPilot> byPilotRowId =
                    pilots.findByIdAndProviderIdAndDeletedFalse(
                            request.pilotUserId(), provider.getId());
            if (byPilotRowId.isPresent() && byPilotRowId.get().getPilotUser() != null) {
                requirePilotAvailable(byPilotRowId.get());
                return byPilotRowId.get().getPilotUser();
            }
            if (provider.getUser() != null
                    && Objects.equals(provider.getUser().getId(), request.pilotUserId())) {
                return provider.getUser();
            }
            throw SystemException.forbidden(
                    "Kỹ sư được chọn không thuộc đội bay của bạn.", "PROVIDER_PILOT_MISMATCH");
        }
        return provider.getUser();
    }

    private static void requirePilotAvailable(ProviderPilot pilot) {
        if (pilot.getPilotStatus() == ProviderPilotStatus.MAINTENANCE
                || pilot.getPilotStatus() == ProviderPilotStatus.OFF_DUTY) {
            throw SystemException.conflict(
                            "Kỹ sư đang bảo trì hoặc nghỉ phép. Vui lòng chọn kỹ sư khác.",
                            "PILOT_NOT_AVAILABLE")
                    .at("pilotId");
        }
    }

    private AppUser resolveOrCreatePilotUser(
            ProviderProfile provider, Long requestedUserId, ProviderPilotUpsertRequest request) {
        Long ownerId = provider.getUser() != null ? provider.getUser().getId() : null;
        if (requestedUserId != null) {
            AppUser existing =
                    users.findById(requestedUserId)
                            .orElseThrow(() -> SystemException.notFound("PILOT_USER_NOT_FOUND"));
            requireLinkablePilotUser(existing, ownerId, provider.getId());
            return existing;
        }
        String email = trimOrNull(request.email());
        if (email != null) {
            Optional<AppUser> existing = users.findByEmail(email);
            if (existing.isPresent()) {
                requireLinkablePilotUser(existing.get(), ownerId, provider.getId());
                return existing.get();
            }
        }
        String phone = trimOrNull(request.phone());
        if (phone != null && users.existsByPhoneNumber(phone)) {
            throw SystemException.conflict(
                            "Số điện thoại đã được sử dụng bởi tài khoản khác.",
                            "PHONE_ALREADY_EXISTS")
                    .at("phone");
        }
        String generatedUsername = "pilot_" + provider.getId() + "_" + SecureTokens.hex(3);
        String generatedEmail = email != null ? email : generatedUsername + "@fleet.uav.local";
        AppUser created = new AppUser();
        created.setUsername(generatedUsername);
        created.setEmail(generatedEmail);
        created.setFullName(request.fullName().trim());
        created.setPhoneNumber(phone);
        created.setPasswordHash(passwordEncoder.encode(SecureTokens.base64Url(18)));
        created.setRole(UserRole.ROLE_PILOT);
        created.setStatus(UserStatus.ACTIVE);
        created.setEmailVerified(false);
        return users.save(created);
    }

    private void requireLinkablePilotUser(AppUser candidate, Long ownerId, Long providerId) {
        if (ownerId != null && Objects.equals(candidate.getId(), ownerId)) {
            return;
        }
        UserRole role = candidate.getRole();
        if (role == UserRole.ROLE_ADMIN
                || role == UserRole.ROLE_COMMANDER
                || role == UserRole.ROLE_OPERATOR) {
            throw SystemException.forbidden(
                    "Không thể gắn tài khoản quản trị, chỉ huy hoặc điều hành viên nội bộ làm phi công đội bay.",
                    "PILOT_USER_FORBIDDEN");
        }
        boolean belongsToOtherFleet =
                candidate.getId() != null
                        && pilots.findByPilotUserIdAndDeletedFalse(candidate.getId()).stream()
                                .anyMatch(
                                        p ->
                                                p.getProvider() != null
                                                        && !Objects.equals(
                                                                p.getProvider().getId(),
                                                                providerId));
        if (!belongsToOtherFleet && candidate.getUsername() != null) {
            belongsToOtherFleet =
                    providers
                            .findByUserUsername(candidate.getUsername())
                            .filter(p -> !Objects.equals(p.getId(), providerId))
                            .isPresent();
        }
        if (belongsToOtherFleet) {
            throw SystemException.conflict(
                    "Tài khoản kỹ sư này đang thuộc một đội bay khác.",
                    "PILOT_ALREADY_IN_OTHER_FLEET");
        }
    }

    private long countCompletedForPilot(ProviderPilot pilot) {
        if (pilot.getPilotUser() == null || pilot.getPilotUser().getId() == null) {
            return 0L;
        }
        return missions.count(
                MissionSpecifications.hasOperator(pilot.getPilotUser().getId())
                        .and(MissionSpecifications.hasStatus(MissionStatus.COMPLETED)));
    }

    private Uav requireOwnedUav(Long uavId, ProviderProfile provider) {
        return uavs.findById(uavId)
                .filter(u -> u.getStatus() != UavStatus.INACTIVE)
                .filter(
                        u ->
                                u.getProvider() != null
                                        && Objects.equals(
                                                u.getProvider().getId(), provider.getId()))
                .orElseThrow(
                        () ->
                                SystemException.forbidden(
                                        "Chỉ được thao tác trên UAV thuộc đội bay của bạn.",
                                        "PROVIDER_UAV_MISMATCH"));
    }

    private Optional<ProviderProfile> resolveProfile(String username) {
        Optional<ProviderProfile> owned = providers.findByUserUsername(username);
        if (owned.isPresent()) {
            return owned;
        }
        return users.findByUsername(username)
                .flatMap(
                        u ->
                                pilots.findByPilotUserIdAndDeletedFalse(u.getId()).stream()
                                        .map(ProviderPilot::getProvider)
                                        .filter(Objects::nonNull)
                                        .findFirst());
    }

    private boolean isFleetOwner(ProviderProfile provider, String username) {
        return provider != null
                && provider.getUser() != null
                && username != null
                && username.equalsIgnoreCase(provider.getUser().getUsername());
    }

    private ProviderProfile requireMyProfile(String username) {
        ProviderProfile profile =
                resolveProfile(username)
                        .orElseThrow(
                                () ->
                                        SystemException.forbidden(
                                                "Tài khoản không thuộc đội bay nào.",
                                                "PROVIDER_PROFILE_REQUIRED"));
        if (!isFleetOwner(profile, username)) {
            throw SystemException.forbidden(
                    "Chỉ chủ đội bay mới có quyền quản trị tài nguyên đội bay.",
                    "FLEET_OWNER_REQUIRED");
        }
        return profile;
    }

    private ProviderProfile requireVerifiedProfile(String username) {
        ProviderProfile profile = requireMyProfile(username);
        if (profile.getVerificationStatus() != ProviderVerificationStatus.VERIFIED) {
            throw SystemException.forbidden(
                    "Hồ sơ đối tác cần được xác minh để thực hiện thao tác này.",
                    "PROVIDER_NOT_VERIFIED");
        }
        return profile;
    }

    private static MissionType mapMissionType(String code) {
        if (code == null) {
            return MissionType.AREA_INSPECTION;
        }
        return switch (code.toUpperCase()) {
            case "UAV_RENTAL" -> MissionType.UAV_RENTAL;
            case "AREA_INSPECTION" -> MissionType.AREA_INSPECTION;
            case "AERIAL_RECORDING" -> MissionType.AERIAL_RECORDING;
            case "DATA_COLLECTION" -> MissionType.DATA_COLLECTION;
            default -> MissionType.OTHER;
        };
    }

    private static String validateOptionalHttpUrl(String raw) {
        String trimmed = trimOrNull(raw);
        if (trimmed == null) {
            return null;
        }
        if (trimmed.matches("^/api/v1/public/marketplace/covers/\\d+$")) {
            return trimmed;
        }
        try {
            URI uri = new URI(trimmed);
            String scheme = uri.getScheme();
            if (scheme == null
                    || !(scheme.equalsIgnoreCase("https") || scheme.equalsIgnoreCase("http"))
                    || uri.getHost() == null
                    || uri.getHost().isBlank()) {
                throw new IllegalArgumentException();
            }
            return trimmed;
        } catch (Exception ex) {
            throw SystemException.badRequest(
                            "Địa chỉ liên kết phải bắt đầu bằng https:// hoặc http:// hợp lệ.",
                            "INVALID_EXTERNAL_URL")
                    .at("coverImageUrl");
        }
    }

    private static String truncate(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }

    private static String trimOrNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
