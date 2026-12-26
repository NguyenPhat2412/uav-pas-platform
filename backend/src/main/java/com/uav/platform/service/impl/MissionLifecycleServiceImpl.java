package com.uav.platform.service.impl;

import com.uav.platform.dao.IMediaAssetDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IMissionMediaDao;
import com.uav.platform.dao.IMissionPreflightLogDao;
import com.uav.platform.dao.IServiceOfferingDao;
import com.uav.platform.dto.request.*;
import com.uav.platform.dto.request.AirspaceCheckRequest;
import com.uav.platform.dto.request.CreateNotificationRequest;
import com.uav.platform.dto.response.*;
import com.uav.platform.dto.response.AirspaceCheckResponse;
import com.uav.platform.entity.*;
import com.uav.platform.entity.AppUser;
import com.uav.platform.enums.*;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.AirspaceService;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.MissionBillingService;
import com.uav.platform.service.MissionEventService;
import com.uav.platform.service.MissionLifecycleService;
import com.uav.platform.service.MissionResourceService;
import com.uav.platform.service.NotificationService;
import com.uav.platform.service.WeatherService;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/** Mission creation, editing, acceptance and terminal state transitions. */
@Slf4j
@Service
@Transactional
public class MissionLifecycleServiceImpl implements MissionLifecycleService {
    private final IMissionDao missions;
    private final IServiceOfferingDao services;
    private final AuditLogService audit;
    private final IMissionEventDao events;
    private final com.uav.platform.service.QuotaService quotaService;
    private final IMissionMediaDao missionMedia;
    private final MissionAccessService access;
    private final MissionEventService missionEvents;
    private final MissionResourceService resources;
    private final MissionBillingService billing;
    private final MissionMapper missionMapper;

    /** Optional: without a weather module (or in focused tests) missions start as before. */
    private final ObjectProvider<WeatherService> weather;

    @Autowired(required = false)
    private ObjectProvider<AirspaceService> airspace;

    @Autowired(required = false)
    private ObjectProvider<IMediaAssetDao> mediaAssets;

    @Autowired(required = false)
    private ObjectProvider<NotificationService> notifications;

    @Autowired(required = false)
    private NotificationEventOperations notificationEvents;

    @Autowired(required = false)
    private ObjectProvider<IMissionPreflightLogDao> preflightLogs;

    /** Optional so focused mission tests run without the billing module. */
    @Autowired(required = false)
    private ObjectProvider<com.uav.platform.service.BillingService> invoices;

    @Autowired(required = false)
    private com.uav.platform.dao.IMarketplaceListingDao marketplaceListings;

    @Autowired(required = false)
    private com.uav.platform.service.MarketplaceEscrowService marketplaceEscrow;

    @Autowired(required = false)
    private com.uav.platform.dao.IInvoiceDao invoiceDao;

    @Autowired(required = false)
    private com.uav.platform.dao.IProviderProfileDao providerProfiles;

    /** Lazy: the partner workflow itself uses this service for the start gates. */
    @Autowired(required = false)
    private ObjectProvider<com.uav.platform.service.MarketplaceProviderService> partnerOrders;

    @Autowired(required = false)
    private com.uav.platform.service.SystemConfigService systemConfig;

    @Autowired(required = false)
    private com.uav.platform.transport.RealtimeEventBroadcaster realtime;

    @org.springframework.beans.factory.annotation.Value(
            "${app.mission.preflight-signoff-required:false}")
    private boolean preflightSignoffRequired;

    public void setAirspace(ObjectProvider<AirspaceService> airspace) {
        this.airspace = airspace;
    }

    public void setMediaAssets(ObjectProvider<IMediaAssetDao> mediaAssets) {
        this.mediaAssets = mediaAssets;
    }

    public void setNotifications(ObjectProvider<NotificationService> notifications) {
        this.notifications = notifications;
    }

    public void setInvoices(ObjectProvider<com.uav.platform.service.BillingService> invoices) {
        this.invoices = invoices;
    }

    /** A mission that will not fly is never billed: close whatever invoice it still has open. */
    private void cancelOpenInvoices(Mission mission, String why) {
        var billingService = invoices == null ? null : invoices.getIfAvailable();
        if (billingService != null) billingService.cancelOpenMissionInvoices(mission, why);
    }

