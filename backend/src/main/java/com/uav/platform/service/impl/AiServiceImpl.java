package com.uav.platform.service.impl;

import com.uav.platform.dao.IAiDetectionDao;
import com.uav.platform.dao.IAiTaskDao;
import com.uav.platform.dao.IMediaAssetDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.ISarMissionDao;
import com.uav.platform.dto.request.AiTaskDispatchRequest;
import com.uav.platform.dto.request.AiTaskResultRequest;
import com.uav.platform.dto.request.CreateNotificationRequest;
import com.uav.platform.dto.request.VerifyDetectionRequest;
import com.uav.platform.dto.response.AiDetectionResponse;
import com.uav.platform.dto.response.AiTaskResponse;
import com.uav.platform.entity.AiDetection;
import com.uav.platform.entity.AiTask;
import com.uav.platform.entity.MediaAsset;
import com.uav.platform.entity.Mission;
import com.uav.platform.enums.AiTaskStatus;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.SarStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.SarMapper;
import com.uav.platform.service.AiService;
import com.uav.platform.service.NotificationService;
import com.uav.platform.service.WebhookService;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@Transactional
public class AiServiceImpl implements AiService {

    private final IAiTaskDao aiTaskDao;
    private final IAiDetectionDao aiDetectionDao;
    private final IMissionDao missionDao;
    private final IMediaAssetDao mediaAssetDao;
    private final ISarMissionDao sarMissionDao;
    private final NotificationService notificationService;

    @Autowired(required = false)
    private NotificationEventOperations notificationEvents;
    private final WebhookService webhookService;
    private final com.uav.platform.service.PermissionService permissionService;
    private final SarMapper sarMapper;

    public AiServiceImpl(
            IAiTaskDao aiTaskDao,
            IAiDetectionDao aiDetectionDao,
            IMissionDao missionDao,
            IMediaAssetDao mediaAssetDao) {
        this(aiTaskDao, aiDetectionDao, missionDao, mediaAssetDao, null, null, null, null);
    }

    public AiServiceImpl(
            IAiTaskDao aiTaskDao,
            IAiDetectionDao aiDetectionDao,
            IMissionDao missionDao,
            IMediaAssetDao mediaAssetDao,
            ISarMissionDao sarMissionDao,
            NotificationService notificationService,
            WebhookService webhookService) {
        this(
                aiTaskDao,
                aiDetectionDao,
                missionDao,
                mediaAssetDao,
                sarMissionDao,
                notificationService,
                webhookService,
                null);
    }

    public AiServiceImpl(
            IAiTaskDao aiTaskDao,
            IAiDetectionDao aiDetectionDao,
            IMissionDao missionDao,
            IMediaAssetDao mediaAssetDao,
            ISarMissionDao sarMissionDao,
            NotificationService notificationService,
            WebhookService webhookService,
            com.uav.platform.service.PermissionService permissionService) {
        this(
                aiTaskDao,
                aiDetectionDao,
                missionDao,
                mediaAssetDao,
                sarMissionDao,
                notificationService,
                webhookService,
                permissionService,
                org.mapstruct.factory.Mappers.getMapper(SarMapper.class));
    }

    @Autowired
    public AiServiceImpl(
            IAiTaskDao aiTaskDao,
            IAiDetectionDao aiDetectionDao,
            IMissionDao missionDao,
            IMediaAssetDao mediaAssetDao,
            @Autowired(required = false) ISarMissionDao sarMissionDao,
            @Autowired(required = false) NotificationService notificationService,
            @Autowired(required = false) WebhookService webhookService,
            @Autowired(required = false)
                    com.uav.platform.service.PermissionService permissionService,
            SarMapper sarMapper) {
        this.aiTaskDao = aiTaskDao;
        this.aiDetectionDao = aiDetectionDao;
        this.missionDao = missionDao;
        this.mediaAssetDao = mediaAssetDao;
        this.sarMissionDao = sarMissionDao;
        this.notificationService = notificationService;
        this.webhookService = webhookService;
        this.permissionService = permissionService;
        this.sarMapper = sarMapper;
    }

