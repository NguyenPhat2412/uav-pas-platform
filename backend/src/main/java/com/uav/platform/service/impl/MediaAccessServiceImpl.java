package com.uav.platform.service.impl;

import com.uav.platform.dao.IEquipmentDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IStationDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.entity.MediaAsset;
import com.uav.platform.enums.*;
import com.uav.platform.enums.MediaVisibility;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.MediaAccessService;
import com.uav.platform.service.PermissionService;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class MediaAccessServiceImpl implements MediaAccessService {
    private final PermissionService permissions;
    private final IMissionDao missions;
    private final IStationDao stations;
    private final IUavDao uavs;
    private final IEquipmentDao equipment;

    @Autowired(required = false)
    private IProviderProfileDao providerProfiles;

    @Override
    public com.uav.platform.dao.base.HibernateSpecification<MediaAsset> readableBy(String actor) {
        if (actor == null) return (root, query, cb) -> cb.disjunction();
        var auth = UsernamePasswordAuthenticationToken.authenticated(actor, null, List.of());
        var scope =
                new com.uav.platform.dto.record.ReadPermissions(
                        permissions.has(auth, "MEDIA_DELETE"),
                        permissions.has(auth, "MISSION_MEDIA_VIEW"),
                        permissions.has(auth, "MISSION_VIEW_ALL"),
                        permissions.has(auth, "STATION_VIEW"),
                        permissions.has(auth, "UAV_VIEW"),
                        permissions.has(auth, "INVENTORY_VIEW"),
                        permissions.has(auth, "MEDIA_VIEW"));
        return com.uav.platform.specification.MediaVisibilitySpecifications.readableBy(
                actor, scope);
    }

    public void requireLink(String type, String id, String actor, boolean write) {
        if ((type == null || type.isBlank()) && (id == null || id.isBlank())) return;
        if (type == null || id == null)
            throw SystemException.badRequest(
                    "Linked type and ID must both be supplied", "INVALID_ARGUMENT");
        long resourceId;
        try {
            resourceId = Long.parseLong(id);
        } catch (NumberFormatException ex) {
            throw SystemException.badRequest("Linked ID must be numeric", "INVALID_ARGUMENT");
        }
        var auth = UsernamePasswordAuthenticationToken.authenticated(actor, null, List.of());
        switch (type) {
            case "MISSION" -> {
                String capability = write ? "MISSION_MEDIA_UPLOAD" : "MISSION_MEDIA_VIEW";
                if (!permissions.has(auth, capability)) throw denied();
                var mission =
                        (write
                                        ? missions.findByIdForUpdate(resourceId)
                                        : missions.findById(resourceId))
                                .orElseThrow(MediaAccessServiceImpl::denied);
                boolean visible =
                        permissions.has(auth, "MISSION_VIEW_ALL")
                                || mission.getCustomer().getUsername().equals(actor)
                                || (mission.getOperator() != null
                                        && mission.getOperator().getUsername().equals(actor));
                if (!visible) throw denied();
                if (write) MissionOperations.requireMediaWritable(mission);
            }
            case "STATION" -> {
                if (!permissions.has(auth, write ? "STATION_UPDATE" : "STATION_VIEW")
                        || !stations.existsById(resourceId)) throw denied();
            }
            case "UAV" -> {
                if (!permissions.has(auth, write ? "UAV_UPDATE" : "UAV_VIEW")
                        || !uavs.existsById(resourceId)) throw denied();
            }
            case "EQUIPMENT" -> {
                if (!permissions.has(auth, write ? "INVENTORY_ITEM_UPDATE" : "INVENTORY_VIEW")
                        || !equipment.existsById(resourceId)) throw denied();
            }
            case "PROVIDER_DOCUMENT" -> {
                if (providerProfiles == null) throw denied();
                var provider =
                        providerProfiles
                                .findById(resourceId)
                                .orElseThrow(MediaAccessServiceImpl::denied);
                boolean isOwner =
                        provider.getUser() != null
                                && java.util.Objects.equals(
                                        provider.getUser().getUsername(), actor);
                if (write) {
                    if (!isOwner
                            || provider.getVerificationStatus()
                                    == ProviderVerificationStatus.SUSPENDED) {
                        throw denied();
                    }
                } else {
                    boolean canModerate =
                            permissions.has(auth, "MARKETPLACE_MODERATE")
                                    || permissions.has(auth, "MEDIA_VIEW")
                                    || permissions.has(auth, "MEDIA_DELETE");
                    if (!isOwner && !canModerate) throw denied();
                }
            }
            default ->
                    throw SystemException.badRequest(
                            "Unsupported linked resource type", "INVALID_ARGUMENT");
        }
    }

    public void requireFile(MediaAsset asset, String actor, boolean write) {
        if (actor == null) throw denied();
        var auth = UsernamePasswordAuthenticationToken.authenticated(actor, null, List.of());
        // Reading a shared file needs no link permission (BA 13.4); writing always does.
        if (!write && asset.getVisibility() == MediaVisibility.PUBLIC) return;
        if (!write
                && asset.getVisibility() == MediaVisibility.PROTECTED
                && permissions.has(auth, "MEDIA_VIEW")) return;
        requireLink(asset.getLinkedEntityType(), asset.getLinkedEntityId(), actor, write);
        if (!java.util.Objects.equals(asset.getUploadedBy(), actor)
                && !permissions.has(auth, "MEDIA_DELETE")) {
            // Mission participants and KYC moderators may view confirmed linked files but cannot
            // overwrite them.
            boolean delegatedRead =
                    !write
                            && ("MISSION".equals(asset.getLinkedEntityType())
                                    || "PROVIDER_DOCUMENT".equals(asset.getLinkedEntityType()));
            if (!delegatedRead) throw denied();
        }
    }

    private static AccessDeniedException denied() {
        return new AccessDeniedException("File or linked resource access denied");
    }
}
