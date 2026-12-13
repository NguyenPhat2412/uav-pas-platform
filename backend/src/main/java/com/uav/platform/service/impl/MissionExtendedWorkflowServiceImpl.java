package com.uav.platform.service.impl;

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
import com.uav.platform.dto.request.CreateNotificationRequest;
import com.uav.platform.dto.request.MissionPreflightUpsertRequest;
import com.uav.platform.dto.request.MissionReviewUpsertRequest;
import com.uav.platform.dto.request.ResourceAssignmentRequest;
import com.uav.platform.dto.response.AirspaceCheckResponse;
import com.uav.platform.dto.response.FlightPlanResponse;
import com.uav.platform.dto.response.MissionDispatchCandidatesResponse;
import com.uav.platform.dto.response.MissionInspectionReportResponse;
import com.uav.platform.dto.response.MissionMediaResponse;
import com.uav.platform.dto.response.MissionPreflightResponse;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.dto.response.MissionReviewResponse;
import com.uav.platform.dto.response.OperatorLogbookResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Equipment;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionEquipmentReservation;
import com.uav.platform.entity.MissionEvent;
import com.uav.platform.entity.MissionPreflightLog;
import com.uav.platform.entity.MissionReview;
import com.uav.platform.entity.Station;
import com.uav.platform.entity.Uav;
import com.uav.platform.entity.UavTelemetry;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.MissionEventType;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.RepairStatus;
import com.uav.platform.enums.UserRole;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.AirspaceService;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.MissionBillingService;
import com.uav.platform.service.MissionDispatchService;
import com.uav.platform.service.MissionExtendedWorkflowService;
import com.uav.platform.service.MissionLifecycleService;
import com.uav.platform.service.MissionResourceService;
import com.uav.platform.service.NotificationService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.QuotaService;
import com.uav.platform.specification.MissionSpecifications;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import tools.jackson.databind.json.JsonMapper;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

@Slf4j
@Service
@Transactional
public class MissionExtendedWorkflowServiceImpl implements MissionExtendedWorkflowService {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private static final Set<MissionStatus> PREFLIGHT_ALLOWED_STATUSES =
            Set.of(
                    MissionStatus.CONFIRMED,
                    MissionStatus.RESOURCE_RESERVED,
                    MissionStatus.READY,
                    MissionStatus.IN_PROGRESS);

    private static final Set<RepairStatus> ACTIVE_REPAIR_STATUSES =
            Set.of(RepairStatus.OPEN, RepairStatus.IN_PROGRESS);

    private final IMissionDao missions;
    private final IMissionEventDao events;
    private final IMissionReviewDao reviews;
    private final IMissionPreflightLogDao preflightLogs;
    private final IMissionEquipmentReservationDao reservations;
    private final IStationDao stations;
    private final IUavDao uavs;
    private final IUavTelemetryDao telemetry;
    private final IEquipmentDao equipmentDao;
    private final IUserDao users;
    private final MissionAccessService access;
    private final MissionLifecycleService lifecycle;
    private final MissionDispatchService dispatch;
    private final MissionResourceService resources;
    private final MissionBillingService billing;
    private final QuotaService quotaService;
    private final AuditLogService audit;
    private final MissionMapper missionMapper;
    private final PermissionService permissionService;
    private final ObjectProvider<AirspaceService> airspace;
    private final ObjectProvider<NotificationService> notifications;

    @Autowired(required = false)
    private NotificationEventOperations notificationEvents;

    private final IRepairOrderDao repairOrders;

    @Autowired(required = false)
    private com.uav.platform.service.MarketplaceEscrowService marketplaceEscrow;

    @Autowired(required = false)
    private com.uav.platform.transport.RealtimeEventBroadcaster realtime;

