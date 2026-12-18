package com.uav.platform.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dao.IAiDetectionDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IRefreshTokenDao;
import com.uav.platform.dao.ISarMissionDao;
import com.uav.platform.dao.IStationDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dao.IUiTranslationDao;
import com.uav.platform.dto.record.DriveAboutInfo;
import com.uav.platform.dto.record.DriveUploadedFile;
import com.uav.platform.dto.request.GoogleOAuthAuthorizeRequest;
import com.uav.platform.dto.request.UpsertUiTranslationRequest;
import com.uav.platform.dto.response.OperationsReportResponse;
import com.uav.platform.dto.response.PublicLocaleBundleResponse;
import com.uav.platform.dto.response.StorageDriveNodeResponse;
import com.uav.platform.dto.response.UiTranslationRowResponse;
import com.uav.platform.entity.AiDetection;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Equipment;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.RefreshToken;
import com.uav.platform.entity.SarMission;
import com.uav.platform.entity.Station;
import com.uav.platform.entity.StorageDriveNode;
import com.uav.platform.entity.StorageDriveObject;
import com.uav.platform.entity.Uav;
import com.uav.platform.entity.UiTranslation;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.ClientKind;
import com.uav.platform.enums.DriveNodeHealth;
import com.uav.platform.enums.EquipmentType;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.UavStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.security.JwtTokenProvider;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.AuthSessionLock;
import com.uav.platform.service.PermissionService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;

class SonarBranch1OpsMiscTest {

    @AfterEach
    void tearDownRequestContext() {
        RequestContextHolder.resetRequestAttributes();
    }

    // ==================== FlightHoursOperations ====================

    @Test
    void flightHoursOperations_coversAllBranches() {
        LocalDateTime start = LocalDateTime.of(2026, 6, 1, 9, 0);
        assertThat(FlightHoursOperations.plannedHours(null, start)).isEqualTo(1.0);
        assertThat(FlightHoursOperations.plannedHours(start, null)).isEqualTo(1.0);
        assertThat(FlightHoursOperations.plannedHours(start, start)).isEqualTo(1.0);
        assertThat(FlightHoursOperations.plannedHours(start, start.minusMinutes(15)))
                .isEqualTo(1.0);
        assertThat(FlightHoursOperations.plannedHours(start, start.plusMinutes(10))).isEqualTo(0.5);
        assertThat(FlightHoursOperations.plannedHours(start, start.plusMinutes(90))).isEqualTo(1.5);
    }

    // ==================== SupportTokenOperations ====================

    @Test
    void supportTokenOperations_coversCollisionAndFallbackBranches() {
        LocalDate date = LocalDate.of(2026, 5, 2);
        String firstCode = SupportTokenOperations.nextUniqueCode(date, c -> false);
        assertThat(firstCode).startsWith("SUP-20260502-");

        AtomicInteger codeTries = new AtomicInteger();
        String fallbackCode =
                SupportTokenOperations.nextUniqueCode(
                        date,
                        c -> {
                            codeTries.incrementAndGet();
                            return true;
                        });
        assertThat(codeTries.get()).isEqualTo(16);
        assertThat(fallbackCode).startsWith("SUP-20260502-");

        String firstToken = SupportTokenOperations.nextUniqueVisitorToken(t -> false);
        assertThat(firstToken).hasSize(48);

        AtomicInteger tokenTries = new AtomicInteger();
        String fallbackToken =
                SupportTokenOperations.nextUniqueVisitorToken(
                        t -> {
                            tokenTries.incrementAndGet();
                            return true;
                        });
        assertThat(tokenTries.get()).isEqualTo(8);
        assertThat(fallbackToken).hasSize(48);
    }

    // ==================== EquipmentOperations ====================

    @Test
    void equipmentOperations_coversAllMutationsAndGuardExceptions() {
        Station s1 = new Station();
        s1.setId(1L);
        Station s2 = new Station();
        s2.setId(2L);
        Equipment eq = new Equipment("Camera", EquipmentType.CAMERA, "SN-1", s1);
        eq.setQuantity(0);
        eq.setAvailableQuantity(0);
        eq.setReservedQuantity(0);

        EquipmentOperations.update(eq, "Thermal Cam", EquipmentType.SENSOR, s2);
        assertThat(eq.getName()).isEqualTo("Thermal Cam");
        assertThat(eq.getType()).isEqualTo(EquipmentType.SENSOR);
        assertThat(eq.getStation()).isSameAs(s2);

        EquipmentOperations.stockIn(eq, 5);
        assertThat(eq.getQuantity()).isEqualTo(5);
        assertThat(eq.getAvailableQuantity()).isEqualTo(5);

        assertThatThrownBy(() -> EquipmentOperations.stockIn(eq, 0))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(() -> EquipmentOperations.stockIn(eq, -2))
                .isInstanceOf(SystemException.class);

        EquipmentOperations.reserve(eq, 3);
        assertThat(eq.getAvailableQuantity()).isEqualTo(2);
        assertThat(eq.getReservedQuantity()).isEqualTo(3);

        assertThatThrownBy(() -> EquipmentOperations.reserve(eq, 5))
                .isInstanceOf(SystemException.class);

        EquipmentOperations.release(eq, 2);
        assertThat(eq.getReservedQuantity()).isEqualTo(1);
        assertThat(eq.getAvailableQuantity()).isEqualTo(4);

        assertThatThrownBy(() -> EquipmentOperations.release(eq, 5))
                .isInstanceOf(SystemException.class);

        EquipmentOperations.stockOut(eq, 2);
        assertThat(eq.getQuantity()).isEqualTo(3);
        assertThat(eq.getAvailableQuantity()).isEqualTo(2);

        EquipmentOperations.transferOut(eq, 2);
        assertThat(eq.getQuantity()).isEqualTo(1);
        assertThat(eq.getAvailableQuantity()).isEqualTo(0);

        assertThatThrownBy(() -> EquipmentOperations.stockOut(eq, 1))
                .isInstanceOf(SystemException.class);
    }

