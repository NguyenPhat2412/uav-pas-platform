package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.uav.platform.dao.IMissionDao;
import com.uav.platform.service.MissionLifecycleService;
import com.uav.platform.service.SystemConfigService;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

/** #79/#54: unaccepted marketplace orders past their start are cancelled by the system. */
class MarketplaceStaleOrderServiceImplTest {

    @Test
    void cancelsWithConfiguredHoursAndKeepsGoingAfterAFailure() {
        IMissionDao missions = mock(IMissionDao.class);
        MissionLifecycleService lifecycle = mock(MissionLifecycleService.class);
        SystemConfigService config = mock(SystemConfigService.class);
        when(config.valueOrDefault(
                        eq(MarketplaceStaleOrderServiceImpl.STALE_ORDER_CANCEL_HOURS_KEY),
                        anyString()))
                .thenReturn("6");
        when(missions.findIdsOfUnacceptedMarketplaceOrdersStartedBefore(any()))
                .thenReturn(List.of(1L, 2L));
        when(lifecycle.autoCancelUnacceptedOrder(eq(1L), any(), anyString()))
                .thenThrow(new IllegalStateException("locked"));
        MarketplaceStaleOrderServiceImpl job =
                new MarketplaceStaleOrderServiceImpl(missions, lifecycle, config);

        job.cancelStaleOrders();

        ArgumentCaptor<LocalDateTime> cutoff = ArgumentCaptor.forClass(LocalDateTime.class);
        verify(missions).findIdsOfUnacceptedMarketplaceOrdersStartedBefore(cutoff.capture());
        LocalDateTime expected = LocalDateTime.now().minusHours(6);
        assertTrue(
                Math.abs(
                                Duration.between(
                                                expected.toInstant(ZoneOffset.UTC),
                                                cutoff.getValue().toInstant(ZoneOffset.UTC))
                                        .toSeconds())
                        < 5);
        verify(lifecycle)
                .autoCancelUnacceptedOrder(
                        2L, cutoff.getValue(), MarketplaceStaleOrderServiceImpl.AUTO_CANCEL_REASON);

        job.workerEnabled = false;
        job.cancelStaleOrders();
        verify(missions, times(1)).findIdsOfUnacceptedMarketplaceOrdersStartedBefore(any());
    }

    @Test
    void defaultsToTwentyFourHoursWithoutConfig() {
        IMissionDao missions = mock(IMissionDao.class);
        MarketplaceStaleOrderServiceImpl job =
                new MarketplaceStaleOrderServiceImpl(
                        missions, mock(MissionLifecycleService.class), null);

        job.cancelStaleOrders();

        ArgumentCaptor<LocalDateTime> cutoff = ArgumentCaptor.forClass(LocalDateTime.class);
        verify(missions).findIdsOfUnacceptedMarketplaceOrdersStartedBefore(cutoff.capture());
        LocalDateTime expected = LocalDateTime.now().minusHours(24);
        assertTrue(
                Math.abs(
                                Duration.between(
                                                expected.toInstant(ZoneOffset.UTC),
                                                cutoff.getValue().toInstant(ZoneOffset.UTC))
                                        .toSeconds())
                        < 5);
    }
}
