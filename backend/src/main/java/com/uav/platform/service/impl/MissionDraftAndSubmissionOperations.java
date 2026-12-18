package com.uav.platform.service.impl;

import com.uav.platform.common.util.OrderStatusGroups;
import com.uav.platform.dao.IMarketplaceListingDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IServiceOfferingDao;
import com.uav.platform.dto.request.AirspaceCheckRequest;
import com.uav.platform.dto.request.CreateNotificationRequest;
import com.uav.platform.dto.request.MissionCreateRequest;
import com.uav.platform.dto.request.MissionUpdateRequest;
import com.uav.platform.dto.response.AirspaceCheckResponse;
import com.uav.platform.dto.response.FlightPlanResponse;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionEvent;
import com.uav.platform.entity.ServiceOffering;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.MissionEventType;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.ProviderOrderStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.MissionBillingService;
import com.uav.platform.service.MissionEventService;
import com.uav.platform.service.MissionResourceService;
import com.uav.platform.service.NotificationService;
import com.uav.platform.service.QuotaService;
import com.uav.platform.service.SystemConfigService;
import com.uav.platform.transport.RealtimeEventBroadcaster;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.core.Authentication;

import java.time.LocalDateTime;
import java.util.Locale;
import java.util.function.BiConsumer;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.function.IntFunction;

/**
 * Mission draft creation, validation, draft editing, submission and cancellation use-cases
 * extracted from {@link MissionLifecycleServiceImpl}.
 */
@Slf4j
final class MissionDraftAndSubmissionOperations {

    private final IMissionDao missions;
    private final IServiceOfferingDao services;
    private final AuditLogService audit;
    private final IMissionEventDao events;
    private final QuotaService quotaService;
    private final MissionAccessService access;
    private final MissionEventService missionEvents;
    private final MissionResourceService resources;
    private final MissionBillingService billing;
    private final MissionMapper missionMapper;
    private final ObjectProvider<NotificationService> notifications;
    private final NotificationEventOperations notificationEvents;
    private final IMarketplaceListingDao marketplaceListings;
    private final MarketplaceEscrowService marketplaceEscrow;
    private final SystemConfigService systemConfig;
    private final RealtimeEventBroadcaster realtime;

    MissionDraftAndSubmissionOperations(
            IMissionDao missions,
            IServiceOfferingDao services,
            AuditLogService audit,
            IMissionEventDao events,
            QuotaService quotaService,
            MissionAccessService access,
            MissionEventService missionEvents,
            MissionResourceService resources,
            MissionBillingService billing,
            MissionMapper missionMapper,
            ObjectProvider<NotificationService> notifications,
            NotificationEventOperations notificationEvents,
            IMarketplaceListingDao marketplaceListings,
            MarketplaceEscrowService marketplaceEscrow,
            SystemConfigService systemConfig,
            RealtimeEventBroadcaster realtime) {
        this.missions = missions;
        this.services = services;
        this.audit = audit;
        this.events = events;
        this.quotaService = quotaService;
        this.access = access;
        this.missionEvents = missionEvents;
        this.resources = resources;
        this.billing = billing;
        this.missionMapper = missionMapper;
        this.notifications = notifications;
        this.notificationEvents = notificationEvents;
        this.marketplaceListings = marketplaceListings;
        this.marketplaceEscrow = marketplaceEscrow;
        this.systemConfig = systemConfig;
        this.realtime = realtime;
    }

    MissionResponse create(
            MissionCreateRequest request,
            String actorUsername,
            IntFunction<String> nextCodeFn,
            Function<AirspaceCheckRequest, AirspaceCheckResponse> airspaceChecker) {
        AppUser customer = access.user(actorUsername);
        MissionInputOperations.checkSchedule(request.startTime(), request.expectedEndTime());
        boolean marketplaceOrRfq =
                request.listingId() != null || Boolean.TRUE.equals(request.openRfq());
        if (!marketplaceOrRfq) {
            checkQuota(customer, request.startTime(), request.expectedEndTime(), null);
        }
        Mission mission =
                MissionOperations.draft(
                        customer,
                        request.missionType(),
                        request.title(),
                        request.description(),
                        request.requestedDate(),
                        request.startTime(),
                        request.expectedEndTime(),
                        request.locationName(),
                        request.latitude(),
                        request.longitude(),
                        request.priority(),
                        request.notes());
        mission.setCode(nextCodeFn.apply(request.requestedDate().getYear()));
        MissionLifecycleOperations.applyFlightPlan(mission, request.flightPlan());
        AirspaceCheckResponse airspaceCheck =
                airspaceChecker.apply(
                        MissionPermitOperations.toCheckRequest(
                                request.flightPlan(),
                                mission.getLatitude(),
                                mission.getLongitude(),
                                mission.getStartTime(),
                                mission.getExpectedEndTime()));
        boolean needsPermit =
                (airspaceCheck != null && airspaceCheck.requiresPermit())
                        || (request.flightPlan() != null && request.flightPlan().permitSupport());
        MissionPermitOperations.updatePermitRequirement(mission, needsPermit, false);
        if (request.serviceId() != null) mission.setService(activeService(request.serviceId()));
        applyMarketplaceBooking(mission, request, customer);
        Mission saved = missions.save(mission);
        events.save(
                new MissionEvent(
                        saved,
                        MissionEventType.CREATED,
                        customer,
                        null,
                        MissionStatus.DRAFT,
                        "Mission created",
                        null));
        audit.record(
                customer.getId(),
                actorUsername,
                AuditAction.CREATE,
                "MISSION",
                saved.getId().toString(),
                saved.getCode());
        return missionMapper.toResponse(saved);
    }

