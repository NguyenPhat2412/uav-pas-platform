package com.uav.platform.integration;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IProviderProfileDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.ProviderModerationRequest;
import com.uav.platform.dto.request.ProviderOnboardingRequest;
import com.uav.platform.dto.request.ProviderPilotUpsertRequest;
import com.uav.platform.dto.request.ProviderUavCreateRequest;
import com.uav.platform.dto.response.ProviderPilotResponse;
import com.uav.platform.dto.response.ProviderProfileResponse;
import com.uav.platform.dto.response.ProviderUavResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.enums.MissionPriority;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.MissionType;
import com.uav.platform.enums.ProviderOrderStatus;
import com.uav.platform.enums.ProviderPilotStatus;
import com.uav.platform.enums.ProviderType;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.enums.UserRole;
import com.uav.platform.enums.UserStatus;
import com.uav.platform.service.MarketplaceAdminService;
import com.uav.platform.service.MarketplaceProviderFleetService;
import com.uav.platform.service.MarketplaceProviderService;
import com.uav.platform.support.ProviderKycTestSupport;
import com.uav.platform.support.TestTx;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * HTTP-level integration tests verifying 409 UAV_TIME_CONFLICT, 409 OPERATOR_TIME_CONFLICT, 409
 * UAV_IN_USE, adjacent time slots, terminal status exclusions, and 403 authorization checks.
 */
@SpringBootTest(
        properties =
                "spring.datasource.url=jdbc:h2:mem:uav_assign_conflict;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE")
class MarketplaceAssignConflictIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired IUserDao users;
    @Autowired IProviderProfileDao providers;
    @Autowired IMissionDao missions;
    @Autowired MarketplaceProviderService providerService;
    @Autowired MarketplaceProviderFleetService fleetService;
    @Autowired MarketplaceAdminService adminService;
    @Autowired com.uav.platform.service.impl.CredentialReminderServiceImpl reminders;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;

    final ObjectMapper json = new ObjectMapper().findAndRegisterModules();
    MockMvc mvc;

    private AppUser admin;
    private AppUser customer;
    private AppUser fleetOwner;
    private AppUser otherFleetOwner;
    private ProviderProfile fleetProfile;
    private ProviderUavResponse uav1;
    private ProviderUavResponse uav2;
    private ProviderPilotResponse pilot1;
    private ProviderPilotResponse pilot2;

    @BeforeEach
    void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();

        admin = createUser("cf_admin", UserRole.ROLE_ADMIN);
        customer = createUser("cf_cust", UserRole.ROLE_PILOT);
        fleetOwner = createUser("cf_fleet", UserRole.ROLE_PILOT);
        otherFleetOwner = createUser("cf_other", UserRole.ROLE_PILOT);

        ProviderProfileResponse p1 = onboardAndVerify(fleetOwner, "Đội bay Conflict A");
        onboardAndVerify(otherFleetOwner, "Đội bay Conflict B");
        fleetProfile = providers.findById(p1.id()).orElseThrow();

        uav1 =
                providerService.registerProviderUav(
                        new ProviderUavCreateRequest(
                                "Matrice 350",
                                "CF-UAV-01-" + suffix(),
                                "DJI",
                                "VN-REG-TEST",
                                new java.math.BigDecimal("1.5")),
                        fleetOwner.getUsername());
        uav2 =
                providerService.registerProviderUav(
                        new ProviderUavCreateRequest(
                                "Mavic 3E",
                                "CF-UAV-02-" + suffix(),
                                "DJI",
                                "VN-REG-TEST",
                                new java.math.BigDecimal("1.5")),
                        fleetOwner.getUsername());

        AppUser pilotUser1 = createUser("cf_pilot1", UserRole.ROLE_PILOT);
        AppUser pilotUser2 = createUser("cf_pilot2", UserRole.ROLE_PILOT);
        pilot1 =
                fleetService.createPilot(
                        new ProviderPilotUpsertRequest(
                                pilotUser1.getId(),
                                null,
                                "Kỹ sư CF 1",
                                pilotUser1.getEmail(),
                                "0901112221",
                                "LIC-CF-01",
                                com.uav.platform.enums.PilotLicenseClass.B,
                                java.time.LocalDate.now().plusYears(5),
                                "Khảo sát",
                                ProviderPilotStatus.AVAILABLE,
                                uav1.id()),
                        fleetOwner.getUsername());
        pilot2 =
                fleetService.createPilot(
                        new ProviderPilotUpsertRequest(
                                pilotUser2.getId(),
                                null,
                                "Kỹ sư CF 2",
                                pilotUser2.getEmail(),
                                "0901112222",
                                "LIC-CF-02",
                                com.uav.platform.enums.PilotLicenseClass.B,
                                java.time.LocalDate.now().plusYears(5),
                                "Nhiệt",
                                ProviderPilotStatus.AVAILABLE,
                                uav2.id()),
                        fleetOwner.getUsername());
    }

    @Test
    void assignAndStartEnforceUavOperatorTimeConflictsAdjacentSlotsTerminalExclusionsAnd403()
            throws Exception {
        var fleetAuth = authToken(fleetOwner);
        var otherFleetAuth = authToken(otherFleetOwner);
        var customerAuth = authToken(customer);

        Mission orderA = createProviderOrder(9, 11, MissionStatus.CONFIRMED);
        Mission orderB = createProviderOrder(10, 12, MissionStatus.CONFIRMED);

        // 1. Customer & other fleet owner get 403 on assign
        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/" + orderA.getId() + "/assign")
                                .with(authentication(customerAuth))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(json.writeValueAsString(Map.of("uavId", uav1.id()))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("PROVIDER_PROFILE_REQUIRED"));

        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/" + orderA.getId() + "/assign")
                                .with(authentication(otherFleetAuth))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(json.writeValueAsString(Map.of("uavId", uav1.id()))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ORDER_ACCESS_DENIED"));

        // 2. Assign order A (9:00-11:00) with uav1 + pilot1 -> 200
        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/" + orderA.getId() + "/assign")
                                .with(authentication(fleetAuth))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        json.writeValueAsString(
                                                Map.of(
                                                        "uavId",
                                                        uav1.id(),
                                                        "pilotId",
                                                        pilot1.id()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("READY"));

        // 3. Overlapping order B (10:00-12:00) with same uav1 + different pilot2 -> 409
        // UAV_TIME_CONFLICT
        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/" + orderB.getId() + "/assign")
                                .with(authentication(fleetAuth))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        json.writeValueAsString(
                                                Map.of(
                                                        "uavId",
                                                        uav1.id(),
                                                        "pilotId",
                                                        pilot2.id()))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("UAV_TIME_CONFLICT"));

        // 4. Overlapping order B (10:00-12:00) with different uav2 + same pilot1 -> 409
        // OPERATOR_TIME_CONFLICT
        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/" + orderB.getId() + "/assign")
                                .with(authentication(fleetAuth))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        json.writeValueAsString(
                                                Map.of(
                                                        "uavId",
                                                        uav2.id(),
                                                        "pilotId",
                                                        pilot1.id()))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("OPERATOR_TIME_CONFLICT"));

        // 5. Adjacent order C (11:00-13:00, touching edge at 11:00) with same uav1 + same pilot1 ->
        // 200
        Mission orderC = createProviderOrder(11, 13, MissionStatus.CONFIRMED);
        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/" + orderC.getId() + "/assign")
                                .with(authentication(fleetAuth))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        json.writeValueAsString(
                                                Map.of(
                                                        "uavId",
                                                        uav1.id(),
                                                        "pilotId",
                                                        pilot1.id()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("READY"));

        // 6. Start order A -> 200 IN_PROGRESS, then starting order C while A is IN_PROGRESS -> 409
        // UAV_IN_USE
        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/" + orderA.getId() + "/start")
                                .with(authentication(fleetAuth))
                                .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/" + orderC.getId() + "/start")
                                .with(authentication(fleetAuth))
                                .with(csrf()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("UAV_IN_USE"));

        // 7. Once order A is COMPLETED, order B (10:00-12:00) with uav1 is still blocked by C
        // (11-13);
        // cancelling C unblocks B (10:00-12:00) -> 200
        Mission loadedA = missions.findById(orderA.getId()).orElseThrow();
        loadedA.setStatus(MissionStatus.COMPLETED);
        TestTx.call(() -> missions.save(loadedA));
        Mission loadedC = missions.findById(orderC.getId()).orElseThrow();
        loadedC.setStatus(MissionStatus.CANCELLED);
        TestTx.call(() -> missions.save(loadedC));

        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/" + orderB.getId() + "/assign")
                                .with(authentication(fleetAuth))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        json.writeValueAsString(
                                                Map.of(
                                                        "uavId",
                                                        uav1.id(),
                                                        "pilotId",
                                                        pilot1.id()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("READY"));

        // 8. Order D (10:00-12:00, no UAV assigned) auto-picks free uav2 instead of uav1 booked by
        // B
        Mission orderD = createProviderOrder(10, 12, MissionStatus.CONFIRMED);
        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/" + orderD.getId() + "/start")
                                .with(authentication(fleetAuth))
                                .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.assignedUavId").value(uav2.id()));

        // 9. Order E (10:00-12:00, no UAV assigned) when uav1 is booked by B and uav2 is IN_USE ->
        // 409 NO_UAV_AVAILABLE
        Mission orderE = createProviderOrder(10, 12, MissionStatus.CONFIRMED);
        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/" + orderE.getId() + "/start")
                                .with(authentication(fleetAuth))
                                .with(csrf()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("NO_UAV_AVAILABLE"));

        // 10. Two overlapping responds without specified pilot -> second gets 409
        // OPERATOR_TIME_CONFLICT
        Mission resp1 = createProviderOrder(14, 16, MissionStatus.PENDING_CONFIRMATION);
        Mission resp2 = createProviderOrder(15, 17, MissionStatus.PENDING_CONFIRMATION);
        Mission respAdjacent = createProviderOrder(16, 18, MissionStatus.PENDING_CONFIRMATION);

        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/" + resp1.getId() + "/respond")
                                .with(authentication(fleetAuth))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"accept\":true,\"reason\":\"Nhận 14-16\"}"))
                .andExpect(status().isOk());

        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/" + resp2.getId() + "/respond")
                                .with(authentication(fleetAuth))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"accept\":true,\"reason\":\"Nhận 15-17\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("OPERATOR_TIME_CONFLICT"));

        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/"
                                        + respAdjacent.getId()
                                        + "/respond")
                                .with(authentication(fleetAuth))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"accept\":true,\"reason\":\"Nhận 16-18 chạm mép\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void assignRefusesMissingRegistrationWrongLicenceClassAndExpiredPapers() throws Exception {
        Mission order = createProviderOrder(9, 11, MissionStatus.CONFIRMED);

        jdbc.update("UPDATE uavs SET registration_number=NULL WHERE id=?", uav1.id());
        assignExpecting(order, "UAV_REGISTRATION_REQUIRED");

        jdbc.update(
                "UPDATE uavs SET registration_number='VN-1', max_takeoff_weight_kg=9.2 WHERE id=?",
                uav1.id());
        jdbc.update("UPDATE provider_pilots SET license_class='A' WHERE id=?", pilot1.id());
        assignExpecting(order, "PILOT_LICENSE_CLASS_INSUFFICIENT");

        // The order flies in four days, so a licence ending in three does not cover it.
        jdbc.update(
                "UPDATE provider_pilots SET license_class='B', license_expires_on=? WHERE id=?",
                LocalDate.now().plusDays(3),
                pilot1.id());
        assignExpecting(order, "PILOT_LICENSE_EXPIRED");
        jdbc.update(
                "UPDATE provider_pilots SET license_expires_on=? WHERE id=?",
                LocalDate.now().plusDays(4),
                pilot1.id());

        expireInsurance(LocalDate.now().plusDays(3));
        assignExpecting(order, "PROVIDER_DOCUMENT_EXPIRED");

        // Papers approved before expiry dates were recorded still count.
        expireInsurance(null);
        assign(order).andExpect(status().isOk());

        jdbc.update(
                "UPDATE missions SET permit_status='PENDING', start_time=?, expected_end_time=? WHERE id=?",
                LocalDateTime.now().minusMinutes(5),
                LocalDateTime.now().plusHours(1),
                order.getId());
        mvc.perform(
                        post("/api/v1/marketplace/provider/orders/" + order.getId() + "/start")
                                .with(authentication(authToken(fleetOwner)))
                                .with(csrf()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("MISSION_PERMIT_REQUIRED"));
    }

    @Test
    void dailyRemindersReachTheFleetOwnerAboutExpiriesAndMissingPermits() {
        Mission order = createProviderOrder(9, 11, MissionStatus.CONFIRMED);
        jdbc.update(
                "UPDATE missions SET permit_status='PENDING', start_time=? WHERE id=?",
                LocalDate.now().plusDays(8).atTime(9, 0),
                order.getId());
        jdbc.update(
                "UPDATE provider_pilots SET license_expires_on=? WHERE id=?",
                LocalDate.now().plusDays(7),
                pilot1.id());
        expireInsurance(LocalDate.now().plusDays(30));

        reminders.sendDailyReminders();

        String all =
                String.join(
                        "|",
                        jdbc.queryForList(
                                "SELECT content FROM notifications WHERE user_id=?",
                                String.class,
                                fleetOwner.getId()));
        org.junit.jupiter.api.Assertions.assertTrue(
                all.contains("Giấy phép phi công Kỹ sư CF 1 còn 7 ngày")
                        && all.contains("Bảo hiểm trách nhiệm")
                        && all.contains("còn 30 ngày")
                        && all.contains("Còn 8 ngày tới giờ bay"),
                all);
    }

    private void expireInsurance(LocalDate on) {
        jdbc.update(
                "UPDATE provider_documents SET expires_on=? WHERE provider_id=? AND document_type='INSURANCE_POLICY'",
                on,
                fleetProfile.getId());
    }

    private org.springframework.test.web.servlet.ResultActions assign(Mission order)
            throws Exception {
        return mvc.perform(
                post("/api/v1/marketplace/provider/orders/" + order.getId() + "/assign")
                        .with(authentication(authToken(fleetOwner)))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(
                                json.writeValueAsString(
                                        Map.of("uavId", uav1.id(), "pilotId", pilot1.id()))));
    }

    private void assignExpecting(Mission order, String code) throws Exception {
        assign(order).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value(code));
    }

    private String suffix() {
        return UUID.randomUUID().toString().substring(0, 6);
    }

    private AppUser createUser(String prefix, UserRole role) {
        String id = suffix();
        AppUser u =
                new AppUser(
                        prefix + "_" + id,
                        prefix + "_" + id + "@example.test",
                        "hash",
                        prefix + " " + id,
                        UserStatus.ACTIVE);
        u.setRole(role);
        return TestTx.call(() -> users.save(u));
    }

    private UsernamePasswordAuthenticationToken authToken(AppUser user) {
        return new UsernamePasswordAuthenticationToken(
                user.getUsername(),
                "N/A",
                List.of(new SimpleGrantedAuthority(user.getRole().name())));
    }

    private ProviderProfileResponse onboardAndVerify(AppUser owner, String name) {
        ProviderProfileResponse created =
                ProviderKycTestSupport.submitWithApprovedDocuments(
                        providerService,
                        adminService,
                        admin.getUsername(),
                        new ProviderOnboardingRequest(
                                name,
                                ProviderType.COMPANY,
                                "0109997777",
                                "GP-CF-01",
                                "Đội bay kiểm thử",
                                "TP. Hồ Chí Minh",
                                120,
                                "0909000222",
                                "Vietcombank",
                                "0071000022222",
                                "TEST FLEET",
                                true),
                        owner.getUsername());
        return adminService.moderateProvider(
                created.id(),
                new ProviderModerationRequest(
                        ProviderVerificationStatus.VERIFIED, "Duyệt tự động", null),
                admin.getUsername());
    }

    private Mission createProviderOrder(int startHour, int endHour, MissionStatus status) {
        LocalDate day = LocalDate.now().plusDays(4);
        LocalDateTime start = day.atTime(startHour, 0);
        LocalDateTime end = day.atTime(endHour, 0);
        Mission m = new Mission();
        m.setCode("MSN-CF-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        m.setTitle("Đơn kiểm thử " + startHour + "h-" + endHour + "h");
        m.setMissionType(MissionType.AREA_INSPECTION);
        m.setPriority(MissionPriority.NORMAL);
        m.setStatus(status);
        m.setCustomer(customer);
        m.setProvider(fleetProfile);
        m.setPermitStatus(com.uav.platform.enums.FlightPermitStatus.VERIFIED);
        // A CONFIRMED marketplace order is one the provider already accepted (start requires it).
        boolean accepted = status == MissionStatus.CONFIRMED;
        m.setOperatorAccepted(accepted);
        m.setProviderResponseStatus(
                accepted ? ProviderOrderStatus.ACCEPTED : ProviderOrderStatus.PENDING_PROVIDER);
        m.setRequestedDate(day);
        m.setStartTime(start);
        m.setExpectedEndTime(end);
        m.setLocationName("TP. Hồ Chí Minh");
        m.setLatitude(new java.math.BigDecimal("10.7769"));
        m.setLongitude(new java.math.BigDecimal("106.7009"));
        return TestTx.call(() -> missions.save(m));
    }
}