    public void setPreflightLogs(ObjectProvider<IMissionPreflightLogDao> preflightLogs) {
        this.preflightLogs = preflightLogs;
    }

    public void setPreflightSignoffRequired(boolean preflightSignoffRequired) {
        this.preflightSignoffRequired = preflightSignoffRequired;
    }

    void setProviderProfiles(com.uav.platform.dao.IProviderProfileDao providerProfiles) {
        this.providerProfiles = providerProfiles;
    }

    void setInvoiceDao(com.uav.platform.dao.IInvoiceDao invoiceDao) {
        this.invoiceDao = invoiceDao;
    }

    void setMarketplaceEscrow(com.uav.platform.service.MarketplaceEscrowService marketplaceEscrow) {
        this.marketplaceEscrow = marketplaceEscrow;
    }

    public MissionLifecycleServiceImpl(
            IMissionDao missions,
            IServiceOfferingDao services,
            AuditLogService audit,
            IMissionEventDao events,
            com.uav.platform.service.QuotaService quotaService,
            IMissionMediaDao missionMedia,
            MissionAccessService access,
            MissionEventService missionEvents,
            MissionResourceService resources,
            MissionBillingService billing,
            MissionMapper missionMapper) {
        this(
                missions,
                services,
                audit,
                events,
                quotaService,
                missionMedia,
                access,
                missionEvents,
                resources,
                billing,
                missionMapper,
                null);
    }

    @Autowired
    public MissionLifecycleServiceImpl(
            IMissionDao missions,
            IServiceOfferingDao services,
            AuditLogService audit,
            IMissionEventDao events,
            com.uav.platform.service.QuotaService quotaService,
            IMissionMediaDao missionMedia,
            MissionAccessService access,
            MissionEventService missionEvents,
            MissionResourceService resources,
            MissionBillingService billing,
            MissionMapper missionMapper,
            ObjectProvider<WeatherService> weather) {
        this.missions = missions;
        this.services = services;
        this.audit = audit;
        this.events = events;
        this.quotaService = quotaService;
        this.missionMedia = missionMedia;
        this.access = access;
        this.missionEvents = missionEvents;
        this.resources = resources;
        this.billing = billing;
        this.missionMapper = missionMapper;
        this.weather = weather;
    }

    /** start() opens this many minutes before the scheduled start time (2 h by default). */
    @org.springframework.beans.factory.annotation.Value("${app.mission.start-lead-minutes:120}")
    private long startLeadMinutes = 120;

    private MissionDraftAndSubmissionOperations draftAndSubmissionWorkflow() {
        return new MissionDraftAndSubmissionOperations(
                missions,
                services,
                audit,
                events,
                quotaService,
                access,
                missionEvents,
                resources,
                billing,
                missionMapper,
                notifications,
                notificationEvents,
                marketplaceListings,
                marketplaceEscrow,
                systemConfig,
                realtime);
    }

    private MissionExecutionLifecycleOperations executionLifecycleWorkflow() {
        return new MissionExecutionLifecycleOperations(
                audit,
                missionMedia,
                access,
                missionEvents,
                resources,
                billing,
                weather,
                preflightLogs,
                marketplaceEscrow,
                providerProfiles,
                invoiceDao,
                preflightSignoffRequired);
    }

    private MissionPermitAndAcceptanceOperations permitAndAcceptanceWorkflow() {
        return new MissionPermitAndAcceptanceOperations(missions, audit, access, missionEvents);
    }

    @Override
    public MissionResponse create(MissionCreateRequest request, String actorUsername) {
        return draftAndSubmissionWorkflow()
                .create(request, actorUsername, this::nextCode, this::checkAirspace);
    }

    @Override
    @Transactional(readOnly = true)
    public void validate(MissionCreateRequest request) {
        draftAndSubmissionWorkflow().validate(request, this::checkAirspace);
    }

    @Override
    public MissionResponse updateDraft(
            Long id, MissionUpdateRequest request, Authentication authentication) {
        return draftAndSubmissionWorkflow()
                .updateDraft(
                        id,
                        request,
                        authentication,
                        this::checkAirspace,
                        this::toViewerSafeResponse);
    }

