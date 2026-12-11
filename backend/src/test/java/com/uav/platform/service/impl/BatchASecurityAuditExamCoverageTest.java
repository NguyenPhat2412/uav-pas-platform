package com.uav.platform.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.common.util.AesGcmCipher;
import com.uav.platform.dao.IAirspaceZoneDao;
import com.uav.platform.dao.IAuditLogDao;
import com.uav.platform.dao.IAuthOtpTokenDao;
import com.uav.platform.dao.IInvalidatedTokenDao;
import com.uav.platform.dao.IRefreshTokenDao;
import com.uav.platform.dao.ISavedFlightSiteDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dao.base.HibernateSpecification;
import com.uav.platform.dto.request.AirspaceCheckRequest;
import com.uav.platform.dto.request.AirspaceZoneUpsertRequest;
import com.uav.platform.dto.request.AuditLogQueryRequest;
import com.uav.platform.dto.request.FlightPlanRequest;
import com.uav.platform.dto.request.SavedFlightSiteUpsertRequest;
import com.uav.platform.dto.response.AirspaceZoneResponse;
import com.uav.platform.dto.response.AuditLogResponse;
import com.uav.platform.dto.response.SavedFlightSiteResponse;
import com.uav.platform.entity.AirspaceZone;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.AuditLog;
import com.uav.platform.entity.AuthOtpToken;
import com.uav.platform.entity.InvalidatedToken;
import com.uav.platform.entity.SavedFlightSite;
import com.uav.platform.enums.AirspaceGeometryType;
import com.uav.platform.enums.AirspaceZoneType;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.MissionType;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.AirspaceMapper;
import com.uav.platform.mapper.AuditLogMapper;
import com.uav.platform.security.JwtTokenProvider;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MissionAccessService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.SessionRevocationService;

import io.jsonwebtoken.MalformedJwtException;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Date;
import java.util.List;
import java.util.Optional;

@ExtendWith(MockitoExtension.class)
class BatchASecurityAuditExamCoverageTest {