    private void requireMissionAccess(
            Mission mission, Authentication auth, boolean requireOperationalAuthority) {
        if (mission == null || auth == null || permissionService == null) {
            return;
        }
        if (permissionService.has(auth, "MISSION_VIEW_ALL")
                || permissionService.has(auth, "USER_MANAGE")) {
            return;
        }
        String actor = auth.getName();
        boolean isOperator =
                mission.getOperator() != null
                        && java.util.Objects.equals(mission.getOperator().getUsername(), actor);
        boolean isCustomer =
                mission.getCustomer() != null
                        && java.util.Objects.equals(mission.getCustomer().getUsername(), actor);
        if (!isOperator && !isCustomer) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "You do not have permission to access this mission");
        }
        if (requireOperationalAuthority
                && !isOperator
                && !permissionService.has(auth, "MISSION_STATUS_UPDATE")) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Only assigned operators or commanders can verify AI detections");
        }
    }

    @Override
    public AiTaskResponse dispatchTask(
            AiTaskDispatchRequest request, Authentication authentication) {
        Mission mission =
                missionDao
                        .findById(request.missionId())
                        .orElseThrow(
                                () ->
                                        SystemException.notFound(
                                                "Mission not found with id: "
                                                        + request.missionId()));
        requireMissionAccess(mission, authentication, false);

        MediaAsset media = null;
        if (request.mediaId() != null) {
            media = mediaAssetDao.findById(request.mediaId()).orElse(null);
            if (media != null
                    && authentication != null
                    && permissionService != null
                    && !permissionService.has(authentication, "MEDIA_DELETE")
                    && !permissionService.has(authentication, "MISSION_VIEW_ALL")) {
                boolean linkedToMission =
                        "MISSION".equals(media.getLinkedEntityType())
                                && java.util.Objects.equals(
                                        String.valueOf(mission.getId()), media.getLinkedEntityId());
                boolean uploadedByActor =
                        java.util.Objects.equals(media.getUploadedBy(), authentication.getName());
                if (!linkedToMission && !uploadedByActor) {
                    throw new org.springframework.security.access.AccessDeniedException(
                            "You do not have permission to attach this media asset");
                }
            }
        }

        AiTask task =
                AiTaskOperations.create(
                        mission,
                        media,
                        request.taskType(),
                        request.processingNode(),
                        request.confidenceThreshold());

        // Inference runs on an edge device or cloud inference worker; it reports back via
        // submitResults.
        AiTask savedTask = aiTaskDao.save(task);
        return sarMapper.toAiTaskResponse(savedTask);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AiDetectionResponse> listDetections(Long missionId, Authentication authentication) {
        if (authentication != null && permissionService != null) {
            Mission mission =
                    missionDao
                            .findById(missionId)
                            .orElseThrow(
                                    () ->
                                            SystemException.notFound(
                                                    "Mission not found with id: " + missionId));
            requireMissionAccess(mission, authentication, false);
        }
        return aiDetectionDao.findByMissionIdOrderByCreatedAtDesc(missionId).stream()
                .map(sarMapper::toAiDetectionResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<AiTaskResponse> listTasks(Long missionId, Authentication authentication) {
        if (authentication != null && permissionService != null) {
            Mission mission =
                    missionDao
                            .findById(missionId)
                            .orElseThrow(
                                    () ->
                                            SystemException.notFound(
                                                    "Mission not found with id: " + missionId));
            requireMissionAccess(mission, authentication, false);
        }
        return aiTaskDao.findByMissionIdOrderByCreatedAtDesc(missionId).stream()
                .map(sarMapper::toAiTaskResponse)
                .toList();
    }

    @Override
    public AiTaskResponse submitResults(
            Long taskId, AiTaskResultRequest request, Authentication authentication) {
        // Row lock: a retried edge-node submission waits, then sees the finished task and stops.
        AiTask task =
                aiTaskDao
                        .findByIdForUpdate(taskId)
                        .orElseThrow(
                                () ->
                                        SystemException.notFound(
                                                "AI task not found with id: " + taskId));
        if (task.getStatus() == AiTaskStatus.COMPLETED || task.getStatus() == AiTaskStatus.FAILED)
            throw SystemException.conflict("AI_TASK_ALREADY_FINISHED");
        boolean failed = "FAILED".equals(request.status());
        task.setStatus(failed ? AiTaskStatus.FAILED : AiTaskStatus.COMPLETED);
        task.setInferenceTimeMs(request.inferenceTimeMs());
        task.setFps(request.fps());
        task.setDpuUtilization(request.dpuUtilization());
        task.setSocTemperature(request.socTemperature());
        task.setErrorMessage(failed ? request.errorMessage() : null);
        task.setCompletedAt(LocalDateTime.now());
        AiTask saved = aiTaskDao.save(task);

        Mission mission = saved.getMission();
        List<AiDetection> detections =
                failed || request.detections() == null
                        ? List.of()
                        : request.detections().stream()
                                .map(
                                        d ->
                                                new AiDetection(
                                                        saved,
                                                        mission,
                                                        d.label().trim(),
                                                        d.confidence(),
                                                        d.boxTop(),
                                                        d.boxLeft(),
                                                        d.boxWidth(),
                                                        d.boxHeight(),
                                                        d.latitude(),
                                                        d.longitude(),
                                                        d.trackingId()))
                                .toList();
        aiDetectionDao.saveAll(detections);

        if (!detections.isEmpty()
                && (notificationEvents != null || notificationService != null)
                && mission.getCustomer() != null
                && mission.getCustomer().getId() != null) {
            String title = "AI detections - Mission " + mission.getCode();
            String content =
                    detections.size()
                            + " candidate(s) reported by "
                            + saved.getProcessingNode();
            if (notificationEvents != null) {
                notificationEvents.notifyUser(
                        mission.getCustomer().getId(),
                        title,
                        content,
                        NotificationType.SAR_TARGET_FOUND,
                        "MISSION",
                        mission.getId());
            } else {
                try {
                    notificationService.sendNotification(
                            new CreateNotificationRequest(
                                    mission.getCustomer().getId(),
                                    title,
                                    content,
                                    NotificationType.SAR_TARGET_FOUND,
                                    "MISSION",
                                    mission.getId()));
                } catch (RuntimeException ex) {
                    log.warn(
                            "Skipped optional notification dispatch for missionId={}: {}",
                            mission.getId(),
                            ex.getMessage());
                }
            }
        }
        return sarMapper.toAiTaskResponse(saved);
    }

    @Override
    public AiDetectionResponse verifyDetection(
            Long detectionId, VerifyDetectionRequest request, Authentication authentication) {
        AiDetection det =
                aiDetectionDao
                        .findById(detectionId)
                        .orElseThrow(
                                () ->
                                        SystemException.notFound(
                                                "AI Detection not found with id: " + detectionId));
        requireMissionAccess(det.getMission(), authentication, true);

        det.setVerified(request.verified());
        String verifier = authentication != null ? authentication.getName() : "OPERATOR";
        det.setVerifiedBy(verifier);
        AiDetection saved = aiDetectionDao.save(det);

        if (Boolean.TRUE.equals(request.verified()) && saved.getMission() != null) {
            Mission mission = saved.getMission();
            if (sarMissionDao != null && mission.getId() != null) {
                sarMissionDao
                        .findByMissionId(mission.getId())
                        .ifPresent(
                                sar -> {
                                    sar.setSarStatus(SarStatus.TARGET_LOCATED);
                                    sarMissionDao.save(sar);
                                });
            }
            if ((notificationEvents != null || notificationService != null)
                    && mission.getCustomer() != null
                    && mission.getCustomer().getId() != null) {
                String title = "SAR Target Verified - " + saved.getLabel();
                String content =
                        "Verified by "
                                + verifier
                                + " at ("
                                + saved.getLatitude()
                                + ", "
                                + saved.getLongitude()
                                + ")";
                if (notificationEvents != null) {
                    notificationEvents.notifyUser(
                            mission.getCustomer().getId(),
                            title,
                            content,
                            NotificationType.SAR_TARGET_FOUND,
                            "MISSION",
                            mission.getId());
                } else {
                    try {
                        notificationService.sendNotification(
                                new CreateNotificationRequest(
                                        mission.getCustomer().getId(),
                                        title,
                                        content,
                                        NotificationType.SAR_TARGET_FOUND,
                                        "MISSION",
                                        mission.getId()));
                    } catch (RuntimeException ex) {
                        log.warn(
                                "Skipped optional notification dispatch for missionId={}: {}",
                                mission.getId(),
                                ex.getMessage());
                    }
                }
            }
            if (webhookService != null) {
                Map<String, Object> data = new java.util.HashMap<>();
                data.put("detectionId", saved.getId());
                data.put("missionId", mission.getId());
                data.put("label", saved.getLabel());
                data.put("confidence", saved.getConfidence());
                if (saved.getLatitude() != null) data.put("latitude", saved.getLatitude());
                if (saved.getLongitude() != null) data.put("longitude", saved.getLongitude());
                data.put("verifiedBy", verifier);
                webhookService.broadcastEvent("SAR_EMERGENCY_TRIGGERED", data);
            }
        }

        return sarMapper.toAiDetectionResponse(saved);
    }
}