    void validate(
            MissionCreateRequest request,
            Function<AirspaceCheckRequest, AirspaceCheckResponse> airspaceChecker) {
        MissionInputOperations.checkSchedule(request.startTime(), request.expectedEndTime());
        if (request.flightPlan() != null) FlightPlanOperations.resolve(request.flightPlan());
        airspaceChecker.apply(
                MissionPermitOperations.toCheckRequest(
                        request.flightPlan(),
                        request.latitude(),
                        request.longitude(),
                        request.startTime(),
                        request.expectedEndTime()));
        if (request.serviceId() != null) activeService(request.serviceId());
    }

    MissionResponse updateDraft(
            Long id,
            MissionUpdateRequest request,
            Authentication authentication,
            Function<AirspaceCheckRequest, AirspaceCheckResponse> airspaceChecker,
            BiFunction<Mission, Authentication, MissionResponse> toViewerSafeResponse) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        requireCustomerOrStaff(mission, authentication, "update draft");
        if (request.expectedVersion() == null || request.expectedVersion() < 0) {
            throw SystemException.badRequest("MISSION_DRAFT_VERSION_REQUIRED");
        }
        if (mission.getVersion() != request.expectedVersion()) {
            throw SystemException.conflict("MISSION_DRAFT_STALE");
        }
        MissionInputOperations.checkSchedule(request.startTime(), request.expectedEndTime());
        boolean marketplaceOrRfq =
                mission.getListing() != null
                        || mission.getProvider() != null
                        || mission.getProviderResponseStatus()
                                == com.uav.platform.enums.ProviderOrderStatus.OPEN_RFQ;
        if (mission.getStatus() == MissionStatus.DRAFT && !marketplaceOrRfq) {
            checkQuota(
                    mission.getCustomer(),
                    request.startTime(),
                    request.expectedEndTime(),
                    mission.getId());
        }
        MissionOperations.updateDraft(
                mission,
                request.title(),
                request.description(),
                request.requestedDate(),
                request.startTime(),
                request.expectedEndTime(),
                request.locationName(),
                request.latitude(),
                request.longitude(),
                request.priority(),
                request.notes());
        if (request.flightPlan() != null) {
            MissionLifecycleOperations.applyFlightPlan(mission, request.flightPlan());
            AirspaceCheckResponse check =
                    airspaceChecker.apply(
                            MissionPermitOperations.toCheckRequest(
                                    request.flightPlan(),
                                    mission.getLatitude(),
                                    mission.getLongitude(),
                                    mission.getStartTime(),
                                    mission.getExpectedEndTime()));
            boolean needsPermit =
                    (check != null && check.requiresPermit())
                            || request.flightPlan().permitSupport();
            MissionPermitOperations.invalidateOnDraftEdit(mission, needsPermit);
        } else {
            FlightPlanResponse storedPlan = FlightPlanOperations.read(mission.getFlightPlan());
            AirspaceCheckResponse check =
                    airspaceChecker.apply(
                            MissionPermitOperations.toCheckRequest(
                                    storedPlan,
                                    mission.getLatitude(),
                                    mission.getLongitude(),
                                    mission.getStartTime(),
                                    mission.getExpectedEndTime()));
            boolean needsPermit =
                    (check != null && check.requiresPermit())
                            || (storedPlan != null && storedPlan.permitSupport());
            MissionPermitOperations.invalidateOnDraftEdit(mission, needsPermit);
        }
        events.save(
                new MissionEvent(
                        mission,
                        MissionEventType.UPDATED,
                        access.user(authentication.getName()),
                        MissionStatus.DRAFT,
                        MissionStatus.DRAFT,
                        "Mission updated",
                        null));
        audit.record(
                null,
                authentication.getName(),
                AuditAction.UPDATE,
                "MISSION",
                id.toString(),
                mission.getCode());
        missions.flush();
        return toViewerSafeResponse.apply(mission, authentication);
    }

    MissionResponse submit(
            Long id,
            Authentication authentication,
            Function<AirspaceCheckRequest, AirspaceCheckResponse> airspaceChecker,
            BiFunction<Mission, Authentication, MissionResponse> toViewerSafeResponse) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        requireCustomerOrStaff(mission, authentication, "submit");
        MissionStatus old = mission.getStatus();
        if (old == MissionStatus.DRAFT) {
            MissionInputOperations.checkSchedule(
                    mission.getStartTime(), mission.getExpectedEndTime());
            boolean marketplaceOrRfq =
                    mission.getListing() != null
                            || mission.getProvider() != null
                            || mission.getProviderResponseStatus() == ProviderOrderStatus.OPEN_RFQ;
            if (!marketplaceOrRfq) {
                checkQuota(
                        mission.getCustomer(),
                        mission.getStartTime(),
                        mission.getExpectedEndTime(),
                        mission.getId());
            }
        }
        FlightPlanResponse storedPlan = FlightPlanOperations.read(mission.getFlightPlan());
        AirspaceCheckResponse airspaceCheck =
                airspaceChecker.apply(
                        MissionPermitOperations.toCheckRequest(
                                storedPlan,
                                mission.getLatitude(),
                                mission.getLongitude(),
                                mission.getStartTime(),
                                mission.getExpectedEndTime()));
        boolean needsPermit =
                (airspaceCheck != null && airspaceCheck.requiresPermit())
                        || (storedPlan != null && storedPlan.permitSupport());
        MissionPermitOperations.updatePermitRequirement(mission, needsPermit, false);
        MissionOperations.transitionTo(mission, MissionStatus.PENDING_CONFIRMATION);
        if (marketplaceEscrow != null
                && mission.getQuotedSubtotalVnd() != null
                && mission.getQuotedSubtotalVnd().signum() > 0) {
            marketplaceEscrow.issueOrSyncEscrowInvoiceForMission(mission.getId());
        }
        missionEvents.record(
                mission,
                MissionEventType.SUBMITTED,
                authentication,
                old,
                mission.getStatus(),
                "Mission submitted");
        audit.record(
                null,
                authentication.getName(),
                AuditAction.STATUS_CHANGE,
                "MISSION",
                id.toString(),
                "PENDING_CONFIRMATION");
        notifyProviderIfPresent(
                mission,
                NotificationType.MISSION_ASSIGNED,
                "Đơn đặt mới " + MissionLifecycleOperations.missionLabel(mission),
                "Khách hàng vừa gửi yêu cầu dịch vụ " + mission.getTitle() + ".");
        return toViewerSafeResponse.apply(mission, authentication);
    }

    MissionResponse cancel(
            Long id,
            String reason,
            Authentication authentication,
            BiConsumer<Mission, String> cancelOpenInvoices,
            BiFunction<Mission, Authentication, MissionResponse> toViewerSafeResponse) {
        String note = MissionLifecycleOperations.validateCancelReason(reason);
        Mission mission = access.accessibleForUpdate(id, authentication);
        requireCustomerOrStaff(mission, authentication, "cancel");
        cancelMission(mission, note, authentication, authentication.getName(), cancelOpenInvoices);
        return toViewerSafeResponse.apply(mission, authentication);
    }

    /**
     * System cancel of a marketplace order no provider accepted before its start time passed.
     * Re-checks the state under the row lock; returns false when the order moved on meanwhile.
     */
    boolean autoCancelUnaccepted(
            Long id,
            LocalDateTime startBefore,
            String reason,
            BiConsumer<Mission, String> cancelOpenInvoices) {
        Mission mission = missions.findByIdForUpdate(id).orElse(null);
        if (mission == null
                || mission.getStatus() != MissionStatus.PENDING_CONFIRMATION
                || mission.getStartTime() == null
                || !mission.getStartTime().isBefore(startBefore)) {
            return false;
        }
        cancelMission(mission, reason, null, "system", cancelOpenInvoices);
        return true;
    }

    /** authentication is null for system cancels; actor names who cancelled in audit/resources. */
    private void cancelMission(
            Mission mission,
            String note,
            Authentication authentication,
            String actor,
            BiConsumer<Mission, String> cancelOpenInvoices) {
        if (marketplaceEscrow != null && marketplaceEscrow.hasReleasedEscrow(mission.getId())) {
            throw SystemException.conflict(
                    "Nhiệm vụ đã được nghiệm thu và giải ngân tạm giữ (Escrow), không thể hủy.",
                    "ESCROW_ALREADY_RELEASED");
        }
        MissionStatus old = mission.getStatus();
        resources.releaseResources(mission, actor);
        MissionOperations.transitionTo(mission, MissionStatus.CANCELLED);
        String cancelReason = "nhiệm vụ " + mission.getCode() + " đã hủy";
        cancelOpenInvoices.accept(mission, cancelReason);
        if (marketplaceEscrow != null) {
            marketplaceEscrow.onMissionCancelledOrFailed(mission.getId(), cancelReason);
        }
        missionEvents.record(
                mission,
                MissionEventType.CANCELLED,
                authentication,
                old,
                mission.getStatus(),
                note == null ? "Mission cancelled" : note);
        audit.record(
                null,
                actor,
                AuditAction.STATUS_CHANGE,
                "MISSION",
                String.valueOf(mission.getId()),
                "CANCELLED");
        notifyProviderIfPresent(
                mission,
                NotificationType.MISSION_STATUS_CHANGED,
                "Đơn " + MissionLifecycleOperations.missionLabel(mission) + " đã hủy",
                note == null ? "Khách hàng đã hủy nhiệm vụ." : note);
        if (realtime != null) {
            realtime.publishOrderUpdated(
                    mission.getId(),
                    mission.getStatus().name(),
                    OrderStatusGroups.CANCELLED,
                    mission.getCustomer() != null ? mission.getCustomer().getId() : null,
                    mission.getProvider() != null && mission.getProvider().getUser() != null
                            ? mission.getProvider().getUser().getId()
                            : null,
                    mission.getOperator() != null ? mission.getOperator().getId() : null);
        }
    }

    String nextCode(int year) {
        return String.format(Locale.ROOT, "MSN-%d-%06d", year, missions.nextCodeValue());
    }

    private ServiceOffering activeService(Long serviceId) {
        ServiceOffering service =
                services.findById(serviceId)
                        .orElseThrow(
                                () ->
                                        SystemException.notFound("UAV service not found")
                                                .at("serviceId"));
        if (!service.isActive())
            throw SystemException.conflict("UAV service is inactive").at("serviceId");
        return service;
    }

    private void applyMarketplaceBooking(
            Mission mission, MissionCreateRequest request, AppUser customer) {
        if (request.listingId() != null) {
            if (marketplaceListings == null) return;
            var listing =
                    marketplaceListings
                            .findWithDetailsById(request.listingId())
                            .orElseThrow(
                                    () ->
                                            SystemException.notFound(
                                                            "Không tìm thấy dịch vụ trên sàn.",
                                                            "LISTING_NOT_FOUND")
                                                    .at("listingId"));
            MissionLifecycleOperations.applyListingBooking(mission, listing, request, customer);
            marketplaceListings.save(listing);
        } else if (Boolean.TRUE.equals(request.openRfq())) {
            if (!SystemConfigurationOperations.boolOrDefault(
                    systemConfig, "marketplace.rfq_enabled", false)) {
                throw SystemException.conflict(
                        "Tính năng đấu thầu báo giá mở (RFQ) hiện đang tạm đóng theo cấu hình hệ thống.",
                        "RFQ_DISABLED");
            }
            mission.setProviderResponseStatus(ProviderOrderStatus.OPEN_RFQ);
        }
    }

    private void notifyProviderIfPresent(
            Mission mission, NotificationType type, String title, String content) {
        if (mission == null
                || mission.getProvider() == null
                || mission.getProvider().getUser() == null
                || mission.getProvider().getUser().getId() == null) return;
        if (notificationEvents != null) {
            notificationEvents.notifyUser(
                    mission.getProvider().getUser().getId(),
                    title,
                    content,
                    type,
                    "MISSION",
                    mission.getId());
            return;
        }
        if (notifications == null) return;
        NotificationService svc = notifications.getIfAvailable();
        if (svc == null) return;
        try {
            svc.sendNotification(
                    new CreateNotificationRequest(
                            mission.getProvider().getUser().getId(),
                            title,
                            content,
                            type,
                            "MISSION",
                            mission.getId()));
        } catch (RuntimeException ex) {
            log.debug(
                    "Skipped best-effort provider notification for missionId={}: {}",
                    mission.getId(),
                    ex.getMessage());
        }
    }

    private void requireCustomerOrStaff(
            Mission mission, Authentication authentication, String action) {
        boolean isCustomer =
                mission.getCustomer() != null
                        && authentication != null
                        && mission.getCustomer().getUsername().equals(authentication.getName());
        boolean isStaff =
                access.hasAuthority(authentication, "MISSION_VIEW_ALL")
                        || access.hasAuthority(authentication, "MISSION_CONFIRM");
        if (!isCustomer && !isStaff) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Only mission customer or authorized operations staff can "
                            + action
                            + " this mission");
        }
    }

    private void checkQuota(
            AppUser customer, LocalDateTime start, LocalDateTime end, Long excludeMissionId) {
        if (quotaService == null || customer == null || customer.getId() == null) return;
        quotaService.checkCanSchedule(
                customer.getId(), billing.calculateDurationHours(start, end), excludeMissionId);
    }
}