    // ======================== AuditLogServiceImpl ========================

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void auditLogService_constructorsRecordFindAllAndFilter() {
        IAuditLogDao repo = mock(IAuditLogDao.class);
        IUserDao users = mock(IUserDao.class);
        AuditLogMapper mapper = mock(AuditLogMapper.class);

        // Cover 1-arg and 2-arg constructors
        AuditLogServiceImpl singleArg = new AuditLogServiceImpl(repo);
        singleArg.record(null, "alice", AuditAction.CREATE, "UAV", "1", "ok");

        AppUser user = new AppUser();
        user.setId(42L);
        user.setUsername("alice");
        when(users.findByUsername("alice")).thenReturn(Optional.of(user));
        AuditLogServiceImpl twoArg = new AuditLogServiceImpl(repo, users);
        twoArg.record(null, "alice", AuditAction.UPDATE, "UAV", "1", "updated");
        twoArg.record(99L, "bob", AuditAction.DELETE, "UAV", "2", "deleted");

        // findAll(Pageable) & findAll(AuditLogQueryRequest, Pageable)
        AuditLogServiceImpl service = new AuditLogServiceImpl(repo, users, mapper);
        Pageable pageable = PageRequest.of(0, 10);
        AuditLog entry = new AuditLog(42L, "alice", AuditAction.CREATE, "MISSION", "5", "d");
        AuditLogResponse dto =
                new AuditLogResponse(
                        1L, 42L, "alice", AuditAction.CREATE, "MISSION", "5", "d", null);
        when(repo.findAll(pageable)).thenReturn(new PageImpl<>(List.of(entry), pageable, 1));
        when(repo.findAll(any(HibernateSpecification.class), eq(pageable)))
                .thenReturn(new PageImpl<>(List.of(entry), pageable, 1));
        when(mapper.toResponse(entry)).thenReturn(dto);

        PageResponse<AuditLogResponse> page1 = service.findAll(pageable);
        assertThat(page1.content()).containsExactly(dto);

        PageResponse<AuditLogResponse> page2 =
                service.findAll(AuditLogQueryRequest.none(), pageable);
        assertThat(page2.content()).containsExactly(dto);

        // Directly exercise filter(...) with all fields set and with blank/null fields
        Root<AuditLog> root = mock(Root.class);
        CriteriaQuery<?> criteria = mock(CriteriaQuery.class);
        CriteriaBuilder cb = mock(CriteriaBuilder.class);
        Path actorPath = mock(Path.class);
        Path actionPath = mock(Path.class);
        Path entityTypePath = mock(Path.class);
        Path entityIdPath = mock(Path.class);
        Path createdAtPath = mock(Path.class);
        Expression<String> lowerExpr = mock(Expression.class);
        Expression<String> upperExpr = mock(Expression.class);
        Predicate p = mock(Predicate.class);

        when(root.get("actorUsername")).thenReturn(actorPath);
        when(root.get("action")).thenReturn(actionPath);
        when(root.get("entityType")).thenReturn(entityTypePath);
        when(root.get("entityId")).thenReturn(entityIdPath);
        when(root.get("createdAt")).thenReturn(createdAtPath);
        when(cb.lower(actorPath)).thenReturn(lowerExpr);
        when(cb.upper(entityTypePath)).thenReturn(upperExpr);
        when(cb.like(eq(lowerExpr), eq("%alice%"))).thenReturn(p);
        when(cb.equal(actionPath, AuditAction.CREATE)).thenReturn(p);
        when(cb.equal(upperExpr, "MISSION")).thenReturn(p);
        when(cb.equal(entityIdPath, "55")).thenReturn(p);
        when(cb.greaterThanOrEqualTo(
                        eq(createdAtPath), eq(LocalDate.of(2026, 1, 1).atStartOfDay())))
                .thenReturn(p);
        when(cb.lessThan(eq(createdAtPath), eq(LocalDate.of(2026, 2, 1).atStartOfDay())))
                .thenReturn(p);
        when(cb.and(any(Predicate[].class))).thenReturn(p);

        AuditLogQueryRequest fullQuery =
                new AuditLogQueryRequest(
                        " Alice ",
                        AuditAction.CREATE,
                        " mission ",
                        " 55 ",
                        LocalDate.of(2026, 1, 1),
                        LocalDate.of(2026, 1, 31));
        assertThat(AuditLogServiceImpl.filter(fullQuery).toPredicate(root, criteria, cb))
                .isSameAs(p);

        AuditLogQueryRequest blankQuery =
                new AuditLogQueryRequest("  ", null, " ", " ", null, null);
        assertThat(AuditLogServiceImpl.filter(blankQuery).toPredicate(root, criteria, cb))
                .isSameAs(p);
        assertThat(
                        AuditLogServiceImpl.filter(AuditLogQueryRequest.none())
                                .toPredicate(root, criteria, cb))
                .isSameAs(p);
    }

    // ======================== AirspaceServiceImpl ========================

