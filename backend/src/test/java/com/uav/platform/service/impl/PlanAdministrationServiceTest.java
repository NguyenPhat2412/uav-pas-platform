package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IServicePlanDao;
import com.uav.platform.dao.IUserQuotaDao;
import com.uav.platform.dto.request.ServicePlanRequest;
import com.uav.platform.dto.request.ServicePlanUpdateRequest;
import com.uav.platform.entity.ServicePlan;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.BillingMapper;
import com.uav.platform.service.AuditLogService;

import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

import java.math.BigDecimal;
import java.util.Optional;

class PlanAdministrationServiceTest {
    private final IServicePlanDao repository = mock(IServicePlanDao.class);
    private final IUserQuotaDao quotas = mock(IUserQuotaDao.class);
    private final PlanAdministrationServiceImpl service =
            new PlanAdministrationServiceImpl(
                    repository,
                    Mappers.getMapper(BillingMapper.class),
                    mock(AuditLogService.class),
                    quotas);

    private ServicePlan plan(String code) {
        ServicePlan p = new ServicePlan();
        p.setCode(code);
        p.setName("Plan");
        p.setId(1L);
        p.setActive(true);
        when(repository.findById(1L)).thenReturn(Optional.of(p));
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        return p;
    }

    @Test
    void createRejectsADuplicateCode() {
        when(repository.findByCode("PRO")).thenReturn(Optional.of(new ServicePlan()));
        SystemException e =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.create(
                                        new ServicePlanRequest(
                                                "PRO",
                                                "Pro",
                                                BigDecimal.TEN,
                                                "MONTHLY",
                                                40.0,
                                                2,
                                                true,
                                                null),
                                        "admin"));
        assertEquals(PlanAdministrationServiceImpl.PLAN_EXISTS, e.getMessage());
    }

    @Test
    void updateAppliesEveryTermButKeepsTheCode() {
        plan("PRO");
        var r =
                service.update(
                        1L,
                        new ServicePlanUpdateRequest(
                                " Pro+ ", new BigDecimal("990000"), "YEARLY", 60.0, 3, true, " "),
                        "admin");
        assertEquals("PRO", r.code());
        assertEquals("Pro+", r.name());
        assertEquals("YEARLY", r.billingCycle());
        assertEquals(3, r.maxConcurrentUavs());
        assertTrue(r.allowSarAi());
        assertNull(r.description());
        // ServicePlan defaults to 20h; accounts already on the plan get the new limits.
        verify(quotas).syncPlanLimits(1L, 20.0, 60.0, 3);
    }

    @Test
    void everyPlanCanBeHiddenAndShownIncludingBasic() {
        plan("BASIC");
        assertFalse(service.setActive(1L, false, "admin").active());
        assertTrue(service.setActive(1L, true, "admin").active());
    }
}