    // ==================== RefreshTokenServiceImpl ====================

    @Test
    void refreshTokenService_coversAllBranches() {
        IRefreshTokenDao dao = mock(IRefreshTokenDao.class);
        JwtTokenProvider jwt = mock(JwtTokenProvider.class);
        AuthSessionLock lock = mock(AuthSessionLock.class);
        RefreshTokenServiceImpl svc = new RefreshTokenServiceImpl(dao, jwt, lock);

        AppUser user = new AppUser();
        user.setId(10L);
        user.setUsername("pilot");
        when(lock.lock(user)).thenReturn(user);
        when(jwt.getRefreshExpirationMs()).thenReturn(60_000L);
        when(dao.save(any(RefreshToken.class))).thenAnswer(inv -> inv.getArgument(0));

        // createRefreshToken without servlet context -> WEB
        RefreshToken webToken = svc.createRefreshToken(user);
        assertThat(webToken.getClient()).isEqualTo(ClientKind.WEB);

        // createRefreshToken with null client -> WEB
        RefreshToken nullClientToken = svc.createRefreshToken(user, null);
        assertThat(nullClientToken.getClient()).isEqualTo(ClientKind.WEB);

        // createRefreshToken with servlet header -> IOS
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader(ClientKind.HEADER, "ios");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(req));
        RefreshToken mobileToken = svc.createRefreshToken(user);
        assertThat(mobileToken.getClient()).isEqualTo(ClientKind.IOS);
        RequestContextHolder.resetRequestAttributes();

        // findByToken null, blank, non-blank
        assertThat(svc.findByToken(null)).isEmpty();
        assertThat(svc.findByToken("   ")).isEmpty();
        when(dao.findByToken("tok-1")).thenReturn(Optional.of(webToken));
        assertThat(svc.findByToken("tok-1")).contains(webToken);

        // findUserIdByToken null, blank, non-blank
        assertThat(svc.findUserIdByToken(null)).isEmpty();
        assertThat(svc.findUserIdByToken(" ")).isEmpty();
        when(dao.findUserIdByToken("tok-missing")).thenReturn(Optional.empty());
        assertThat(svc.findByTokenForUpdate("tok-missing")).isEmpty();

        // owner found, lockById empty
        when(dao.findUserIdByToken("tok-nolock")).thenReturn(Optional.of(10L));
        when(lock.lockById(10L)).thenReturn(Optional.empty());
        assertThat(svc.findByTokenForUpdate("tok-nolock")).isEmpty();

        // owner found, lockById present, token found & refreshed
        when(dao.findUserIdByToken("tok-ok")).thenReturn(Optional.of(10L));
        when(lock.lockById(10L)).thenReturn(Optional.of(user));
        when(dao.findByTokenForUpdate("tok-ok")).thenReturn(Optional.of(webToken));
        assertThat(svc.findByTokenForUpdate("tok-ok")).contains(webToken);
        verify(dao).refresh(webToken);

        // verifyExpiration: null, valid, expired, revoked
        assertThatThrownBy(() -> svc.verifyExpiration(null)).isInstanceOf(SystemException.class);
        assertThat(svc.verifyExpiration(webToken)).isSameAs(webToken);

        RefreshToken expired = new RefreshToken(user, "exp", Instant.now().minusSeconds(30));
        assertThatThrownBy(() -> svc.verifyExpiration(expired)).isInstanceOf(SystemException.class);
        verify(dao).delete(expired);

        RefreshToken revoked = new RefreshToken(user, "rev", Instant.now().plusSeconds(300));
        RefreshTokenServiceImpl.revoke(revoked);
        assertThatThrownBy(() -> svc.verifyExpiration(revoked)).isInstanceOf(SystemException.class);
        verify(dao).delete(revoked);