    public MissionExtendedWorkflowServiceImpl(
            IMissionDao missions,
            IMissionEventDao events,
            IMissionReviewDao reviews,
            IMissionPreflightLogDao preflightLogs,
            IMissionEquipmentReservationDao reservations,
            IStationDao stations,
            IUavDao uavs,
            IUavTelemetryDao telemetry,
            IEquipmentDao equipmentDao,
            IUserDao users,
            MissionAccessService access,
            MissionLifecycleService lifecycle,
            MissionDispatchService dispatch,
            MissionResourceService resources,
            MissionBillingService billing,
            QuotaService quotaService,
            AuditLogService audit,
            MissionMapper missionMapper,
            PermissionService permissionService,
            ObjectProvider<AirspaceService> airspace,
            ObjectProvider<NotificationService> notifications) {
        this(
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
                airspace,
                notifications,
                null);
    }

    @Autowired
    public MissionExtendedWorkflowServiceImpl(
            IMissionDao missions,
            IMissionEventDao events,
            IMissionReviewDao reviews,
            IMissionPreflightLogDao preflightLogs,
            IMissionEquipmentReservationDao reservations,
            IStationDao stations,
            IUavDao uavs,
            IUavTelemetryDao telemetry,
            IEquipmentDao equipmentDao,
            IUserDao users,
            MissionAccessService access,
            MissionLifecycleService lifecycle,
            MissionDispatchService dispatch,
            MissionResourceService resources,
            MissionBillingService billing,
            QuotaService quotaService,
            AuditLogService audit,
            MissionMapper missionMapper,
            PermissionService permissionService,
            ObjectProvider<AirspaceService> airspace,
            ObjectProvider<NotificationService> notifications,
            IRepairOrderDao repairOrders) {
        this.missions = missions;
        this.events = events;
        this.reviews = reviews;
        this.preflightLogs = preflightLogs;
        this.reservations = reservations;
        this.stations = stations;
        this.uavs = uavs;
        this.telemetry = telemetry;
        this.equipmentDao = equipmentDao;
        this.users = users;
        this.access = access;
        this.lifecycle = lifecycle;
        this.dispatch = dispatch;
        this.resources = resources;
        this.billing = billing;
        this.quotaService = quotaService;
        this.audit = audit;
        this.missionMapper = missionMapper;
        this.permissionService = permissionService;
        this.airspace = airspace;
        this.notifications = notifications;
        this.repairOrders = repairOrders;
    }