    @Override
    public MissionResponse submit(Long id, Authentication authentication) {
        return draftAndSubmissionWorkflow()
                .submit(id, authentication, this::checkAirspace, this::toViewerSafeResponse);
    }

    @Override
    public MissionResponse cancel(Long id, String reason, Authentication authentication) {
        return draftAndSubmissionWorkflow()
                .cancel(
                        id,
                        reason,
                        authentication,
                        this::cancelOpenInvoices,
                        this::toViewerSafeResponse);
    }

    @Override
    public boolean autoCancelUnacceptedOrder(Long id, LocalDateTime startBefore, String reason) {
        return draftAndSubmissionWorkflow()
                .autoCancelUnaccepted(id, startBefore, reason, this::cancelOpenInvoices);
    }

    @Override
    public MissionResponse confirm(Long id, Authentication authentication) {
        return executionLifecycleWorkflow()
                .confirm(
                        id,
                        authentication,
                        this::fallbackNotifyCustomer,
                        this::toViewerSafeResponse);
    }

    @Override
    public MissionResponse reject(Long id, String reason, Authentication authentication) {
        return executionLifecycleWorkflow()
                .reject(
                        id,
                        reason,
                        authentication,
                        this::cancelOpenInvoices,
                        this::fallbackNotifyCustomer,
                        this::toViewerSafeResponse);
    }

    @Override
    public MissionResponse ready(Long id, Authentication authentication) {
        return executionLifecycleWorkflow()
                .ready(id, authentication, this::requireAcceptance, this::toViewerSafeResponse);
    }