        // revokeToken: null, blank, valid
        svc.revokeToken(null);
        svc.revokeToken("   ");
        RefreshToken active = new RefreshToken(user, "tok-revoke", Instant.now().plusSeconds(300));
        when(dao.findUserIdByToken("tok-revoke")).thenReturn(Optional.of(10L));
        when(dao.findByTokenForUpdate("tok-revoke")).thenReturn(Optional.of(active));
        svc.revokeToken("tok-revoke");
        assertThat(active.isRevoked()).isTrue();

        // deleteByUser
        when(dao.deleteByUser(user)).thenReturn(2);
        assertThat(svc.deleteByUser(user)).isEqualTo(2);

        // purgeExpiredTokens: 0 and > 0
        when(dao.deleteExpiredTokens(any(Instant.class))).thenReturn(0, 5);
        svc.purgeExpiredTokens();
        svc.purgeExpiredTokens();
        verify(dao, times(2)).deleteExpiredTokens(any(Instant.class));
    }

    // ==================== ReportServiceImpl ====================

    @Test
    void reportService_coversAuthScopeStatusesUavsSarAndDetections() {
        IMissionDao missionDao = mock(IMissionDao.class);
        IUavDao uavDao = mock(IUavDao.class);
        IStationDao stationDao = mock(IStationDao.class);
        ISarMissionDao sarDao = mock(ISarMissionDao.class);
        IAiDetectionDao aiDao = mock(IAiDetectionDao.class);
        PermissionService perm = mock(PermissionService.class);

        ReportServiceImpl noPermSvc =
                new ReportServiceImpl(missionDao, uavDao, stationDao, sarDao, aiDao);
        ReportServiceImpl svc =
                new ReportServiceImpl(missionDao, uavDao, stationDao, sarDao, aiDao, perm);

        // Unauthorized checks
        assertThatThrownBy(() -> svc.getOperationsSummary(null))
                .isInstanceOf(SystemException.class);
        Authentication unauth = mock(Authentication.class);
        when(unauth.isAuthenticated()).thenReturn(false);
        assertThatThrownBy(() -> svc.getOperationsSummary(unauth))
                .isInstanceOf(SystemException.class);
        AnonymousAuthenticationToken anon =
                new AnonymousAuthenticationToken(
                        "k", "anon", AuthorityUtils.createAuthorityList("ROLE_ANONYMOUS"));
        assertThatThrownBy(() -> svc.getOperationsSummary(anon))
                .isInstanceOf(SystemException.class);

        AppUser custActor = new AppUser();
        custActor.setUsername("alice");
        AppUser other = new AppUser();
        other.setUsername("bob");

        LocalDateTime now = LocalDateTime.of(2026, 6, 1, 10, 0);
        // m1: customer=alice, COMPLETED, valid times (2h)
        Mission m1 = new Mission();
        m1.setId(1L);
        m1.setCustomer(custActor);
        m1.setStatus(MissionStatus.COMPLETED);
        m1.setStartTime(now);
        m1.setExpectedEndTime(now.plusHours(2));

        // m2: customer=null, operator=alice, FAILED, startTime != null, endTime == null
        Mission m2 = new Mission();
        m2.setId(2L);
        m2.setOperator(custActor);
        m2.setStatus(MissionStatus.FAILED);
        m2.setStartTime(now);
        m2.setExpectedEndTime(null);

        // m3: customer=bob, operator=bob, DRAFT, startTime == null
        Mission m3 = new Mission();
        m3.setId(3L);
        m3.setCustomer(other);
        m3.setOperator(other);
        m3.setStatus(MissionStatus.DRAFT);

        // m4: customer=bob, operator=null
        Mission m4 = new Mission();
        m4.setId(4L);
        m4.setCustomer(other);
        m4.setStatus(MissionStatus.IN_PROGRESS);

        Uav u1 = new Uav("M1", "S1", "DJI");
        u1.setStatus(UavStatus.AVAILABLE);
        Uav u2 = new Uav("M2", "S2", "DJI");
        u2.setStatus(UavStatus.IN_USE);
        Uav u3 = new Uav("M3", "S3", "DJI");
        u3.setStatus(UavStatus.ASSIGNED);
        Uav u4 = new Uav("M4", "S4", "DJI");
        u4.setStatus(UavStatus.MAINTENANCE);
        Uav u5 = new Uav("M5", "S5", "DJI");
        u5.setStatus(UavStatus.INACTIVE);

        SarMission sarVisible = new SarMission();
        sarVisible.setMission(m1);
        SarMission sarHidden = new SarMission();
        sarHidden.setMission(m3);
        SarMission sarNullMission = new SarMission();
        sarNullMission.setMission(null);

        AiDetection d1 =
                new AiDetection(null, m1, "Person", 0.95, 0.0, 0.0, 1.0, 1.0, 0.0, 0.0, "t1");
        d1.setVerified(true);
        AiDetection d2 =
                new AiDetection(null, m1, "vehicle", 0.9, 0.0, 0.0, 1.0, 1.0, 0.0, 0.0, "t2");
        d2.setVerified(true);
        AiDetection d3 = new AiDetection(null, m1, null, 0.9, 0.0, 0.0, 1.0, 1.0, 0.0, 0.0, "t3");
        d3.setVerified(true);
        AiDetection d4 =
                new AiDetection(null, m1, "person", 0.9, 0.0, 0.0, 1.0, 1.0, 0.0, 0.0, "t4");
        d4.setVerified(false);
        AiDetection d5 =
                new AiDetection(null, m3, "person", 0.9, 0.0, 0.0, 1.0, 1.0, 0.0, 0.0, "t5");
        d5.setVerified(true);
        AiDetection d6 =
                new AiDetection(null, null, "person", 0.9, 0.0, 0.0, 1.0, 1.0, 0.0, 0.0, "t6");
        d6.setVerified(true);

        when(missionDao.findAll()).thenReturn(List.of(m1, m2, m3, m4));
        when(uavDao.findAll()).thenReturn(List.of(u1, u2, u3, u4, u5));
        when(stationDao.count()).thenReturn(3L);
        when(sarDao.findAll()).thenReturn(List.of(sarVisible, sarHidden, sarNullMission));
        when(sarDao.count()).thenReturn(3L);
        when(aiDao.findAll()).thenReturn(List.of(d1, d2, d3, d4, d5, d6));

        Authentication aliceAuth = new TestingAuthenticationToken("alice", "pw", "ROLE_USER");

        // Scoped view (permissionService == null)
        OperationsReportResponse scoped = noPermSvc.getOperationsSummary(aliceAuth);
        assertThat(scoped.totalMissions()).isEqualTo(2);
        assertThat(scoped.completedMissions()).isEqualTo(1);
        assertThat(scoped.failedMissions()).isEqualTo(1);
        assertThat(scoped.activeUavCount()).isEqualTo(3);
        assertThat(scoped.maintenanceUavCount()).isEqualTo(1);
        assertThat(scoped.sarOperationsCount()).isEqualTo(1);
        assertThat(scoped.victimsRescuedCount()).isEqualTo(1);
        assertThat(scoped.missionSuccessRate()).isEqualTo(50.0);

        // View all via USER_MANAGE (MISSION_VIEW_ALL false, USER_MANAGE true)
        when(perm.has(aliceAuth, "MISSION_VIEW_ALL")).thenReturn(false);
        when(perm.has(aliceAuth, "USER_MANAGE")).thenReturn(true);
        OperationsReportResponse allByAdmin = svc.getOperationsSummary(aliceAuth);
        assertThat(allByAdmin.totalMissions()).isEqualTo(4);
        assertThat(allByAdmin.sarOperationsCount()).isEqualTo(3);
        assertThat(allByAdmin.victimsRescuedCount()).isEqualTo(3);

        // View all via MISSION_VIEW_ALL + CSV export
        when(perm.has(aliceAuth, "MISSION_VIEW_ALL")).thenReturn(true);
        String csv = svc.exportOperationsCsv(aliceAuth);
        assertThat(csv).contains("Tổng số nhiệm vụ,4,nhiệm vụ");

        // Empty missions -> 100.0 success rate
        when(missionDao.findAll()).thenReturn(List.of());
        when(perm.has(aliceAuth, "MISSION_VIEW_ALL")).thenReturn(false);
        when(perm.has(aliceAuth, "USER_MANAGE")).thenReturn(false);
        OperationsReportResponse empty = svc.getOperationsSummary(aliceAuth);
        assertThat(empty.missionSuccessRate()).isEqualTo(100.0);
    }

    // ==================== StoragePoolOperations ====================

    @Test
    void storagePoolOperations_coversQuotaOAuthNodeStateSanitizeAndMasks() throws Exception {
        // computeQuotaTotals
        assertThat(StoragePoolOperations.computeQuotaTotals(List.of())).containsExactly(null, null);

        StorageDriveNode unlimited = new StorageDriveNode();
        unlimited.setEnabled(true);
        unlimited.setQuotaLimitBytes(null);
        assertThat(StoragePoolOperations.computeQuotaTotals(List.of(unlimited)))
                .containsExactly(null, null);

        StorageDriveNode zeroLimit = new StorageDriveNode();
        zeroLimit.setEnabled(true);
        zeroLimit.setQuotaLimitBytes(0L);
        assertThat(StoragePoolOperations.computeQuotaTotals(List.of(zeroLimit)))
                .containsExactly(null, null);

        StorageDriveNode disabledNull = new StorageDriveNode();
        disabledNull.setEnabled(false);
        disabledNull.setQuotaLimitBytes(null);
        StorageDriveNode disabledWithLimit = new StorageDriveNode();
        disabledWithLimit.setEnabled(false);
        disabledWithLimit.setQuotaLimitBytes(500L);
        StorageDriveNode n1 = new StorageDriveNode();
        n1.setEnabled(true);
        n1.setQuotaLimitBytes(1000L);
        n1.setQuotaUsedBytes(null);
        StorageDriveNode n2 = new StorageDriveNode();
        n2.setEnabled(true);
        n2.setQuotaLimitBytes(1000L);
        n2.setQuotaUsedBytes(400L);

        assertThat(
                        StoragePoolOperations.computeQuotaTotals(
                                List.of(disabledNull, disabledWithLimit, n1, n2)))
                .containsExactly(2000L, 1600L);

        // buildOAuthStateMap: null request, empty fields, populated fields
        Map<String, Object> fromNull =
                StoragePoolOperations.buildOAuthStateMap(null, "admin", "http://cb", "http://app");
        assertThat(fromNull).containsEntry("displayName", "").containsEntry("priorityWeight", 100);

        GoogleOAuthAuthorizeRequest emptyReq =
                new GoogleOAuthAuthorizeRequest("  ", "", null, null, null, null);
        Map<String, Object> fromEmpty =
                StoragePoolOperations.buildOAuthStateMap(
                        emptyReq, "admin", "http://cb", "http://app");
        assertThat(fromEmpty)
                .containsEntry("maxUsagePercent", 92)
                .containsEntry("routedModules", "ALL");

        GoogleOAuthAuthorizeRequest fullReq =
                new GoogleOAuthAuthorizeRequest(
                        " Drive Main ", " folder-1 ", 250, 88, "video, image, VIDEO", "http://app");
        Map<String, Object> fromFull =
                StoragePoolOperations.buildOAuthStateMap(
                        fullReq, "admin", "http://cb", "http://app");
        assertThat(fromFull)
                .containsEntry("displayName", "Drive Main")
                .containsEntry("rootFolderId", "folder-1")
                .containsEntry("priorityWeight", 250)
                .containsEntry("maxUsagePercent", 88)
                .containsEntry("routedModules", "VIDEO,IMAGE");

        // applyOAuthCallbackNode: displayName present, blank with email, blank without email
        ObjectMapper mapper = new ObjectMapper();
        StorageDriveNode node = new StorageDriveNode();
        node.setMaxUsagePercent(90);
        JsonNode stateWithName =
                mapper.readTree(
                        "{\"displayName\":\"Primary\",\"priorityWeight\":150,\"maxUsagePercent\":85,\"routedModules\":\"ALL\"}");
        StoragePoolOperations.applyOAuthCallbackNode(
                node,
                stateWithName,
                new DriveAboutInfo("ops@uav.vn", 1000L, 100L, 80L),
                "enc",
                "root");
        assertThat(node.getDisplayName()).isEqualTo("Primary");
        assertThat(node.getHealthStatus()).isEqualTo(DriveNodeHealth.UP);

        StorageDriveNode nodeFromEmail = new StorageDriveNode();
        nodeFromEmail.setCode("fixed-code");
        nodeFromEmail.setMaxUsagePercent(80);
        JsonNode emptyState = mapper.readTree("{}");
        StoragePoolOperations.applyOAuthCallbackNode(
                nodeFromEmail,
                emptyState,
                new DriveAboutInfo("pilot@uav.vn", 1000L, 950L, 950L),
                "enc",
                "r");
        assertThat(nodeFromEmail.getDisplayName()).isEqualTo("Google Drive · pilot@uav.vn");
        assertThat(nodeFromEmail.getHealthStatus()).isEqualTo(DriveNodeHealth.QUOTA_FULL);

        StorageDriveNode nodeNoEmail = new StorageDriveNode();
        StoragePoolOperations.applyOAuthCallbackNode(
                nodeNoEmail, emptyState, new DriveAboutInfo("  ", null, null, null), "enc", "r");
        assertThat(nodeNoEmail.getDisplayName()).startsWith("Google Drive #gdrive-");

        // buildDriveObject
        StorageDriveObject obj =
                StoragePoolOperations.buildDriveObject(
                        "mission/a.jpg",
                        node,
                        new DriveUploadedFile("f1", "d1", "mission", "a.jpg", "image/jpeg", 42L));
        assertThat(obj.getObjectKey()).isEqualTo("mission/a.jpg");
        assertThat(obj.getSizeBytes()).isEqualTo(42L);

        // toNodeDto branches: null limit, zero limit, limit>0 & used==null, limit>0 & used!=null
        StorageDriveNode dtoNode = new StorageDriveNode();
        dtoNode.setQuotaLimitBytes(null);
        dtoNode.setQuotaUsedBytes(null);
        StorageDriveNodeResponse r1 = StoragePoolOperations.toNodeDto(dtoNode, 1, 10);
        assertThat(r1.freeBytes()).isNull();
        assertThat(r1.usagePercent()).isNull();

        dtoNode.setQuotaLimitBytes(0L);
        assertThat(StoragePoolOperations.toNodeDto(dtoNode, 1, 10).freeBytes()).isNull();

        dtoNode.setQuotaLimitBytes(1000L);
        dtoNode.setQuotaUsedBytes(null);
        StorageDriveNodeResponse r2 = StoragePoolOperations.toNodeDto(dtoNode, 1, 10);
        assertThat(r2.freeBytes()).isEqualTo(1000L);
        assertThat(r2.usagePercent()).isNull();

        dtoNode.setQuotaUsedBytes(250L);
        StorageDriveNodeResponse r3 = StoragePoolOperations.toNodeDto(dtoNode, 1, 10);
        assertThat(r3.freeBytes()).isEqualTo(750L);
        assertThat(r3.usagePercent()).isEqualTo(25.0);

        // verifyAndParseState
        StorageAllocationOperations allocator = mock(StorageAllocationOperations.class);
        assertThatThrownBy(() -> StoragePoolOperations.verifyAndParseState(null, allocator, mapper))
                .isInstanceOf(SystemException.class);
        assertThatThrownBy(
                        () -> StoragePoolOperations.verifyAndParseState("nodot", allocator, mapper))
                .isInstanceOf(SystemException.class);

        when(allocator.verifyOAuthState("bad", "sig")).thenReturn(false);
        assertThatThrownBy(
                        () ->
                                StoragePoolOperations.verifyAndParseState(
                                        "bad.sig", allocator, mapper))
                .isInstanceOf(SystemException.class);

        String expiredPayload =
                Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString("{\"exp\":100}".getBytes(StandardCharsets.UTF_8));
        when(allocator.verifyOAuthState(expiredPayload, "ok")).thenReturn(true);
        assertThatThrownBy(
                        () ->
                                StoragePoolOperations.verifyAndParseState(
                                        expiredPayload + ".ok", allocator, mapper))
                .isInstanceOf(SystemException.class);

        String corruptPayload =
                Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString("not-json".getBytes(StandardCharsets.UTF_8));
        when(allocator.verifyOAuthState(corruptPayload, "ok")).thenReturn(true);
        assertThatThrownBy(
                        () ->
                                StoragePoolOperations.verifyAndParseState(
                                        corruptPayload + ".ok", allocator, mapper))
                .isInstanceOf(SystemException.class);

        long futureExp = Instant.now().plusSeconds(300).getEpochSecond();
        String validPayload =
                Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString(
                                ("{\"exp\":" + futureExp + ",\"actor\":\"admin\"}")
                                        .getBytes(StandardCharsets.UTF_8));
        when(allocator.verifyOAuthState(validPayload, "sig")).thenReturn(true);
        JsonNode parsed =
                StoragePoolOperations.verifyAndParseState(validPayload + ".sig", allocator, mapper);
        assertThat(parsed.path("actor").asText()).isEqualTo("admin");

        // sanitizeReturnOrigin
        Set<String> allowed = Set.of("https://app.uav.vn");
        assertThat(
                        StoragePoolOperations.sanitizeReturnOrigin(
                                "https://app.uav.vn///", allowed, "https://default.uav.vn/"))
                .isEqualTo("https://app.uav.vn");
        assertThat(
                        StoragePoolOperations.sanitizeReturnOrigin(
                                "http://localhost:3000/", allowed, "https://default.uav.vn/"))
                .isEqualTo("http://localhost:3000");
        assertThat(
                        StoragePoolOperations.sanitizeReturnOrigin(
                                "https://evil.example", allowed, "https://default.uav.vn/"))
                .isEqualTo("https://default.uav.vn");
        assertThat(
                        StoragePoolOperations.sanitizeReturnOrigin(
                                "  ", allowed, "https://default.uav.vn/"))
                .isEqualTo("https://default.uav.vn");

        // buildCallbackRedirect
        URI okUri = StoragePoolOperations.buildCallbackRedirect("https://app.uav.vn", true, "n1");
        assertThat(okUri.toString()).contains("driveConnected=n1");
        URI errUri =
                StoragePoolOperations.buildCallbackRedirect("https://app.uav.vn", false, "err");
        assertThat(errUri.toString()).contains("driveError=err");

        // normalizeModules
        assertThat(StoragePoolOperations.normalizeModules(null)).isEqualTo("ALL");
        assertThat(StoragePoolOperations.normalizeModules(" , , ")).isEqualTo("ALL");
        assertThat(StoragePoolOperations.normalizeModules("video, all")).isEqualTo("ALL");
        assertThat(StoragePoolOperations.normalizeModules("video, image")).isEqualTo("VIDEO,IMAGE");

        // generateNodeCode
        assertThat(StoragePoolOperations.generateNodeCode(null)).startsWith("gdrive-");
        assertThat(StoragePoolOperations.generateNodeCode("no-at-sign")).startsWith("gdrive-");
        assertThat(StoragePoolOperations.generateNodeCode("!!!@uav.vn")).startsWith("gdrive-");
        assertThat(StoragePoolOperations.generateNodeCode("short@uav.vn"))
                .startsWith("gdrive-short-");
        assertThat(StoragePoolOperations.generateNodeCode("verylongaccountname123@uav.vn"))
                .startsWith("gdrive-verylongaccoun-");

        // maskClientId
        assertThat(StoragePoolOperations.maskClientId("  ")).isNull();
        assertThat(StoragePoolOperations.maskClientId("abc")).isEqualTo("abc…");
        assertThat(StoragePoolOperations.maskClientId("1234567890")).isEqualTo("1234…");
        assertThat(StoragePoolOperations.maskClientId("123456789012345678901234"))
                .isEqualTo("1234567890…345678901234");
    }

    // ==================== UiTranslationServiceImpl ====================

    @Test
    void uiTranslationService_coversBundleSearchUpsertAndDeleteBranches() {
        IUiTranslationDao repo = mock(IUiTranslationDao.class);
        AuditLogService audit = mock(AuditLogService.class);
        UiTranslationServiceImpl svc = new UiTranslationServiceImpl(repo, audit);
        UiTranslationServiceImpl svcNoAudit = new UiTranslationServiceImpl(repo, null);

        // normalizeLocaleCode & inferNamespace
        assertThat(UiTranslationServiceImpl.normalizeLocaleCode(null)).isEqualTo("vi");
        assertThat(UiTranslationServiceImpl.normalizeLocaleCode("en-US")).isEqualTo("en");
        assertThat(UiTranslationServiceImpl.normalizeLocaleCode("ja")).isEqualTo("ja");
        assertThat(UiTranslationServiceImpl.normalizeLocaleCode("jp")).isEqualTo("ja");
        assertThat(UiTranslationServiceImpl.normalizeLocaleCode("vi")).isEqualTo("vi");
        assertThat(UiTranslationServiceImpl.inferNamespace("home.title", " custom "))
                .isEqualTo("custom");
        assertThat(UiTranslationServiceImpl.inferNamespace("home.title", null)).isEqualTo("home");
        assertThat(UiTranslationServiceImpl.inferNamespace("flatkey", "")).isEqualTo("common");
        assertThat(UiTranslationServiceImpl.inferNamespace(".leading", "")).isEqualTo("common");

        // getPublicBundle: skip blank key / null msg, nested shared parent + scalar overwrite,
        // cache hit, explicit namespace
        UiTranslation tBlank = new UiTranslation();
        tBlank.setTranslationKey("  ");
        tBlank.setMessageText("x");
        UiTranslation tNullMsg = new UiTranslation();
        tNullMsg.setTranslationKey("a.null");
        tNullMsg.setMessageText(null);
        UiTranslation t1 = new UiTranslation();
        t1.setTranslationKey("nav.menu.home");
        t1.setMessageText("Home");
        UiTranslation t2 = new UiTranslation();
        t2.setTranslationKey("nav.menu.about");
        t2.setMessageText("About");
        when(repo.findByLocaleOrderByTranslationKeyAsc("en"))
                .thenReturn(List.of(tBlank, tNullMsg, t1, t2));
        when(repo.findByLocaleAndNamespaceOrderByTranslationKeyAsc("vi", "nav"))
                .thenReturn(List.of(t1));

        PublicLocaleBundleResponse b1 = svc.getPublicBundle("en-GB", null);
        assertThat(b1.totalKeys()).isEqualTo(2);
        PublicLocaleBundleResponse b1Cached = svc.getPublicBundle("en", "");
        assertThat(b1Cached).isSameAs(b1);

        PublicLocaleBundleResponse bNs = svc.getPublicBundle("vi", " nav ");
        assertThat(bNs.totalKeys()).isEqualTo(1);

        // listNamespaces
        when(repo.findDistinctNamespaces()).thenReturn(List.of("nav", "common"));
        assertThat(svc.listNamespaces()).containsExactly("nav", "common");

        // searchGrouped: empty
        when(repo.findAll(any(), any(Sort.class))).thenReturn(List.of());
        PageResponse<UiTranslationRowResponse> emptyPage = svc.searchGrouped(null, null, -1, 0);
        assertThat(emptyPage.content()).isEmpty();

        // searchGrouped: non-empty with vi/en/ja/other, orphan row, updatedAt ordering & blank
        // fields
        LocalDateTime tOld = LocalDateTime.of(2026, 1, 1, 10, 0);
        LocalDateTime tNew = LocalDateTime.of(2026, 2, 1, 10, 0);

        UiTranslation rVi = new UiTranslation();
        rVi.setId(1L);
        rVi.setTranslationKey("hero.title");
        rVi.setLocale("vi");
        rVi.setNamespace("hero");
        rVi.setDescription("desc");
        rVi.setMessageText("Xin chào");
        rVi.setUpdatedAt(tOld);
        rVi.setUpdatedBy("editor1");

        UiTranslation rEn = new UiTranslation();
        rEn.setId(2L);
        rEn.setTranslationKey("hero.title");
        rEn.setLocale("en");
        rEn.setNamespace("  ");
        rEn.setDescription("  ");
        rEn.setMessageText("Hello");
        rEn.setUpdatedAt(tNew);
        rEn.setUpdatedBy("  ");

        UiTranslation rJa = new UiTranslation();
        rJa.setId(3L);
        rJa.setTranslationKey("hero.title");
        rJa.setLocale("ja");
        rJa.setMessageText("こんにちは");
        rJa.setUpdatedAt(tOld); // older than tNew -> isAfter false

        UiTranslation rOther = new UiTranslation();
        rOther.setId(4L);
        rOther.setTranslationKey("hero.title");
        rOther.setLocale("fr");
        rOther.setMessageText("Bonjour");
        rOther.setUpdatedAt(null);

        UiTranslation rOrphan = new UiTranslation();
        rOrphan.setId(5L);
        rOrphan.setTranslationKey("other.key");
        rOrphan.setLocale("vi");
        rOrphan.setMessageText("Orphan");

        when(repo.findAll(any(), any(Sort.class))).thenReturn(List.of(rVi));
        when(repo.findByTranslationKeyIn(List.of("hero.title")))
                .thenReturn(List.of(rVi, rEn, rJa, rOther, rOrphan));
        PageResponse<UiTranslationRowResponse> page = svc.searchGrouped("hero", "title", 0, 10);
        assertThat(page.content()).hasSize(1);
        UiTranslationRowResponse row = page.content().get(0);
        assertThat(row.vi()).isEqualTo("Xin chào");
        assertThat(row.en()).isEqualTo("Hello");
        assertThat(row.ja()).isEqualTo("こんにちは");
        assertThat(row.updatedBy()).isEqualTo("editor1");

        // upsertGroup: null translations, null auth, blank auth name, valid auth, null/non-null
        // description, null value entry
        Authentication auth = new TestingAuthenticationToken("admin1", "pw");
        Authentication blankAuth = new TestingAuthenticationToken("  ", "pw");

        Map<String, String> transMap = new LinkedHashMap<>();
        transMap.put("vi", "Xin chào");
        transMap.put("en", null); // skipped
        when(repo.findByTranslationKeyAndLocale("hero.title", "vi")).thenReturn(Optional.empty());
        when(repo.save(any(UiTranslation.class))).thenAnswer(inv -> inv.getArgument(0));
        when(repo.findByTranslationKeyIn(List.of("hero.title"))).thenReturn(List.of(rVi));

        svc.upsertGroup(
                new UpsertUiTranslationRequest("hero.title", "hero", " desc ", transMap), auth);
        verify(audit)
                .record(
                        eq(null),
                        eq("admin1"),
                        eq(AuditAction.UPDATE),
                        eq("UI_TRANSLATION"),
                        eq("hero.title"),
                        eq("TRANSLATION_UPSERTED"));

        svcNoAudit.upsertGroup(
                new UpsertUiTranslationRequest("hero.title", null, null, null), null);
        svcNoAudit.upsertGroup(
                new UpsertUiTranslationRequest("hero.title", null, null, Map.of("ja", "J")),
                blankAuth);

        // deleteByIdOrKey: by key (empty -> throws, found -> deletes + audit, noAudit)
        when(repo.findByTranslationKeyIn(List.of("missing.key"))).thenReturn(List.of());
        assertThatThrownBy(() -> svc.deleteByIdOrKey(null, "missing.key", auth))
                .isInstanceOf(SystemException.class);

        when(repo.findByTranslationKeyIn(List.of("hero.title"))).thenReturn(List.of(rVi));
        svc.deleteByIdOrKey(null, " hero.title ", auth);
        verify(repo).deleteAll(List.of(rVi));
        verify(audit)
                .record(
                        eq(null),
                        eq("admin1"),
                        eq(AuditAction.DELETE),
                        eq("UI_TRANSLATION"),
                        eq("hero.title"),
                        eq("TRANSLATION_DELETED"));

        svcNoAudit.deleteByIdOrKey(null, "hero.title", null);

        // deleteByIdOrKey: by id (missing -> throws, found -> deletes + audit, noAudit)
        when(repo.findById(999L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> svc.deleteByIdOrKey(999L, "  ", blankAuth))
                .isInstanceOf(SystemException.class);

        when(repo.findById(1L)).thenReturn(Optional.of(rVi));
        svc.deleteByIdOrKey(1L, null, auth);
        svcNoAudit.deleteByIdOrKey(1L, "", null);

        // deleteByIdOrKey: both null/blank -> no-op
        svc.deleteByIdOrKey(null, null, auth);
        verify(repo, never()).findById(null);
    }
}
