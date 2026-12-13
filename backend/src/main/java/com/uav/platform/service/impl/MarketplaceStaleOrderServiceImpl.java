package com.uav.platform.service.impl;

import com.uav.platform.dao.IMissionDao;
import com.uav.platform.service.MissionLifecycleService;
import com.uav.platform.service.SystemConfigService;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * Cancels marketplace orders that no provider accepted before their scheduled start passed by
 * {@value #STALE_ORDER_CANCEL_HOURS_KEY} hours. Overdue accepted/in-flight missions are not touched
 * here; they surface as MISSIONS_OVERDUE in the admin alert center.
 */
@Slf4j
@Component
public class MarketplaceStaleOrderServiceImpl {

    static final String STALE_ORDER_CANCEL_HOURS_KEY = "marketplace.stale_order_cancel_hours";
    public static final String AUTO_CANCEL_REASON =
            "Tự động huỷ: quá giờ bay dự kiến mà chưa có đội bay xác nhận";

    private final IMissionDao missions;
    private final MissionLifecycleService lifecycle;
    private final SystemConfigService systemConfig;

    @Value("${app.marketplace.stale-order-worker-enabled:true}")
    boolean workerEnabled = true;

    @Autowired
    public MarketplaceStaleOrderServiceImpl(
            IMissionDao missions,
            MissionLifecycleService lifecycle,
            @Autowired(required = false) SystemConfigService systemConfig) {
        this.missions = missions;
        this.lifecycle = lifecycle;
        this.systemConfig = systemConfig;
    }

    @Scheduled(
            fixedDelayString = "${app.marketplace.stale-order-delay-ms:900000}",
            initialDelayString = "${app.marketplace.stale-order-delay-ms:900000}")
    public void cancelStaleOrders() {
        if (!workerEnabled) return;
        int hours =
                Math.max(
                        1,
                        SystemConfigurationOperations.intOrDefault(
                                systemConfig, STALE_ORDER_CANCEL_HOURS_KEY, 24));
        LocalDateTime cutoff = LocalDateTime.now().minusHours(hours);
        for (Long missionId : missions.findIdsOfUnacceptedMarketplaceOrdersStartedBefore(cutoff)) {
            try {
                // Each call is its own transaction, so one bad mission does not block the rest.
                lifecycle.autoCancelUnacceptedOrder(missionId, cutoff, AUTO_CANCEL_REASON);
            } catch (RuntimeException ex) {
                log.warn(
                        "Stale order auto-cancel failed for missionId={}: {}",
                        missionId,
                        ex.getMessage());
            }
        }
    }
}