    @Override
    public MissionResponse cloneMission(Long id, Authentication authentication) {
        Mission source = access.accessible(id, authentication);
        AppUser actor = access.user(authentication.getName());
        AppUser targetCustomer =
                access.hasAuthority(authentication, "MISSION_VIEW_ALL")
                                && source.getCustomer() != null
                        ? source.getCustomer()
                        : actor;

        LocalDateTime now = LocalDateTime.now().withSecond(0).withNano(0);
        LocalDateTime nextStart = MissionCloneOperations.nextStart(source, now, LocalDate.now());
        LocalDateTime nextEnd =
                nextStart.plusMinutes(MissionCloneOperations.durationMinutes(source));
        MissionInputOperations.checkSchedule(nextStart, nextEnd, now);

        if (quotaService != null && targetCustomer.getId() != null) {
            quotaService.checkCanSchedule(
                    targetCustomer.getId(),
                    billing.calculateDurationHours(nextStart, nextEnd),
                    null);
        }

        Mission draft = MissionCloneOperations.draft(source, targetCustomer, nextStart, nextEnd);
        draft.setCode(lifecycle.nextCode(nextStart.getYear()));

        FlightPlanResponse storedPlan = FlightPlanOperations.read(draft.getFlightPlan());
        AirspaceService airspaceService = airspace == null ? null : airspace.getIfAvailable();
        AirspaceCheckResponse check = null;
        if (airspaceService != null) {
            var checkReq =
                    MissionPermitOperations.toCheckRequest(
                            storedPlan,
                            draft.getLatitude(),
                            draft.getLongitude(),
                            nextStart,
                            nextEnd);
            if (checkReq != null) {
                check = airspaceService.check(checkReq);
                MissionPermitOperations.rejectIfBlocked(check);
            }
        }
        boolean needsPermit =
                (check != null && check.requiresPermit())
                        || (storedPlan != null && storedPlan.permitSupport());
        MissionPermitOperations.updatePermitRequirement(draft, needsPermit, false);

        Mission saved = missions.save(draft);
        Map<String, Object> metaPayload = new LinkedHashMap<>();
        metaPayload.put("sourceMissionId", source.getId());
        metaPayload.put("sourceCode", source.getCode());
        String metadata = JSON.writeValueAsString(metaPayload);
        events.save(
                new MissionEvent(
                        saved,
                        MissionEventType.CLONED,
                        actor,
                        null,
                        MissionStatus.DRAFT,
                        "Cloned from " + source.getCode(),
                        metadata));
        if (audit != null) {
            audit.record(
                    actor.getId(),
                    actor.getUsername(),
                    AuditAction.CREATE,
                    "MISSION",
                    saved.getId().toString(),
                    saved.getCode() + "<-" + source.getCode());
        }
        return missionMapper.toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public MissionReviewResponse getReview(Long id, Authentication authentication) {
        Mission mission = access.accessible(id, authentication);
        return reviews.findByMissionId(id)
                .map(review -> MissionWorkflowResponseOperations.toReviewResponse(review, mission))
                .orElseGet(
                        () ->
                                new MissionReviewResponse(
                                        false,
                                        null,
                                        mission.getId(),
                                        mission.getCode(),
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        false,
                                        null,
                                        null,
                                        null));
    }

    @Override
    public MissionReviewResponse upsertReview(
            Long id, MissionReviewUpsertRequest request, Authentication authentication) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        String actorUsername = authentication == null ? null : authentication.getName();
        boolean isOwner =
                mission.getCustomer() != null
                        && Objects.equals(mission.getCustomer().getUsername(), actorUsername);
        // The review is the customer's sign-off and releases escrow: an admin may only sign off
        // internal missions that have no customer (and so no escrow), never on a customer's behalf.
        boolean internalAdminSignOff =
                mission.getCustomer() == null && access.hasAuthority(authentication, "USER_MANAGE");
        if (!isOwner && !internalAdminSignOff) {
            throw new AccessDeniedException(
                    "Chỉ khách hàng của nhiệm vụ mới được nghiệm thu và đánh giá.");
        }
        if (mission.getStatus() != MissionStatus.COMPLETED) {
            throw SystemException.conflict(
                    "Chỉ nhiệm vụ đã hoàn thành mới có thể nghiệm thu bàn giao và đánh giá.",
                    "MISSION_REVIEW_REQUIRES_COMPLETED");
        }

        if (request.deliverablesAccepted() == null) {
            throw SystemException.badRequest(
                            "Vui lòng xác nhận nghiệm thu hoặc yêu cầu bổ sung dữ liệu bàn giao.",
                            "VALIDATION_ERROR")
                    .at("deliverablesAccepted");
        }

        AppUser actor = access.user(actorUsername);
        AppUser reviewCustomer = mission.getCustomer() != null ? mission.getCustomer() : actor;
        MissionReview review =
                reviews.findByMissionId(id)
                        .orElseGet(
                                () -> {
                                    MissionReview created = new MissionReview();
                                    created.setMission(mission);
                                    created.setCustomer(reviewCustomer);
                                    return created;
                                });
        if (review.getCustomer() == null) {
            review.setCustomer(reviewCustomer);
        }
        boolean accepted = request.deliverablesAccepted();
        boolean escrowReleased =
                marketplaceEscrow != null && marketplaceEscrow.hasReleasedEscrow(mission.getId());
        if (escrowReleased && review.getId() != null) {
            throw SystemException.conflict(
                    "Khoản ký quỹ đã giải ngân cho đối tác nên đánh giá nghiệm thu không thể chỉnh sửa.",
                    "REVIEW_LOCKED");
        }
        if (!accepted && escrowReleased) {
            throw SystemException.conflict(
                    "Khoản tạm giữ (Escrow) đã được giải ngân cho đối tác nên không thể thu hồi xác nhận nghiệm thu.",
                    "ESCROW_ALREADY_RELEASED");
        }
        Integer effectiveOverall = request.effectiveOverallRating();
        if (effectiveOverall == null) {
            throw SystemException.badRequest(
                            "Chọn mức đánh giá từ 1 đến 5 sao.", "VALIDATION_ERROR")
                    .at("overallRating");
        }
        boolean creating = review.getId() == null;
        review.setOverallRating(effectiveOverall);
        review.setDataQualityRating(request.effectiveDataQualityRating());
        review.setTimelinessRating(request.effectiveTimelinessRating());
        review.setDeliverablesAccepted(accepted);
        review.setComment(
                request.comment() == null || request.comment().isBlank()
                        ? null
                        : request.comment().trim());

        MissionReview saved = reviews.save(review);
        if (marketplaceEscrow != null) {
            marketplaceEscrow.onMissionReviewed(mission.getId());
        }
        if (realtime != null) {
            realtime.publishOrderUpdated(
                    mission.getId(),
                    mission.getStatus().name(),
                    com.uav.platform.common.util.OrderStatusGroups.DELIVERED,
                    mission.getCustomer() != null ? mission.getCustomer().getId() : null,
                    mission.getProvider() != null && mission.getProvider().getUser() != null
                            ? mission.getProvider().getUser().getId()
                            : null,
                    mission.getOperator() != null ? mission.getOperator().getId() : null);
        }
        events.save(
                new MissionEvent(
                        mission,
                        MissionEventType.HANDOVER_REVIEWED,
                        actor,
                        mission.getStatus(),
                        mission.getStatus(),
                        (saved.isDeliverablesAccepted()
                                        ? "Khách hàng nghiệm thu, đánh giá "
                                        : "Khách hàng yêu cầu bổ sung, đánh giá ")
                                + saved.getOverallRating()
                                + "/5",
                        null));
        if (audit != null) {
            audit.record(
                    actor.getId(),
                    actor.getUsername(),
                    creating ? AuditAction.CREATE : AuditAction.UPDATE,
                    "MISSION_REVIEW",
                    mission.getId().toString(),
                    mission.getCode() + ":" + saved.getOverallRating() + "stars");
        }
        notifyOperatorOfReview(mission, saved);
        return MissionWorkflowResponseOperations.toReviewResponse(saved, mission);
    }

