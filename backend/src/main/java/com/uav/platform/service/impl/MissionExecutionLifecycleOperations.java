package com.uav.platform.service.impl;

import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMissionMediaDao;
import com.uav.platform.dao.IMissionPreflightLogDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dto.request.AirspaceCheckRequest;
import com.uav.platform.dto.request.MissionCompletionRequest;
import com.uav.platform.dto.request.MissionFailureRequest;
import com.uav.platform.dto.request.MissionForceFailRequest;
import com.uav.platform.dto.response.AirspaceCheckResponse;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.entity.Invoice;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionPreflightLog;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.EscrowStatus;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.enums.MediaRole;
import com.uav.platform.enums.MissionEventType;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.ProviderOrderStatus;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.enums.UavStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.MissionBillingService;
import com.uav.platform.service.MissionEventService;
import com.uav.platform.service.MissionResourceService;
import com.uav.platform.service.WeatherService;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.core.Authentication;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.function.BiConsumer;
import java.util.function.BiFunction;
import java.util.function.Consumer;
import java.util.function.Function;

/**
 * Mission execution state transitions (confirm, reject, ready, start, complete, fail, forceFail)
 * extracted from {@link MissionLifecycleServiceImpl}.
 */
final class MissionExecutionLifecycleOperations {

    private final AuditLogService audit;
    private final IMissionMediaDao missionMedia;
    private final MissionAccessService access;
    private final MissionEventService missionEvents;
    private final MissionResourceService resources;
    private final MissionBillingService billing;
    private final ObjectProvider<WeatherService> weather;
    private final ObjectProvider<IMissionPreflightLogDao> preflightLogs;
    private final MarketplaceEscrowService marketplaceEscrow;
    private final IProviderProfileDao providerProfiles;
    private final IInvoiceDao invoiceDao;
    private final boolean preflightSignoffRequired;

    MissionExecutionLifecycleOperations(
            AuditLogService audit,
            IMissionMediaDao missionMedia,
            MissionAccessService access,
            MissionEventService missionEvents,
            MissionResourceService resources,
            MissionBillingService billing,
            ObjectProvider<WeatherService> weather,
            ObjectProvider<IMissionPreflightLogDao> preflightLogs,
            MarketplaceEscrowService marketplaceEscrow,
            IProviderProfileDao providerProfiles,
            IInvoiceDao invoiceDao,
            boolean preflightSignoffRequired) {
        this.audit = audit;
        this.missionMedia = missionMedia;
        this.access = access;
        this.missionEvents = missionEvents;
        this.resources = resources;
        this.billing = billing;
        this.weather = weather;
        this.preflightLogs = preflightLogs;
        this.marketplaceEscrow = marketplaceEscrow;
        this.providerProfiles = providerProfiles;
        this.invoiceDao = invoiceDao;
        this.preflightSignoffRequired = preflightSignoffRequired;
    }

