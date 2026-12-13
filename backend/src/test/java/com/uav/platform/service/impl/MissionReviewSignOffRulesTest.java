package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IEquipmentDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IMissionEventDao;
import com.uav.platform.dao.IMissionPreflightLogDao;
import com.uav.platform.dao.IMissionReviewDao;
import com.uav.platform.dao.IStationDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.MissionReviewUpsertRequest;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionEvent;
import com.uav.platform.entity.MissionReview;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MissionMapper;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.MissionBillingService;
import com.uav.platform.service.MissionDispatchService;
import com.uav.platform.service.MissionLifecycleService;
import com.uav.platform.service.MissionResourceService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

/** upsertReview: explicit acceptance, customer-only sign-off, lock after release, VI timeline. */
class MissionReviewSignOffRulesTest {

    private IMissionReviewDao reviews;
    private IMissionEventDao events;
    private MissionAccessService access;
    private MarketplaceEscrowService escrow;
    private MissionExtendedWorkflowServiceImpl service;
    private Mission mission;
    private final Authentication custAuth = new TestingAuthenticationToken("cust", "pw");
    private final Authentication adminAuth =
            new TestingAuthenticationToken("admin", "pw", "USER_MANAGE");

    @BeforeEach
    void setUp() {
        reviews = mock(IMissionReviewDao.class);
        events = mock(IMissionEventDao.class);
        access = mock(MissionAccessService.class);
        escrow = mock(MarketplaceEscrowService.class);
        service =
                new MissionExtendedWorkflowServiceImpl(
                        mock(IMissionDao.class),
                        events,
                        reviews,
                        mock(IMissionPreflightLogDao.class),
                        null,
                        mock(IStationDao.class),
                        mock(IUavDao.class),
                        null,
                        mock(IEquipmentDao.class),
                        mock(IUserDao.class),
                        access,
                        mock(MissionLifecycleService.class),
                        mock(MissionDispatchService.class),
                        mock(MissionResourceService.class),
                        mock(MissionBillingService.class),
                        null,
                        null,
                        mock(MissionMapper.class),
                        null,
                        null,
                        null);
        ReflectionTestUtils.setField(service, "marketplaceEscrow", escrow);

        AppUser customer = new AppUser();
        customer.setId(10L);
        customer.setUsername("cust");
        mission = new Mission();
        mission.setId(10L);
        mission.setCode("MSN-010");
        mission.setCustomer(customer);
        mission.setStatus(MissionStatus.COMPLETED);
        when(access.accessibleForUpdate(eq(10L), any())).thenReturn(mission);
        when(access.user("cust")).thenReturn(customer);
        when(access.hasAuthority(adminAuth, "USER_MANAGE")).thenReturn(true);
        when(reviews.findByMissionId(10L)).thenReturn(Optional.empty());
        when(reviews.save(any(MissionReview.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void deliverablesAcceptedMustBeExplicit() {
        SystemException ex =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.upsertReview(
                                        10L,
                                        new MissionReviewUpsertRequest(5, 5, 5, null, null),
                                        custAuth));
        assertEquals("deliverablesAccepted", ex.getField());
        verify(escrow, never()).onMissionReviewed(any());
    }

    @Test
    void adminCannotSignOffOnTheCustomersBehalf() {
        assertThrows(
                AccessDeniedException.class,
                () ->
                        service.upsertReview(
                                10L,
                                new MissionReviewUpsertRequest(5, 5, 5, true, null),
                                adminAuth));
        verify(escrow, never()).onMissionReviewed(any());
    }

    @Test
    void reviewIsLockedOnceEscrowIsReleased() {
        MissionReview existing = new MissionReview();
        existing.setId(50L);
        existing.setMission(mission);
        existing.setOverallRating(5);
        when(reviews.findByMissionId(10L)).thenReturn(Optional.of(existing));
        when(escrow.hasReleasedEscrow(10L)).thenReturn(true);

        SystemException ex =
                assertThrows(
                        SystemException.class,
                        () ->
                                service.upsertReview(
                                        10L,
                                        new MissionReviewUpsertRequest(1, 1, 1, true, "đổi ý"),
                                        custAuth));
        assertEquals("REVIEW_LOCKED", ex.getCode());
        assertEquals(5, existing.getOverallRating());
    }

    @Test
    void customerSignOffWritesVietnameseTimeline() {
        service.upsertReview(10L, new MissionReviewUpsertRequest(4, 4, 4, true, null), custAuth);
        service.upsertReview(10L, new MissionReviewUpsertRequest(2, 2, 2, false, null), custAuth);

        ArgumentCaptor<MissionEvent> captor = ArgumentCaptor.forClass(MissionEvent.class);
        verify(events, times(2)).save(captor.capture());
        assertEquals(
                "Khách hàng nghiệm thu, đánh giá 4/5",
                captor.getAllValues().get(0).getDescription());
        assertEquals(
                "Khách hàng yêu cầu bổ sung, đánh giá 2/5",
                captor.getAllValues().get(1).getDescription());
        verify(escrow, times(2)).onMissionReviewed(10L);
    }
}
