package com.uav.platform.service.impl;

import com.uav.platform.dao.IMissionDao;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.SystemConfigService;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * Honours the "Bảo vệ ký quỹ N ngày" promise: HELD escrow of a completed marketplace mission is
 * released to the provider once N days pass without the customer rejecting the deliverables.
 */
@Slf4j
@Component
public class MarketplaceEscrowAutoReleaseServiceImpl {

    static final String AUTO_RELEASE_DAYS_KEY = "marketplace.escrow_auto_release_days";

    private final IMissionDao missions;
    private final MarketplaceEscrowService escrow;
    private final SystemConfigService systemConfig;

    @Value("${app.marketplace.escrow-auto-release-worker-enabled:true}")
    boolean workerEnabled = true;

    @Autowired
    public MarketplaceEscrowAutoReleaseServiceImpl(
            IMissionDao missions,
            MarketplaceEscrowService escrow,
            @Autowired(required = false) SystemConfigService systemConfig) {
        this.missions = missions;
        this.escrow = escrow;
        this.systemConfig = systemConfig;
    }

    @Scheduled(
            fixedDelayString = "${app.marketplace.escrow-auto-release-delay-ms:3600000}",
            initialDelayString = "${app.marketplace.escrow-auto-release-delay-ms:3600000}")
    public void releaseDue() {
        if (!workerEnabled) return;
        int days =
                Math.max(
                        1,
                        SystemConfigurationOperations.intOrDefault(
                                systemConfig, AUTO_RELEASE_DAYS_KEY, 7));
        LocalDateTime cutoff = LocalDateTime.now().minusDays(days);
        for (Long missionId : missions.findIdsWithHeldEscrowCompletedBefore(cutoff)) {
            try {
                // Each call is its own transaction, so one bad mission does not block the rest.
                escrow.autoReleaseEscrow(missionId, cutoff);
            } catch (RuntimeException ex) {
                log.warn(
                        "Escrow auto-release failed for missionId={}: {}",
                        missionId,
                        ex.getMessage());
            }
        }
    }
}
