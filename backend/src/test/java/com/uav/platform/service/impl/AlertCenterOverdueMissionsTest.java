package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IDeviceApiKeyDao;
import com.uav.platform.dto.response.AdminAlertResponse;
import com.uav.platform.service.SystemConfigService;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;

import java.sql.ResultSet;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

/** #79/#54: accepted orders that never flew or never landed raise one admin alert each. */
class AlertCenterOverdueMissionsTest {

    @Test
    @SuppressWarnings("unchecked")
    void overdueAcceptedAndInFlightMissionsRaiseOneAlertEach() throws Exception {
        JdbcTemplate db = mock(JdbcTemplate.class);
        SystemConfigService settings = mock(SystemConfigService.class);
        when(settings.valueOrDefault(
                        eq(AlertCenterServiceImpl.OVERDUE_FLIGHT_ALERT_HOURS_KEY), anyString()))
                .thenReturn("12");
        LocalDateTime now = LocalDateTime.now();
        ResultSet ready = row(7L, "MSN-7", "READY", now.minusHours(20), now.minusHours(18));
        ResultSet flying = row(8L, "MSN-8", "IN_PROGRESS", now.minusHours(30), now.minusHours(15));
        doAnswer(
                        call -> {
                            RowCallbackHandler handler = call.getArgument(1);
                            handler.processRow(ready);
                            handler.processRow(flying);
                            return null;
                        })
                .when(db)
                .query(
                        contains("FROM missions WHERE provider_response_status"),
                        any(RowCallbackHandler.class),
                        any(),
                        any());

        List<AdminAlertResponse> overdue =
                new AlertCenterServiceImpl(
                                db,
                                settings,
                                mock(IDeviceApiKeyDao.class),
                                mock(ObjectProvider.class))
                        .current().items().stream()
                                .filter(a -> a.code().equals("MISSIONS_OVERDUE"))
                                .toList();

        assertEquals(2, overdue.size());
        AdminAlertResponse first =
                overdue.stream().filter(a -> a.id().equals("mission-overdue-7")).findFirst().get();
        assertEquals("READY", first.params().get("status"));
        assertEquals(20L, first.params().get("hours"));
        assertEquals("adminPlatform.alerts.messages.MISSIONS_OVERDUE", first.messageKey());
        AdminAlertResponse second =
                overdue.stream().filter(a -> a.id().equals("mission-overdue-8")).findFirst().get();
        // In-flight missions are late against their expected end, not their start.
        assertEquals(15L, second.params().get("hours"));

        ArgumentCaptor<Object> cutoff = ArgumentCaptor.forClass(Object.class);
        verify(db)
                .query(
                        contains("FROM missions WHERE provider_response_status"),
                        any(RowCallbackHandler.class),
                        cutoff.capture(),
                        any());
        LocalDateTime used = ((Timestamp) cutoff.getValue()).toLocalDateTime();
        assertTrue(
                Math.abs(
                                Duration.between(
                                                now.minusHours(12).toInstant(ZoneOffset.UTC),
                                                used.toInstant(ZoneOffset.UTC))
                                        .toSeconds())
                        < 5);
    }

    private static ResultSet row(
            long id, String code, String status, LocalDateTime start, LocalDateTime end)
            throws Exception {
        ResultSet rs = mock(ResultSet.class);
        when(rs.getLong("id")).thenReturn(id);
        when(rs.getString("code")).thenReturn(code);
        when(rs.getString("status")).thenReturn(status);
        when(rs.getTimestamp("start_time")).thenReturn(Timestamp.valueOf(start));
        when(rs.getTimestamp("expected_end_time")).thenReturn(Timestamp.valueOf(end));
        return rs;
    }
}