    @Test
    void airspaceService_listCheckCreateUpdateDelete_coversAllBranches() {
        IAirspaceZoneDao zoneDao = mock(IAirspaceZoneDao.class);
        AirspaceMapper mapper = mock(AirspaceMapper.class);
        PermissionService permissionService = mock(PermissionService.class);
        AuditLogService auditLogService = mock(AuditLogService.class);
        NotificationBroadcastOperations broadcast = mock(NotificationBroadcastOperations.class);

        AirspaceServiceImpl service =
                new AirspaceServiceImpl(zoneDao, mapper, permissionService, auditLogService);
        ReflectionTestUtils.setField(service, "notificationBroadcast", broadcast);
        Authentication auth =
                UsernamePasswordAuthenticationToken.authenticated("admin", null, List.of());

        AirspaceZone existing = new AirspaceZone();
        existing.setId(1L);
        existing.setCode("ZN-01");
        existing.setName("Zone 1");
        existing.setZoneType(AirspaceZoneType.RESTRICTED);
        existing.setActive(true);
        AirspaceZoneResponse resp =
                new AirspaceZoneResponse(
                        1L,
                        "ZN-01",
                        "Zone 1",
                        AirspaceZoneType.RESTRICTED,
                        AirspaceGeometryType.CIRCLE,
                        BigDecimal.valueOf(21.0285),
                        BigDecimal.valueOf(105.8542),
                        500,
                        List.of(),
                        120,
                        "CAAV",
                        true,
                        "desc",
                        null,
                        null,
                        null,
                        null);
        when(mapper.toResponse(any(AirspaceZone.class))).thenReturn(resp);

        // listZones(activeOnly=true)
        when(zoneDao.findByActiveTrueOrderByZoneTypeAscNameAsc()).thenReturn(List.of(existing));
        assertThat(service.listZones(true, auth)).containsExactly(resp);

        // listZones(activeOnly=false) denied vs allowed
        when(permissionService.has(auth, "USER_MANAGE")).thenReturn(false);
        assertThatThrownBy(() -> service.listZones(false, auth))
                .isInstanceOf(AccessDeniedException.class);

        when(permissionService.has(auth, "USER_MANAGE")).thenReturn(true);
        when(zoneDao.findAllByOrderByZoneTypeAscNameAsc()).thenReturn(List.of(existing));
        assertThat(service.listZones(false, auth)).containsExactly(resp);

        // check
        AirspaceCheckRequest checkReq =
                new AirspaceCheckRequest("POINT", null, null, 21.0285, 105.8542, 60);
        when(zoneDao.findByActiveTrueOrderByZoneTypeAscNameAsc()).thenReturn(List.of());
        assertThat(service.check(checkReq).clearance()).isEqualTo("CLEAR");

        // createZone: conflict, then success with broadcast & audit
        AirspaceZoneUpsertRequest upsert =
                new AirspaceZoneUpsertRequest(
                        " zn-01 ",
                        "Zone 1",
                        AirspaceZoneType.RESTRICTED,
                        AirspaceGeometryType.CIRCLE,
                        21.0285,
                        105.8542,
                        500,
                        null,
                        120,
                        "CAAV",
                        true,
                        "desc");
        when(zoneDao.existsByCodeIgnoreCase("ZN-01")).thenReturn(true);
        assertThatThrownBy(() -> service.createZone(upsert, auth))
                .isInstanceOf(SystemException.class);

        when(zoneDao.existsByCodeIgnoreCase("ZN-01")).thenReturn(false);
        when(zoneDao.save(any(AirspaceZone.class)))
                .thenAnswer(
                        inv -> {
                            AirspaceZone z = inv.getArgument(0);
                            z.setId(1L);
                            return z;
                        });
        assertThat(service.createZone(upsert, auth)).isEqualTo(resp);
        verify(auditLogService)
                .record(
                        null,
                        "admin",
                        AuditAction.CREATE,
                        "AIRSPACE_ZONE",
                        "1",
                        "ZN-01:RESTRICTED");
        verify(broadcast)
                .notifyOperationsStaff(
                        eq("admin"),
                        anyString(),
                        anyString(),
                        eq(NotificationType.SYSTEM),
                        eq("AIRSPACE"),
                        eq(1L));

        // createZone with null auth and null saved id
        when(zoneDao.save(any(AirspaceZone.class))).thenAnswer(inv -> inv.getArgument(0));
        service.createZone(upsert, null);
        verify(auditLogService)
                .record(
                        null,
                        "SYSTEM",
                        AuditAction.CREATE,
                        "AIRSPACE_ZONE",
                        "ZN-01",
                        "ZN-01:RESTRICTED");

        // updateZone: not found, duplicate code, success with auth and null auth
        when(zoneDao.findById(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.updateZone(99L, upsert, auth))
                .isInstanceOf(SystemException.class);

        when(zoneDao.findById(1L)).thenReturn(Optional.of(existing));
        when(zoneDao.existsByCodeIgnoreCaseAndIdNot("ZN-01", 1L)).thenReturn(true);
        assertThatThrownBy(() -> service.updateZone(1L, upsert, auth))
                .isInstanceOf(SystemException.class);

        when(zoneDao.existsByCodeIgnoreCaseAndIdNot("ZN-01", 1L)).thenReturn(false);
        assertThat(service.updateZone(1L, upsert, auth)).isEqualTo(resp);
        verify(auditLogService)
                .record(
                        null,
                        "admin",
                        AuditAction.UPDATE,
                        "AIRSPACE_ZONE",
                        "1",
                        "ZN-01:RESTRICTED");

        service.updateZone(1L, upsert, null);
        verify(auditLogService)
                .record(
                        null,
                        "SYSTEM",
                        AuditAction.UPDATE,
                        "AIRSPACE_ZONE",
                        "1",
                        "ZN-01:RESTRICTED");

        // deleteZone: not found, success with auth and null auth
        when(zoneDao.findById(88L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.deleteZone(88L, auth)).isInstanceOf(SystemException.class);

        service.deleteZone(1L, auth);
        verify(zoneDao).delete(existing);
        verify(auditLogService)
                .record(null, "admin", AuditAction.DELETE, "AIRSPACE_ZONE", "1", "ZN-01");

        // Null audit service & null permissionService branches
        AirspaceServiceImpl minimal = new AirspaceServiceImpl(zoneDao, mapper, null, null);
        assertThatThrownBy(() -> minimal.listZones(false, auth))
                .isInstanceOf(AccessDeniedException.class);
        minimal.deleteZone(1L, null);
    }

    // ======================== SavedFlightSiteServiceImpl ========================

    @Test
    void savedFlightSiteService_listCreateDeleteAndAuthGuards() {
        ISavedFlightSiteDao siteDao = mock(ISavedFlightSiteDao.class);
        IUserDao userDao = mock(IUserDao.class);
        MissionAccessService accessService = mock(MissionAccessService.class);
        AuditLogService auditLogService = mock(AuditLogService.class);

        SavedFlightSiteServiceImpl service =
                new SavedFlightSiteServiceImpl(siteDao, userDao, accessService, auditLogService);

        // Unauthenticated guards
        assertThatThrownBy(() -> service.listMySites(null)).isInstanceOf(SystemException.class);
        Authentication unauth = new UsernamePasswordAuthenticationToken("u", "p");
        assertThatThrownBy(() -> service.listMySites(unauth)).isInstanceOf(SystemException.class);

        Authentication auth =
                UsernamePasswordAuthenticationToken.authenticated("customer", null, List.of());
        AppUser user = new AppUser();
        user.setId(15L);
        user.setUsername("customer");
        when(accessService.user("customer")).thenReturn(user);

        // listMySites
        SavedFlightSite existing = new SavedFlightSite();
        existing.setId(3L);
        existing.setName("Site A");
        existing.setLocationName("Hanoi");
        existing.setLatitude(BigDecimal.valueOf(21.0285));
        existing.setLongitude(BigDecimal.valueOf(105.8542));
        existing.setDefaultMissionType(MissionType.AREA_INSPECTION);
        when(siteDao.findByUserIdOrderByUpdatedAtDescIdDesc(15L)).thenReturn(List.of(existing));
        assertThat(service.listMySites(auth)).hasSize(1);

        // createSite: limit reached
        when(siteDao.countByUserId(15L)).thenReturn(30L);
        SavedFlightSiteUpsertRequest missingCoords =
                new SavedFlightSiteUpsertRequest(
                        "Site B", "Da Nang", null, null, MissionType.AREA_INSPECTION, null, "   ");
        assertThatThrownBy(() -> service.createSite(missingCoords, auth))
                .isInstanceOf(SystemException.class);

        when(siteDao.countByUserId(15L)).thenReturn(2L);

        // createSite: no flightPlan & missing coordinates -> badRequest
        assertThatThrownBy(() -> service.createSite(missingCoords, auth))
                .isInstanceOf(SystemException.class);

        // createSite: no flightPlan & explicit coordinates + blank notes
        when(siteDao.save(any(SavedFlightSite.class)))
                .thenAnswer(
                        inv -> {
                            SavedFlightSite s = inv.getArgument(0);
                            s.setId(4L);
                            return s;
                        });
        SavedFlightSiteUpsertRequest coordsOnly =
                new SavedFlightSiteUpsertRequest(
                        " Site C ",
                        " Hue ",
                        BigDecimal.valueOf(16.4637),
                        BigDecimal.valueOf(107.5909),
                        MissionType.DATA_COLLECTION,
                        null,
                        "   ");
        SavedFlightSiteResponse r1 = service.createSite(coordsOnly, auth);
        assertThat(r1.name()).isEqualTo("Site C");
        assertThat(r1.notes()).isNull();
        assertThat(r1.latitude()).isEqualByComparingTo("16.4637000");
        verify(userDao, org.mockito.Mockito.atLeastOnce()).findByIdForUpdate(15L);
        verify(auditLogService)
                .record(15L, "customer", AuditAction.CREATE, "SAVED_FLIGHT_SITE", "4", "Site C");

        // createSite: with flightPlan AND explicit latitude/longitude + non-blank notes
        FlightPlanRequest plan =
                new FlightPlanRequest(
                        "POINT",
                        null,
                        null,
                        21.0285,
                        105.8542,
                        50,
                        3.0,
                        75,
                        65,
                        List.of("RGB_4K"),
                        "trees",
                        false);
        SavedFlightSiteUpsertRequest withPlanAndCoords =
                new SavedFlightSiteUpsertRequest(
                        "Site D",
                        "Hanoi",
                        BigDecimal.valueOf(21.1),
                        BigDecimal.valueOf(105.9),
                        MissionType.AERIAL_RECORDING,
                        plan,
                        " good site ");
        SavedFlightSiteResponse r2 = service.createSite(withPlanAndCoords, auth);
        assertThat(r2.latitude()).isEqualByComparingTo("21.1000000");
        assertThat(r2.longitude()).isEqualByComparingTo("105.9000000");
        assertThat(r2.notes()).isEqualTo("good site");

        // createSite: with flightPlan and null lat/lng -> derived from resolved flightPlan
        SavedFlightSiteUpsertRequest withPlanOnly =
                new SavedFlightSiteUpsertRequest(
                        "Site E", "Hanoi", null, null, MissionType.AERIAL_RECORDING, plan, null);
        SavedFlightSiteResponse r3 = service.createSite(withPlanOnly, auth);
        assertThat(r3.latitude()).isEqualByComparingTo("21.0285000");

        // deleteSite: not found, then found with audit, then without audit
        when(siteDao.findByIdAndUserId(99L, 15L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.deleteSite(99L, auth)).isInstanceOf(SystemException.class);

        when(siteDao.findByIdAndUserId(3L, 15L)).thenReturn(Optional.of(existing));
        service.deleteSite(3L, auth);
        verify(siteDao).delete(existing);
        verify(auditLogService)
                .record(15L, "customer", AuditAction.DELETE, "SAVED_FLIGHT_SITE", "3", "Site A");

        SavedFlightSiteServiceImpl noAudit =
                new SavedFlightSiteServiceImpl(siteDao, null, accessService, null);
        noAudit.deleteSite(3L, auth);
    }

    // ======================== SecretCipherOperations ========================

    @Test
    void secretCipherOperations_coversValidationRoundTripAndFailures() {
        assertThatThrownBy(() -> new SecretCipherOperations(null))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new SecretCipherOperations("   "))
                .isInstanceOf(IllegalStateException.class);

        SecretCipherOperations ops = new SecretCipherOperations("my-secret-key-material");
        String cipherText = ops.encrypt("api-key-123");
        assertThat(ops.decrypt(cipherText)).isEqualTo("api-key-123");

        assertThatThrownBy(() -> ops.decrypt("not-valid-base64!!!"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Decryption failed");

        // Trigger GeneralSecurityException in encrypt via invalid 7-byte AES key
        ReflectionTestUtils.setField(ops, "cipher", new AesGcmCipher(new byte[7]));
        assertThatThrownBy(() -> ops.encrypt("boom"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Encryption failed");
    }

    // ======================== InvalidatedTokenServiceImpl ========================

    @Test
    void invalidatedTokenService_coversAllMethodsAndGuards() {
        IInvalidatedTokenDao dao = mock(IInvalidatedTokenDao.class);
        JwtTokenProvider jwt = mock(JwtTokenProvider.class);
        InvalidatedTokenServiceImpl service = new InvalidatedTokenServiceImpl(dao, jwt);

        // invalidate(String): null/blank -> no-op
        service.invalidate(null);
        service.invalidate("   ");
        verify(dao, never()).save(any());

        // invalidate(String): unparseable JWT -> logs and skips
        when(jwt.getTokenIdFromToken("bad-jwt")).thenReturn("jti-bad");
        when(jwt.getExpirationFromToken("bad-jwt")).thenThrow(new MalformedJwtException("bad"));
        service.invalidate("bad-jwt");
        verify(dao, never()).save(any());

        // invalidate(String): valid with Date, then duplicate, then null expiration fallback
        when(jwt.getTokenIdFromToken("tok1")).thenReturn("jti-1");
        when(jwt.getExpirationFromToken("tok1"))
                .thenReturn(Date.from(Instant.now().plusSeconds(300)));
        when(dao.existsByTokenId("jti-1")).thenReturn(false, true);
        service.invalidate("tok1");
        service.invalidate("tok1");
        verify(dao).save(any(InvalidatedToken.class));

        when(jwt.getTokenIdFromToken("tok2")).thenReturn("jti-2");
        when(jwt.getExpirationFromToken("tok2")).thenReturn(null);
        when(dao.existsByTokenId("jti-2")).thenReturn(false);
        service.invalidate("tok2");

        // invalidate(tokenId, Instant): null/blank, new, duplicate
        Instant exp = Instant.now().plusSeconds(600);
        service.invalidate(null, exp);
        service.invalidate("  ", exp);
        when(dao.existsByTokenId("jti-3")).thenReturn(false, true);
        service.invalidate("jti-3", exp);
        service.invalidate("jti-3", exp);

        // isInvalidated: null/blank -> false, valid -> delegates
        assertThat(service.isInvalidated(null)).isFalse();
        assertThat(service.isInvalidated("  ")).isFalse();
        when(jwt.getTokenIdFromToken("tok1")).thenReturn("jti-1");
        when(dao.existsByTokenId("jti-1")).thenReturn(true);
        assertThat(service.isInvalidated("tok1")).isTrue();

        // purgeExpiredTokens: 0 and >0
        when(dao.deleteExpiredTokens(any(Instant.class))).thenReturn(0, 5);
        service.purgeExpiredTokens();
        service.purgeExpiredTokens();
    }

    // ======================== SessionTerminationServiceImpl ========================

    @Test
    @SuppressWarnings("unchecked")
    void sessionTerminationService_coversNullUserPendingOtpsAndOptionalRevocation() {
        IRefreshTokenDao refreshTokens = mock(IRefreshTokenDao.class);
        IAuthOtpTokenDao otpTokens = mock(IAuthOtpTokenDao.class);
        ObjectProvider<SessionRevocationService> provider = mock(ObjectProvider.class);
        SessionRevocationService revocation = mock(SessionRevocationService.class);

        SessionTerminationServiceImpl service =
                new SessionTerminationServiceImpl(refreshTokens, otpTokens, provider);

        // Null user / null id
        assertThat(service.terminateAll(null, "admin")).isZero();
        AppUser noId = new AppUser();
        assertThat(service.terminateAll(noId, "admin")).isZero();

        // User with email, pending OTPs, and available SessionRevocationService
        AppUser user = new AppUser();
        user.setId(77L);
        user.setEmail("pilot@example.com");
        AuthOtpToken otp = new AuthOtpToken();
        when(refreshTokens.revokeByUserId(77L)).thenReturn(3);
        when(provider.getIfAvailable()).thenReturn(revocation);
        when(otpTokens.findByEmailIgnoreCaseAndPurposeAndConsumedAtIsNull(
                        "pilot@example.com", AuthOtpServiceImpl.PURPOSE_LOGIN_2FA))
                .thenReturn(List.of(otp));

        int revoked = service.terminateAll(user, "admin");
        assertThat(revoked).isEqualTo(3);
        assertThat(otp.getConsumedAt()).isNotNull();
        verify(revocation).revokeAccessTokens(List.of(77L), "admin");
        verify(otpTokens).saveAll(List.of(otp));

        // User with empty pending OTPs and null SessionRevocationService
        when(provider.getIfAvailable()).thenReturn(null);
        when(otpTokens.findByEmailIgnoreCaseAndPurposeAndConsumedAtIsNull(
                        "pilot@example.com", AuthOtpServiceImpl.PURPOSE_LOGIN_2FA))
                .thenReturn(List.of());
        assertThat(service.terminateAll(user, "admin")).isEqualTo(3);

        // User with null email
        user.setEmail(null);
        assertThat(service.terminateAll(user, "admin")).isEqualTo(3);
    }
}