    @Override
    @Transactional(readOnly = true)
    public MissionPreflightResponse getPreflight(Long id, Authentication authentication) {
        Mission mission = access.accessible(id, authentication);
        return preflightLogs
                .findByMissionId(id)
                .map(MissionWorkflowResponseOperations::toPreflightResponse)
                .orElseGet(
                        () ->
                                new MissionPreflightResponse(
                                        false,
                                        null,
                                        mission.getId(),
                                        null,
                                        null,
                                        false,
                                        false,
                                        false,
                                        false,
                                        false,
                                        null,
                                        null,
                                        null,
                                        false,
                                        null,
                                        null));
    }

    @Override
    public MissionPreflightResponse upsertPreflight(
            Long id, MissionPreflightUpsertRequest request, Authentication authentication) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        String actorUsername = authentication == null ? null : authentication.getName();
        boolean isAssignedOperator =
                mission.getOperator() != null
                        && Objects.equals(mission.getOperator().getUsername(), actorUsername);
        if (!isAssignedOperator && !access.hasAuthority(authentication, "MISSION_CONFIRM")) {
            throw new AccessDeniedException(
                    "Only the assigned operator or commander can sign the pre-flight checklist");
        }
        if (!PREFLIGHT_ALLOWED_STATUSES.contains(mission.getStatus())) {
            throw SystemException.conflict(
                    "Trạng thái nhiệm vụ hiện tại không cho phép ký biên bản tiền bay.",
                    "MISSION_PREFLIGHT_INVALID_STATUS");
        }

        AppUser signer = access.user(actorUsername);
        boolean cleared =
                request.airframeAndPropellersSafe()
                        && request.batteryHealthy()
                        && request.gnssRtkLocked()
                        && request.weatherWithinLimits()
                        && request.airspaceAndPermitCleared()
                        && (request.measuredBatteryPct() == null
                                || request.measuredBatteryPct() >= 25)
                        && (request.satelliteCount() == null || request.satelliteCount() >= 6)
                        && (request.measuredWindMs() == null || request.measuredWindMs() <= 15.0);