    MissionResponse confirm(
            Long id,
            Authentication authentication,
            MissionPermitAndAcceptanceOperations.CustomerNotifier notifier,
            BiFunction<Mission, Authentication, MissionResponse> toViewerSafeResponse) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        MissionStatus old = mission.getStatus();
        MissionOperations.transitionTo(mission, MissionStatus.CONFIRMED);
        syncConfirmedMissionProvider(mission, authentication);
        missionEvents.record(
                mission,
                MissionEventType.STATUS_CHANGED,
                authentication,
                old,
                mission.getStatus(),
                "Mission confirmed");
        audit.record(
                null,
                authentication.getName(),
                AuditAction.STATUS_CHANGE,
                "MISSION",
                id.toString(),
                "CONFIRMED");
        notifier.notify(
                mission,
                authentication,
                "Mission " + MissionLifecycleOperations.missionLabel(mission),
                "Mission confirmed",
                "MISSION");
        return toViewerSafeResponse.apply(mission, authentication);
    }

    MissionResponse reject(
            Long id,
            String reason,
            Authentication authentication,
            BiConsumer<Mission, String> cancelOpenInvoices,
            MissionPermitAndAcceptanceOperations.CustomerNotifier notifier,
            BiFunction<Mission, Authentication, MissionResponse> toViewerSafeResponse) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        if (reason != null && reason.length() > 500)
            throw SystemException.badRequest(
                    "Lý do từ chối không được vượt quá 500 ký tự.", "INVALID_ARGUMENT");
        MissionStatus old = mission.getStatus();
        MissionOperations.transitionTo(mission, MissionStatus.REJECTED);
        String rejectReason = "nhiệm vụ " + mission.getCode() + " bị từ chối";
        cancelOpenInvoices.accept(mission, rejectReason);
        if (marketplaceEscrow != null) {
            marketplaceEscrow.onMissionCancelledOrFailed(mission.getId(), rejectReason);
        }
        resources.releaseResources(mission, authentication.getName());
        missionEvents.record(
                mission,
                MissionEventType.REJECTED,
                authentication,
                old,
                mission.getStatus(),
                reason);
        audit.record(
                null,
                authentication.getName(),
                AuditAction.STATUS_CHANGE,
                "MISSION",
                id.toString(),
                "REJECTED:" + reason);
        notifier.notify(
                mission,
                authentication,
                "Mission " + MissionLifecycleOperations.missionLabel(mission),
                reason == null || reason.isBlank() ? "Nhiệm vụ đã bị từ chối" : reason,
                "MISSION");
        return toViewerSafeResponse.apply(mission, authentication);
    }

    MissionResponse ready(
            Long id,
            Authentication authentication,
            Consumer<Mission> requireAcceptance,
            BiFunction<Mission, Authentication, MissionResponse> toViewerSafeResponse) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        if (mission.getStatus() != MissionStatus.RESOURCE_RESERVED)
            throw new IllegalStateException("MISSION_INVALID_STATUS");
        resources.validatePreflightResources(mission);
        requireAcceptance.accept(mission);
        MissionStatus old = mission.getStatus();
        MissionOperations.transitionTo(mission, MissionStatus.READY);
        missionEvents.record(
                mission,
                MissionEventType.STATUS_CHANGED,
                authentication,
                old,
                mission.getStatus(),
                "Mission ready");
        audit.record(
                null,
                authentication.getName(),
                AuditAction.STATUS_CHANGE,
                "MISSION",
                id.toString(),
                "READY");
        return toViewerSafeResponse.apply(mission, authentication);
    }

    MissionResponse start(
            Long id,
            Authentication authentication,
            BiConsumer<Mission, LocalDateTime> requireStartWindow,
            Consumer<Mission> requireAcceptance,
            Consumer<Mission> requireEscrowFunded,
            Function<AirspaceCheckRequest, AirspaceCheckResponse> airspaceChecker,
            MissionPermitAndAcceptanceOperations.CustomerNotifier notifier,
            BiFunction<Mission, Authentication, MissionResponse> toViewerSafeResponse) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        access.requireAssignedOperator(mission, authentication);
        if (mission.getStatus() != MissionStatus.READY)
            throw new IllegalStateException("MISSION_INVALID_STATUS");
        LocalDateTime now = LocalDateTime.now();
        requireStartWindow.accept(mission, now);
        resources.validatePreflightResources(mission);
        requireAcceptance.accept(mission);
        if (requireEscrowFunded != null) {
            requireEscrowFunded.accept(mission);
        }
        requirePreflightClearance(mission);
        resources.requireFlightCredentials(
                mission, mission.getUav(), mission.getOperator(), now.toLocalDate());
        String weatherNote =
                MissionLifecycleOperations.enforceStartSafetyGates(
                        mission,
                        now,
                        airspaceChecker,
                        weather == null ? null : weather.getIfAvailable());
        MissionStatus old = mission.getStatus();
        MissionOperations.transitionTo(mission, MissionStatus.IN_PROGRESS);
        resources.changeUavStatus(
                mission.getUav(), UavStatus.IN_USE, "Mission started", authentication.getName());
        String startDetail =
                weatherNote == null ? "Mission started" : "Mission started · " + weatherNote;
        missionEvents.record(
                mission,
                MissionEventType.STATUS_CHANGED,
                authentication,
                old,
                mission.getStatus(),
                startDetail);
        audit.record(
                null,
                authentication.getName(),
                AuditAction.STATUS_CHANGE,
                "MISSION",
                id.toString(),
                "IN_PROGRESS");
        notifier.notify(
                mission,
                authentication,
                "Mission " + MissionLifecycleOperations.missionLabel(mission),
                startDetail,
                "MISSION");
        return toViewerSafeResponse.apply(mission, authentication);
    }

    MissionResponse complete(
            Long id,
            MissionCompletionRequest request,
            Authentication authentication,
            MissionPermitAndAcceptanceOperations.CustomerNotifier notifier,
            BiFunction<Mission, Authentication, MissionResponse> toViewerSafeResponse) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        access.requireAssignedOperator(mission, authentication);
        if (mission.getStatus() != MissionStatus.IN_PROGRESS)
            throw new IllegalStateException("MISSION_INVALID_STATUS");
        MissionLifecycleOperations.validateCompletionRequest(request);
        if (MissionLifecycleOperations.requiresHandoverResult(mission.getMissionType())
                && (missionMedia == null
                        || !missionMedia
                                .existsByMissionIdAndMediaRoleInAndMediaConfirmedTrueAndMediaDeletedFalse(
                                        id, List.of(MediaRole.OUTPUT, MediaRole.DOCUMENT)))) {
            throw SystemException.conflict("MISSION_HANDOVER_RESULT_REQUIRED");
        }
        MissionStatus old = mission.getStatus();
        resources.releaseResources(mission, authentication.getName());
        MissionOperations.complete(
                mission, request.completionNote().trim(), request.equipmentCondition().trim());
        MissionLifecycleOperations.countCompletedBooking(mission);
        billing.recordCompletion(mission);
        missionEvents.record(
                mission,
                MissionEventType.COMPLETED,
                authentication,
                old,
                mission.getStatus(),
                request.completionNote().trim());
        audit.record(
                null,
                authentication.getName(),
                AuditAction.STATUS_CHANGE,
                "MISSION",
                id.toString(),
                "COMPLETED");
        notifier.notify(
                mission,
                authentication,
                "Mission " + MissionLifecycleOperations.missionLabel(mission),
                request.completionNote().trim(),
                "MISSION");
        return toViewerSafeResponse.apply(mission, authentication);
    }

    MissionResponse fail(
            Long id,
            MissionFailureRequest request,
            Authentication authentication,
            BiConsumer<Mission, String> cancelOpenInvoices,
            MissionPermitAndAcceptanceOperations.CustomerNotifier notifier,
            BiFunction<Mission, Authentication, MissionResponse> toViewerSafeResponse) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        access.requireAssignedOperator(mission, authentication);
        MissionStatus old = mission.getStatus();
        resources.releaseResources(mission, authentication.getName());
        MissionOperations.fail(mission, request.failureReason(), request.notes());
        String failReason = "nhiệm vụ " + mission.getCode() + " thất bại";
        cancelOpenInvoices.accept(mission, failReason);
        if (marketplaceEscrow != null) {
            marketplaceEscrow.onMissionCancelledOrFailed(mission.getId(), failReason);
        }
        missionEvents.record(
                mission,
                MissionEventType.FAILED,
                authentication,
                old,
                mission.getStatus(),
                request.failureReason());
        audit.record(
                null,
                authentication.getName(),
                AuditAction.STATUS_CHANGE,
                "MISSION",
                id.toString(),
                "FAILED");
        notifier.notify(
                mission,
                authentication,
                "Mission " + MissionLifecycleOperations.missionLabel(mission),
                request.failureReason(),
                "MISSION");
        return toViewerSafeResponse.apply(mission, authentication);
    }

    MissionResponse forceFail(
            Long id,
            MissionForceFailRequest request,
            Authentication authentication,
            BiConsumer<Mission, String> cancelOpenInvoices,
            BiFunction<Mission, Authentication, MissionResponse> toViewerSafeResponse) {
        String reason = MissionLifecycleOperations.validateForceFailRequest(request);
        Mission mission = access.accessibleForUpdate(id, authentication);
        MissionStatus old = mission.getStatus();
        MissionLifecycleOperations.requireForceFailAllowedStatus(old);
        resources.releaseResources(mission, authentication.getName());
        MissionOperations.fail(mission, reason, request.notes());
        String forceFailReason = "nhiệm vụ " + mission.getCode() + " buộc kết thúc";
        cancelOpenInvoices.accept(mission, forceFailReason);
        if (marketplaceEscrow != null) {
            marketplaceEscrow.onMissionCancelledOrFailed(mission.getId(), forceFailReason);
        }
        String note = "[Buộc kết thúc] " + reason;
        missionEvents.record(
                mission,
                MissionEventType.FAILED,
                authentication,
                old,
                mission.getStatus(),
                note.length() > 500 ? note.substring(0, 500) : note);
        String operator = mission.getOperator() == null ? "-" : mission.getOperator().getUsername();
        audit.record(
                null,
                authentication.getName(),
                AuditAction.STATUS_CHANGE,
                "MISSION",
                id.toString(),
                "FORCE_FAILED from " + old + " (operator " + operator + "): " + reason);
        return toViewerSafeResponse.apply(mission, authentication);
    }

    private void syncConfirmedMissionProvider(Mission mission, Authentication authentication) {
        if (mission.getProvider() != null
                || providerProfiles == null
                || authentication == null
                || authentication.getName() == null) {
            return;
        }
        ProviderProfile provider =
                providerProfiles.findByUserUsername(authentication.getName()).orElse(null);
        if (provider == null
                || provider.getVerificationStatus() != ProviderVerificationStatus.VERIFIED) {
            return;
        }
        mission.setProvider(provider);
        mission.setProviderResponseStatus(ProviderOrderStatus.ACCEPTED);
        mission.setProviderRespondedAt(LocalDateTime.now());
        if (invoiceDao != null && marketplaceEscrow != null && mission.getId() != null) {
            List<Invoice> paidInvoices =
                    invoiceDao.findByMissionIdAndStatus(mission.getId(), InvoiceStatus.PAID);
            for (Invoice paid : paidInvoices) {
                if (paid.getProvider() == null && paid.getEscrowStatus() == EscrowStatus.NONE) {
                    paid.setProvider(provider);
                    invoiceDao.save(paid);
                    marketplaceEscrow.onInvoicePaid(paid.getId());
                }
            }
        }
    }

    void requirePreflightClearance(Mission mission) {
        IMissionPreflightLogDao repo =
                preflightLogs == null ? null : preflightLogs.getIfAvailable();
        Optional<MissionPreflightLog> existing =
                (repo == null || mission.getId() == null)
                        ? Optional.empty()
                        : repo.findByMissionId(mission.getId());
        MissionLifecycleOperations.verifyPreflightClearance(
                existing.orElse(null), preflightSignoffRequired);
    }
}