    @Override
    public MissionResponse start(Long id, Authentication authentication) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        // A partner flies its own drone: no station or reserved kit, so in-house checks never pass.
        if (partnerOrders != null
                && mission.getProvider() != null
                && mission.getStation() == null) {
            access.requireAssignedOperator(mission, authentication);
            partnerOrders.getObject().startOrder(id, authentication.getName());
            return toViewerSafeResponse(mission, authentication);
        }
        return executionLifecycleWorkflow()
                .start(
                        id,
                        authentication,
                        this::requireStartWindow,
                        this::requireAcceptance,
                        this::requireEscrowFundedIfRequired,
                        this::checkAirspace,
                        this::fallbackNotifyCustomer,
                        this::toViewerSafeResponse);
    }

    @Override
    public MissionResponse complete(
            Long id, MissionCompletionRequest request, Authentication authentication) {
        return executionLifecycleWorkflow()
                .complete(
                        id,
                        request,
                        authentication,
                        this::fallbackNotifyCustomer,
                        this::toViewerSafeResponse);
    }

    @Override
    public MissionResponse fail(
            Long id, MissionFailureRequest request, Authentication authentication) {
        return executionLifecycleWorkflow()
                .fail(
                        id,
                        request,
                        authentication,
                        this::cancelOpenInvoices,
                        this::fallbackNotifyCustomer,
                        this::toViewerSafeResponse);
    }

    @Override
    public MissionResponse forceFail(
            Long id, MissionForceFailRequest request, Authentication authentication) {
        return executionLifecycleWorkflow()
                .forceFail(
                        id,
                        request,
                        authentication,
                        this::cancelOpenInvoices,
                        this::toViewerSafeResponse);
    }

    /** The operator may start from startLeadMinutes before the scheduled start onwards. */
    protected void requireStartWindow(Mission mission, java.time.LocalDateTime now) {
        if (mission.getStartTime() != null
                && now.isBefore(mission.getStartTime().minusMinutes(startLeadMinutes)))
            throw SystemException.conflict(
                    String.format(
                            java.util.Locale.ROOT,
                            "Chỉ có thể bắt đầu nhiệm vụ từ %d phút trước giờ bắt đầu dự kiến.",
                            startLeadMinutes),
                    "MISSION_START_TOO_EARLY");
    }

    @Override
    public MissionResponse acceptOperator(
            Long id, MissionAcceptanceRequest request, Authentication authentication) {
        return permitAndAcceptanceWorkflow()
                .acceptOperator(id, request, authentication, this::toViewerSafeResponse);
    }

    @Override
    public void requireAcceptance(Mission mission) {
        if (!mission.isOperatorAccepted())
            throw SystemException.conflict("MISSION_ACCEPTANCE_REQUIRED");
    }

    @Override
    public String requireStartGates(Mission mission) {
        java.time.LocalDateTime now = java.time.LocalDateTime.now();
        requireStartWindow(mission, now);
        requireAcceptance(mission);
        executionLifecycleWorkflow().requirePreflightClearance(mission);
        return MissionLifecycleOperations.enforceStartSafetyGates(
                mission,
                now,
                this::checkAirspace,
                weather == null ? null : weather.getIfAvailable());
    }

    private void requireEscrowFundedIfRequired(Mission mission) {
        if (invoiceDao == null
                || systemConfig == null
                || mission == null
                || mission.getId() == null) {
            return;
        }
        if (SystemConfigurationOperations.boolOrDefault(
                        systemConfig, "marketplace.require_escrow_before_start", false)
                && mission.getQuotedSubtotalVnd() != null
                && mission.getQuotedSubtotalVnd().signum() > 0
                && !invoiceDao.existsByMissionIdAndStatusIn(
                        mission.getId(), java.util.List.of(InvoiceStatus.PAID))) {
            throw SystemException.conflict(
                    "Khách hàng cần hoàn tất nạp tiền tạm giữ (Escrow) trước khi bắt đầu thực hiện đơn hàng.",
                    "ESCROW_FUNDING_REQUIRED");
        }
    }

    @Override
    public MissionResponse reportOperatorConflict(
            Long id, String note, Authentication authentication) {
        return permitAndAcceptanceWorkflow()
                .reportOperatorConflict(id, note, authentication, this::toViewerSafeResponse);
    }

    @Override
    public MissionResponse upsertPermit(
            Long id, MissionPermitUpsertRequest request, Authentication authentication) {
        return permitAndAcceptanceWorkflow()
                .upsertPermit(id, request, authentication, mediaAssets, this::toViewerSafeResponse);
    }

    @Override
    public MissionResponse verifyPermit(
            Long id, MissionPermitVerifyRequest request, Authentication authentication) {
        return permitAndAcceptanceWorkflow()
                .verifyPermit(
                        id,
                        request,
                        authentication,
                        this::fallbackNotifyCustomer,
                        this::toViewerSafeResponse);
    }

    private AirspaceCheckResponse checkAirspace(AirspaceCheckRequest checkRequest) {
        if (checkRequest == null) return null;
        AirspaceService service = airspace == null ? null : airspace.getIfAvailable();
        if (service == null) return null;
        AirspaceCheckResponse result = service.check(checkRequest);
        MissionPermitOperations.rejectIfBlocked(result);
        return result;
    }

    private void fallbackNotifyCustomer(
            Mission mission,
            Authentication actor,
            String title,
            String content,
            String referenceType) {
        if (missionEvents != null && missionEvents.deliversNotifications()) return;
        AppUser customer = mission == null ? null : mission.getCustomer();
        String actorName = actor == null ? null : actor.getName();
        if (customer == null
                || customer.getId() == null
                || customer.getUsername().equals(actorName)) return;
        String body = content == null || content.isBlank() ? title : content;
        if (notificationEvents != null) {
            notificationEvents.notifyUser(
                    customer.getId(),
                    title,
                    body,
                    NotificationType.MISSION_STATUS_CHANGED,
                    referenceType,
                    mission.getId());
            return;
        }
        NotificationService service = notifications == null ? null : notifications.getIfAvailable();
        if (service == null) return;
        try {
            service.sendNotification(
                    new CreateNotificationRequest(
                            customer.getId(),
                            title,
                            body,
                            NotificationType.MISSION_STATUS_CHANGED,
                            referenceType,
                            mission.getId()));
        } catch (RuntimeException ex) {
            log.warn(
                    "Skipped optional notification dispatch for missionId={}: {}",
                    mission.getId(),
                    ex.getMessage());
        }
    }

    @Override
    public String nextCode(int year) {
        return draftAndSubmissionWorkflow().nextCode(year);
    }

    private MissionResponse toViewerSafeResponse(Mission mission, Authentication authentication) {
        return MissionLifecycleOperations.toViewerSafeResponse(
                mission, missionMapper.toResponse(mission), authentication, access);
    }
}