        MissionPreflightLog log =
                preflightLogs
                        .findByMissionId(id)
                        .orElseGet(
                                () -> {
                                    MissionPreflightLog created = new MissionPreflightLog();
                                    created.setMission(mission);
                                    return created;
                                });
        boolean creating = log.getId() == null;
        log.setSignedBy(signer);
        log.setSignedByUsername(signer.getUsername());
        log.setSignedAt(LocalDateTime.now());
        log.setAirframeAndPropellersSafe(request.airframeAndPropellersSafe());
        log.setBatteryHealthy(request.batteryHealthy());
        log.setGnssRtkLocked(request.gnssRtkLocked());
        log.setWeatherWithinLimits(request.weatherWithinLimits());
        log.setAirspaceAndPermitCleared(request.airspaceAndPermitCleared());
        log.setMeasuredBatteryPct(request.measuredBatteryPct());
        log.setSatelliteCount(request.satelliteCount());
        log.setMeasuredWindMs(request.measuredWindMs());
        log.setClearedForTakeoff(cleared);
        log.setNotes(
                request.notes() == null || request.notes().isBlank()
                        ? null
                        : request.notes().trim());

        MissionPreflightLog saved = preflightLogs.save(log);
        events.save(
                new MissionEvent(
                        mission,
                        MissionEventType.PREFLIGHT_SIGNED,
                        signer,
                        mission.getStatus(),
                        mission.getStatus(),
                        cleared
                                ? "Pre-flight safety checklist cleared for takeoff"
                                : "Pre-flight safety checklist updated (pending clearance)",
                        null));
        if (audit != null) {
            audit.record(
                    signer.getId(),
                    signer.getUsername(),
                    creating ? AuditAction.CREATE : AuditAction.UPDATE,
                    "MISSION_PREFLIGHT",
                    mission.getId().toString(),
                    mission.getCode() + ":cleared=" + cleared);
        }
        return MissionWorkflowResponseOperations.toPreflightResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public OperatorLogbookResponse operatorLogbook(Long operatorId, Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw SystemException.unauthorized("Vui lòng đăng nhập để tiếp tục.");
        }
        AppUser caller = access.user(authentication.getName());
        AppUser target = caller;
        if (operatorId != null && !Objects.equals(operatorId, caller.getId())) {
            if (!access.hasAuthority(authentication, "MISSION_VIEW_ALL")) {
                throw new AccessDeniedException(
                        "Viewing another operator's logbook requires MISSION_VIEW_ALL");
            }
            target =
                    users.findById(operatorId)
                            .orElseThrow(
                                    () ->
                                            SystemException.notFound(
                                                    "Không tìm thấy thông tin người vận hành."));
        }

        List<Mission> operatorMissions =
                missions.findAll(
                        MissionSpecifications.hasOperator(target.getId()),
                        Sort.by(Sort.Direction.DESC, "startTime"));

