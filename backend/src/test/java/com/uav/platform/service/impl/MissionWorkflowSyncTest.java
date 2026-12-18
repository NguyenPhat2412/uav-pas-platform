package com.uav.platform.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IMissionMediaDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IServiceOfferingDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.response.MissionResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Invoice;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.enums.EscrowStatus;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.ProviderOrderStatus;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.MissionBillingService;
import com.uav.platform.service.MissionEventService;
import com.uav.platform.service.MissionResourceService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.QuotaService;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.List;
import java.util.Optional;

class MissionWorkflowSyncTest {

    @Test
    void requireAssignedOperatorAllowsAssignedOperatorAndProviderOwnerOnly() {
        IMissionDao missions = mock(IMissionDao.class);
        IUserDao users = mock(IUserDao.class);
        PermissionService permissions = mock(PermissionService.class);
        MissionAccessServiceImpl svc = new MissionAccessServiceImpl(missions, users, permissions);

        Mission mission = new Mission();
        mission.setId(43L);

        AppUser operator = new AppUser();
        operator.setUsername("pilot1");
        mission.setOperator(operator);

        Authentication pilotAuth =
                new UsernamePasswordAuthenticationToken("pilot1", null, List.of());
        svc.requireAssignedOperator(mission, pilotAuth);

        AppUser providerOwner = new AppUser();
        providerOwner.setUsername("owner1");
        ProviderProfile provider = new ProviderProfile();
        provider.setUser(providerOwner);
        mission.setProvider(provider);
        Authentication ownerAuth =
                new UsernamePasswordAuthenticationToken("owner1", null, List.of());
        svc.requireAssignedOperator(mission, ownerAuth);

        // Even when operator is not set yet, provider owner can manage their own order.
        mission.setOperator(null);
        svc.requireAssignedOperator(mission, ownerAuth);

        Authentication strangerAuth =
                new UsernamePasswordAuthenticationToken(
                        "admin1", null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));
        assertThatThrownBy(() -> svc.requireAssignedOperator(mission, strangerAuth))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> svc.requireAssignedOperator(mission, null))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void confirmLinksVerifiedCallerProviderAndReconcilesPaidInvoiceToEscrow() {
        IMissionDao missions = mock(IMissionDao.class);
        IServiceOfferingDao services = mock(IServiceOfferingDao.class);
        AuditLogService audit = mock(AuditLogService.class);
        IMissionEventDao events = mock(IMissionEventDao.class);
        QuotaService quotaService = mock(QuotaService.class);
        IMissionMediaDao missionMedia = mock(IMissionMediaDao.class);
        MissionAccessService access = mock(MissionAccessService.class);
        MissionEventService missionEvents = mock(MissionEventService.class);
        MissionResourceService resources = mock(MissionResourceService.class);
        MissionBillingService billing = mock(MissionBillingService.class);
        MissionMapper missionMapper = mock(MissionMapper.class);
        IProviderProfileDao providerProfiles = mock(IProviderProfileDao.class);
        IInvoiceDao invoiceDao = mock(IInvoiceDao.class);
        MarketplaceEscrowService escrowService = mock(MarketplaceEscrowService.class);

        MissionLifecycleServiceImpl lifecycle =
                new MissionLifecycleServiceImpl(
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
                        missionMapper);
        lifecycle.setProviderProfiles(providerProfiles);
        lifecycle.setInvoiceDao(invoiceDao);
        lifecycle.setMarketplaceEscrow(escrowService);

        Mission mission = new Mission();
        mission.setId(43L);
        mission.setCode("MSN-2026-000015");
        mission.setStatus(MissionStatus.PENDING_CONFIRMATION);
        mission.setProviderResponseStatus(ProviderOrderStatus.PENDING_DISPATCH);

        ProviderProfile provider = new ProviderProfile();
        provider.setId(6L);
        provider.setVerificationStatus(ProviderVerificationStatus.VERIFIED);

        Invoice paidInvoice = mock(Invoice.class);
        when(paidInvoice.getId()).thenReturn(37L);
        when(paidInvoice.getStatus()).thenReturn(InvoiceStatus.PAID);
        when(paidInvoice.getEscrowStatus()).thenReturn(EscrowStatus.NONE);
        when(paidInvoice.getProvider()).thenReturn(null);

        Authentication auth =
                new UsernamePasswordAuthenticationToken(
                        "masterrio2412", null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));
        when(access.accessibleForUpdate(43L, auth)).thenReturn(mission);
        when(providerProfiles.findByUserUsername("masterrio2412"))
                .thenReturn(Optional.of(provider));
        when(invoiceDao.findByMissionIdAndStatus(43L, InvoiceStatus.PAID))
                .thenReturn(List.of(paidInvoice));
        when(missionMapper.toResponse(any(Mission.class))).thenReturn(mock(MissionResponse.class));

        lifecycle.confirm(43L, auth);

        assertThat(mission.getStatus()).isEqualTo(MissionStatus.CONFIRMED);
        assertThat(mission.getProvider()).isSameAs(provider);
        assertThat(mission.getProviderResponseStatus()).isEqualTo(ProviderOrderStatus.ACCEPTED);
        verify(paidInvoice).setProvider(provider);
        verify(invoiceDao).save(paidInvoice);
        verify(escrowService).onInvoicePaid(37L);
    }
}
