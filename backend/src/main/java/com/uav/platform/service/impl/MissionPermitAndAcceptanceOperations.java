package com.uav.platform.service.impl;

import com.uav.platform.dao.IMediaAssetDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dto.request.MissionAcceptanceRequest;
import com.uav.platform.dto.request.MissionPermitUpsertRequest;
import com.uav.platform.dto.request.MissionPermitVerifyRequest;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.entity.Mission;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.FlightPermitStatus;
import com.uav.platform.enums.MissionEventType;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.MissionEventService;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.core.Authentication;

import java.util.function.BiFunction;

/**
 * Isolated operator acceptance, conflict reporting, and flight permit review workflow extracted
 * from {@link MissionLifecycleServiceImpl}.
 */
final class MissionPermitAndAcceptanceOperations {

    @FunctionalInterface
    interface CustomerNotifier {
        void notify(
                Mission mission,
                Authentication actor,
                String title,
                String content,
                String referenceType);
    }

    private final IMissionDao missions;
    private final AuditLogService audit;
    private final MissionAccessService access;
    private final MissionEventService missionEvents;

    MissionPermitAndAcceptanceOperations(
            IMissionDao missions,
            AuditLogService audit,
            MissionAccessService access,
            MissionEventService missionEvents) {
        this.missions = missions;
        this.audit = audit;
        this.access = access;
        this.missionEvents = missionEvents;
    }

    MissionResponse acceptOperator(
            Long id,
            MissionAcceptanceRequest request,
            Authentication authentication,
            BiFunction<Mission, Authentication, MissionResponse> toResponse) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        access.requireAssignedOperator(mission, authentication);
        MissionLifecycleOperations.validateOperatorAcceptance(mission, request);
        MissionOperations.acceptOperator(mission);
        missionEvents.record(
                mission,
                MissionEventType.OPERATOR_ACCEPTED,
                authentication,
                mission.getStatus(),
                mission.getStatus(),
                "Operator accepted assignment");
        audit.record(
                null,
                authentication.getName(),
                AuditAction.STATUS_CHANGE,
                "MISSION",
                id.toString(),
                "OPERATOR_ACCEPTED");
        missions.flush();
        return toResponse.apply(mission, authentication);
    }

    MissionResponse reportOperatorConflict(
            Long id,
            String note,
            Authentication authentication,
            BiFunction<Mission, Authentication, MissionResponse> toResponse) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        access.requireAssignedOperator(mission, authentication);
        if (note == null || note.isBlank() || note.length() > 500) {
            throw SystemException.badRequest(
                    "Ghi chú vướng mắc phải có nội dung và không vượt quá 500 ký tự.",
                    "INVALID_ARGUMENT");
        }
        MissionStatus old = mission.getStatus();
        MissionOperations.reportOperatorConflict(mission, note.trim());
        missionEvents.record(
                mission,
                MissionEventType.OPERATOR_CONFLICT,
                authentication,
                old,
                mission.getStatus(),
                note.trim());
        audit.record(
                null,
                authentication.getName(),
                AuditAction.STATUS_CHANGE,
                "MISSION",
                id.toString(),
                "OPERATOR_CONFLICT");
        return toResponse.apply(mission, authentication);
    }

    MissionResponse upsertPermit(
            Long id,
            MissionPermitUpsertRequest request,
            Authentication authentication,
            ObjectProvider<IMediaAssetDao> mediaAssets,
            BiFunction<Mission, Authentication, MissionResponse> toResponse) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        access.requirePermitEditor(mission, authentication);
        if (request.permitMediaId() != null) {
            MissionLifecycleOperations.validateAndLinkPermitMedia(
                    mission,
                    request.permitMediaId(),
                    authentication,
                    access,
                    mediaAssets == null ? null : mediaAssets.getIfAvailable());
        }
        MissionPermitOperations.applyUpsert(mission, request);
        missionEvents.record(
                mission,
                MissionEventType.PERMIT_SUBMITTED,
                authentication,
                mission.getStatus(),
                mission.getStatus(),
                "Giấy phép bay " + mission.getPermitNumber() + " đã được nộp, chờ xác minh.");
        audit.record(
                null,
                authentication.getName(),
                AuditAction.UPDATE,
                "MISSION",
                id.toString(),
                "PERMIT_SUBMITTED:" + mission.getPermitNumber());
        return toResponse.apply(mission, authentication);
    }

    MissionResponse verifyPermit(
            Long id,
            MissionPermitVerifyRequest request,
            Authentication authentication,
            CustomerNotifier notifier,
            BiFunction<Mission, Authentication, MissionResponse> toResponse) {
        Mission mission = access.accessibleForUpdate(id, authentication);
        access.requirePermitVerifier(authentication);
        MissionPermitOperations.applyVerification(mission, request, authentication.getName());
        boolean approved = mission.getPermitStatus() == FlightPermitStatus.VERIFIED;
        MissionEventType eventType =
                approved ? MissionEventType.PERMIT_VERIFIED : MissionEventType.PERMIT_REJECTED;
        String detail =
                MissionLifecycleOperations.formatPermitVerificationDetail(mission, approved);
        missionEvents.record(
                mission,
                eventType,
                authentication,
                mission.getStatus(),
                mission.getStatus(),
                detail);
        audit.record(
                null,
                authentication.getName(),
                AuditAction.STATUS_CHANGE,
                "MISSION",
                id.toString(),
                mission.getPermitStatus() + ":" + mission.getPermitNumber());
        notifier.notify(
                mission,
                authentication,
                approved ? "Giấy phép bay đã được phê duyệt" : "Giấy phép bay bị từ chối",
                detail,
                "PERMIT");
        return toResponse.apply(mission, authentication);
    }
}