        List<Long> missionIds =
                operatorMissions.stream().map(Mission::getId).filter(Objects::nonNull).toList();
        List<MissionPreflightLog> logs =
                missionIds.isEmpty() ? List.of() : preflightLogs.findByMissionIdIn(missionIds);
        List<MissionReview> missionReviews =
                missionIds.isEmpty() ? List.of() : reviews.findByMissionIdIn(missionIds);
        return MissionLogbookOperations.build(target, operatorMissions, logs, missionReviews);
    }

    @Override
    @Transactional(readOnly = true)
    public MissionDispatchCandidatesResponse dispatchCandidates(
            Long id, Authentication authentication) {
        requireDispatchViewer(authentication);
        Mission mission = access.accessible(id, authentication);

        List<MissionStatus> excluded =
                Objects.requireNonNullElse(resources.excludedStatuses(), List.of());
        List<Station> allStations = Objects.requireNonNullElse(stations.findAll(), List.of());
        List<Uav> allUavs = Objects.requireNonNullElse(uavs.findAllWithStation(), List.of());
        List<Equipment> allEquipment =
                Objects.requireNonNullElse(equipmentDao.findAllWithStation(), List.of());
        List<AppUser> operators =
                Objects.requireNonNullElse(users.findByRole(UserRole.ROLE_OPERATOR), List.of());
        List<Mission> activeMissions =
                Objects.requireNonNullElse(
                        missions.findActiveWithResourcesNotIn(excluded), List.of());
        Map<Long, Long> completedCountByOperator =
                MissionSmartDispatchOperations.parseOperatorCounts(
                        missions.countCompletedByOperator());
        Map<Long, Double> avgRatingByOperator =
                MissionSmartDispatchOperations.parseOperatorRatings(
                        reviews.averageOverallRatingByOperator());
        List<MissionEquipmentReservation> activeReservations =
                reservations == null
                        ? List.of()
                        : Objects.requireNonNullElse(
                                reservations.findByMissionIdAndReleasedFalse(id), List.of());
        List<UavTelemetry> latestTelemetry =
                telemetry == null ? List.of() : telemetry.latestPerUav();
        Set<Long> activeRepairUavIds =
                repairOrders == null
                        ? Set.of()
                        : Objects.requireNonNullElse(
                                repairOrders.findUavIdsWithStatusIn(ACTIVE_REPAIR_STATUSES),
                                Set.of());

        return MissionSmartDispatchOperations.evaluateCandidates(
                mission,
                allStations,
                allUavs,
                allEquipment,
                operators,
                activeMissions,
                completedCountByOperator,
                avgRatingByOperator,
                activeReservations,
                latestTelemetry,
                activeRepairUavIds,
                excluded,
                resources);
    }

    @Override
    public MissionResponse autoAssign(Long id, Authentication authentication) {
        requireAnyDispatchWritePermission(authentication);
        Mission mission = access.accessibleForUpdate(id, authentication);
        dispatch.ensureResourceAssignmentAllowed(mission);

        boolean needStation = mission.getStation() == null;
        boolean needUav = mission.getUav() == null;
        boolean needOperator = mission.getOperator() == null;
        boolean needEquipment =
                reservations != null && !reservations.existsByMissionIdAndReleasedFalse(id);

        if (needStation && !hasPermission(authentication, "MISSION_ASSIGN_STATION")) {
            throw new AccessDeniedException("Missing MISSION_ASSIGN_STATION permission");
        }
        if (needUav && !hasPermission(authentication, "MISSION_ASSIGN_UAV")) {
            throw new AccessDeniedException("Missing MISSION_ASSIGN_UAV permission");
        }
        if (needOperator && !hasPermission(authentication, "MISSION_ASSIGN_OPERATOR")) {
            throw new AccessDeniedException("Missing MISSION_ASSIGN_OPERATOR permission");
        }
        if (needEquipment && !hasPermission(authentication, "MISSION_RESERVE_EQUIPMENT")) {
            throw new AccessDeniedException("Missing MISSION_RESERVE_EQUIPMENT permission");
        }

        MissionDispatchCandidatesResponse plan = dispatchCandidates(id, authentication);
        if (needStation && plan.recommendedStationId() == null) {
            throw SystemException.conflict(
                    "Không tìm thấy trạm khai thác khả dụng và đồng bộ cho nhiệm vụ này.",
                    "AUTO_DISPATCH_NO_CANDIDATES");
        }

        boolean assignedAny = false;
        MissionResponse latest = missionMapper.toResponse(mission);

        if (needStation && plan.recommendedStationId() != null) {
            latest =
                    dispatch.assignStation(
                            id,
                            new ResourceAssignmentRequest(plan.recommendedStationId()),
                            authentication);
            assignedAny = true;
        }
        if (needUav && plan.recommendedUavId() != null) {
            latest =
                    dispatch.assignUav(
                            id,
                            new ResourceAssignmentRequest(plan.recommendedUavId()),
                            authentication);
            assignedAny = true;
        }
        if (needOperator && plan.recommendedOperatorId() != null) {
            latest =
                    dispatch.assignOperator(
                            id,
                            new ResourceAssignmentRequest(plan.recommendedOperatorId()),
                            authentication);
            assignedAny = true;
        }
        if (needEquipment && plan.recommendedEquipmentId() != null) {
            latest =
                    dispatch.reserveEquipment(
                            id,
                            new ResourceAssignmentRequest(plan.recommendedEquipmentId(), 1, null),
                            authentication);
            assignedAny = true;
        }

        if (!assignedAny && (needStation || needUav || needOperator || needEquipment)) {
            throw SystemException.conflict(
                    "Không tìm thấy tổ hợp nguồn lực khả dụng và không trùng khung giờ cho nhiệm vụ này.",
                    "AUTO_DISPATCH_NO_CANDIDATES");
        }
        return latest;
    }

    private boolean hasPermission(Authentication authentication, String permission) {
        return permissionService != null
                ? permissionService.has(authentication, permission)
                : access.hasAuthority(authentication, permission);
    }

    private void requireAnyDispatchWritePermission(Authentication authentication) {
        if (!hasPermission(authentication, "MISSION_ASSIGN_STATION")
                && !hasPermission(authentication, "MISSION_ASSIGN_UAV")
                && !hasPermission(authentication, "MISSION_ASSIGN_OPERATOR")
                && !hasPermission(authentication, "MISSION_RESERVE_EQUIPMENT")) {
            throw new AccessDeniedException("Auto-assign requires dispatcher write permissions");
        }
    }

    private void requireDispatchViewer(Authentication authentication) {
        if (!hasPermission(authentication, "MISSION_VIEW_ALL")
                && !hasPermission(authentication, "MISSION_CONFIRM")
                && !hasPermission(authentication, "MISSION_ASSIGN_STATION")
                && !hasPermission(authentication, "MISSION_ASSIGN_UAV")
                && !hasPermission(authentication, "MISSION_ASSIGN_OPERATOR")
                && !hasPermission(authentication, "MISSION_RESERVE_EQUIPMENT")) {
            throw new AccessDeniedException("Dispatch candidates require dispatcher permissions");
        }
    }

    private void notifyOperatorOfReview(Mission mission, MissionReview review) {
        if (mission.getOperator() == null || mission.getOperator().getId() == null) {
            return;
        }
        String title = "Khách hàng đã nghiệm thu nhiệm vụ " + mission.getCode();
        String content = "Đánh giá chất lượng bàn giao: " + review.getOverallRating() + "/5 sao.";
        if (notificationEvents != null) {
            notificationEvents.notifyUser(
                    mission.getOperator().getId(),
                    title,
                    content,
                    NotificationType.MISSION_STATUS_CHANGED,
                    "MISSION",
                    mission.getId());
            return;
        }
        NotificationService service = notifications == null ? null : notifications.getIfAvailable();
        if (service == null) {
            return;
        }
        try {
            service.sendNotification(
                    new CreateNotificationRequest(
                            mission.getOperator().getId(),
                            title,
                            content,
                            NotificationType.MISSION_STATUS_CHANGED,
                            "MISSION",
                            mission.getId()));
        } catch (RuntimeException ex) {
            log.warn(
                    "Skipped optional notification dispatch for missionId={}: {}",
                    mission.getId(),
                    ex.getMessage());
        }
    }

    @Override
    @Transactional(readOnly = true)
    public MissionInspectionReportResponse inspectionReport(
            Long id, List<MissionMediaResponse> mediaItems, Authentication authentication) {
        Mission mission = access.accessible(id, authentication);
        MissionPreflightLog preflight = preflightLogs.findByMissionId(id).orElse(null);
        MissionReview review = reviews.findByMissionId(id).orElse(null);
        boolean canSeeInternalFleet =
                hasPermission(authentication, "MISSION_VIEW_ALL")
                        || hasPermission(authentication, "MARKETPLACE_MODERATE");
        if (!canSeeInternalFleet && authentication != null && authentication.getName() != null) {
            String viewer = authentication.getName();
            if ((mission.getOperator() != null
                            && viewer.equalsIgnoreCase(mission.getOperator().getUsername()))
                    || (mission.getProvider() != null
                            && mission.getProvider().getUser() != null
                            && viewer.equalsIgnoreCase(
                                    mission.getProvider().getUser().getUsername()))) {
                canSeeInternalFleet = true;
            }
        }
        return MissionInspectionOperations.buildReport(
                mission, mediaItems, preflight, review, !canSeeInternalFleet);
    }
}
