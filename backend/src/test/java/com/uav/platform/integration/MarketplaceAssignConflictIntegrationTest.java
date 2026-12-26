package com.uav.platform.integration;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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

        String all = notificationsOf(fleetOwner);
        org.junit.jupiter.api.Assertions.assertTrue(
                all.contains("Giấy phép phi công Kỹ sư CF 1 còn 7 ngày")
                        && all.contains("Bảo hiểm trách nhiệm")
                        && all.contains("còn 30 ngày")
                        && all.contains("Còn 8 ngày tới giờ bay"),
                all);
    }

    /** Slips a fleet owner makes on an order: nothing picked, wrong moment, wrong person, twice. */
    @Test
    void ownerMistakesOnAnOrderAreRefusedWithAReasonAndChangeNothing() throws Exception {
        String orders = "/api/v1/marketplace/provider/orders/";
        Mission draft = createProviderOrder(9, 11, MissionStatus.DRAFT);
        refused(
                fleetPost(
                        orders + draft.getId() + "/assign",
                        Map.of("uavId", uav1.id(), "pilotId", pilot1.id())),
                409,
                "ORDER_NOT_SUBMITTED");
        mvc.perform(get(orders + draft.getId()).with(authentication(authToken(fleetOwner))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ORDER_ACCESS_DENIED"));

        Mission order = createProviderOrder(9, 11, MissionStatus.CONFIRMED);
        String base = orders + order.getId();
        fleetPost(base + "/assign", Map.of("pilotId", pilot1.id()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.uavId").exists());

        jdbc.update("UPDATE provider_pilots SET pilot_status='OFF_DUTY' WHERE id=?", pilot1.id());
        refused(assign(order), 409, "PILOT_NOT_AVAILABLE");
        jdbc.update("UPDATE provider_pilots SET pilot_status='AVAILABLE' WHERE id=?", pilot1.id());

        refused(
                fleetPost(base + "/complete", Map.of("completionNote", "Xong")),
                409,
                "ORDER_CANNOT_COMPLETE");
        fleetPost(base + "/complete", Map.of("completionNote", "  "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.completionNote").exists());

        assign(order).andExpect(status().isOk());
        jdbc.update("UPDATE uavs SET status='MAINTENANCE' WHERE id=?", uav1.id());
        refused(fleetPost(base + "/start", Map.of()), 409, "UAV_NOT_AVAILABLE");
        jdbc.update("UPDATE uavs SET status='AVAILABLE' WHERE id=?", uav1.id());

        fleetPost(base + "/start", Map.of()).andExpect(status().isOk());
        refused(fleetPost(base + "/start", Map.of()), 409, "ORDER_NOT_CONFIRM_READY");
        refused(assign(order), 409, "ORDER_CANNOT_ASSIGN");
        fleetPost(base + "/complete", Map.of("completionNote", "Đã bàn giao"))
                .andExpect(status().isOk());
        refused(
                fleetPost(base + "/complete", Map.of("completionNote", "Bấm lần hai")),
                409,
                "ORDER_CANNOT_COMPLETE");
        org.junit.jupiter.api.Assertions.assertEquals(
                "Đã bàn giao",
                jdbc.queryForObject(
                        "SELECT completion_note FROM missions WHERE id=?",
                        String.class,
                        order.getId()));
    }

    /** The way out of the refusals above: the owner fills in the missing data and can fly. */
    @Test
    void ownerFixesTheDroneAndPilotDataAndTheOrderCanBeAssigned() throws Exception {
        Mission order = createProviderOrder(9, 11, MissionStatus.CONFIRMED);
        jdbc.update(
                "UPDATE uavs SET registration_number=NULL, max_takeoff_weight_kg=NULL WHERE id=?",
                uav1.id());
        jdbc.update(
                "UPDATE provider_pilots SET license_class=NULL, license_expires_on=NULL WHERE id=?",
                pilot1.id());
        String uavUrl = "/api/v1/marketplace/provider/fleet/uavs/" + uav1.id();
        String pilotUrl = "/api/v1/marketplace/provider/pilots/" + pilot1.id();

        assignExpecting(order, "UAV_REGISTRATION_REQUIRED");
        fleetPatch(uavUrl, Map.of("maxTakeoffWeightKg", 0)).andExpect(status().isBadRequest());
        fleetPatch(uavUrl, Map.of("serialNumber", uav2.serialNumber()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.fields.serialNumber").exists());
        fleetPatch(uavUrl, Map.of("registrationNumber", " VN-9 ", "maxTakeoffWeightKg", 9.2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.registrationNumber").value("VN-9"));

        assignExpecting(order, "PILOT_LICENSE_REQUIRED");
        fleetPatch(pilotUrl, Map.of("licenseNumber", " ")).andExpect(status().isBadRequest());
        fleetPatch(
                        pilotUrl,
                        Map.of(
                                "licenseClass",
                                "B",
                                "licenseExpiresOn",
                                LocalDate.now().plusYears(1)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.licenseClass").value("B"));
        assign(order).andExpect(status().isOk());

        mvc.perform(delete(uavUrl).with(authentication(authToken(fleetOwner))).with(csrf()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("UAV_IN_ACTIVE_ORDER"));
    }

    @Test
    void addingAPilotRefusesTakenPhonesStaffAccountsAndOtherFleetsPeople() throws Exception {
        jdbc.update("UPDATE users SET phone_number='0977000111' WHERE id=?", customer.getId());
        refused(newPilot(null, "0977000111"), 409, "PHONE_ALREADY_EXISTS");
        AppUser staff = createUser("cf_ops", UserRole.ROLE_OPERATOR);
        refused(newPilot(staff.getId(), null), 403, "PILOT_USER_FORBIDDEN");
        refused(newPilot(otherFleetOwner.getId(), null), 409, "PILOT_ALREADY_IN_OTHER_FLEET");

        var expired =
                new java.util.HashMap<String, Object>(
                        Map.of(
                                "fullName", "Kỹ sư hết hạn",
                                "licenseNumber", "LIC-OLD",
                                "licenseClass", "A",
                                "licenseExpiresOn", LocalDate.now().minusDays(1)));
        fleetPost("/api/v1/marketplace/provider/pilots", expired)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.licenseExpiresOn").exists());
    }

    /** Filing the flight permit: wrong dates, wrong people, a rejection and a permit too short. */
    @Test
    void permitMistakesKeepTheFlightOnTheGroundUntilAValidPermitIsVerified() throws Exception {
        Mission order = createProviderOrder(9, 11, MissionStatus.CONFIRMED);
        assign(order).andExpect(status().isOk());
        LocalDateTime start = LocalDateTime.now().minusMinutes(5);
        jdbc.update(
                "UPDATE missions SET permit_status='PENDING', start_time=?, expected_end_time=? WHERE id=?",
                start,
                start.plusHours(2),
                order.getId());
        String permit = "/api/v1/missions/" + order.getId() + "/permit";
        String takeOff = "/api/v1/marketplace/provider/orders/" + order.getId() + "/start";
        var owner = withAuthorities(fleetOwner, "MISSION_VIEW");
        var staff = withAuthorities(admin, "MISSION_VIEW", "MISSION_VIEW_ALL", "MISSION_CONFIRM");

        refused(verifyPermit(permit, staff, true, null), 409, "MISSION_PERMIT_NOT_SUBMITTED");
        refused(
                filePermit(permit, owner, start.plusDays(1), start),
                400,
                "PERMIT_VALIDITY_RANGE_INVALID");
        filePermit(
                        permit,
                        withAuthorities(otherFleetOwner, "MISSION_VIEW"),
                        start,
                        start.plusDays(1))
                .andExpect(status().is4xxClientError());
        refused(fleetPost(takeOff, Map.of()), 409, "MISSION_PERMIT_REQUIRED");

        // Ends an hour before the flight does.
        filePermit(permit, owner, start.minusDays(1), start.plusHours(1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.permit.status").value("SUBMITTED"));
        verifyPermit(permit, owner, true, null).andExpect(status().isForbidden());
        refused(fleetPost(takeOff, Map.of()), 409, "MISSION_PERMIT_REQUIRED");
        verifyPermit(permit, staff, true, null).andExpect(status().isOk());
        refused(fleetPost(takeOff, Map.of()), 409, "MISSION_PERMIT_EXPIRED");

        verifyPermit(permit, staff, false, "Thời hạn chưa đủ").andExpect(status().isOk());
        refused(fleetPost(takeOff, Map.of()), 409, "MISSION_PERMIT_REQUIRED");

        filePermit(permit, owner, start.minusDays(1), start.plusDays(1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.permit.status").value("SUBMITTED"));
        verifyPermit(permit, staff, true, null).andExpect(status().isOk());
        fleetPost(takeOff, Map.of()).andExpect(status().isOk());
        refused(filePermit(permit, owner, start, start.plusDays(2)), 409, "MISSION_INVALID_STATUS");
    }

    /** The Start button on the mission page uses the general endpoint, also for partner orders. */
    @Test
    void assignedPilotStartsPartnerOrdersFromTheMissionPageWhileTheDroneHasALaterOrder()
            throws Exception {
        Mission first = createProviderOrder(9, 11, MissionStatus.CONFIRMED);
        Mission later = createProviderOrder(13, 15, MissionStatus.CONFIRMED);
        assign(first).andExpect(status().isOk());
        assign(later).andExpect(status().isOk());
        // Like demo_pilot: a fleet pilot whose account may start missions (role OPERATOR).
        jdbc.update(
                "UPDATE users SET role='ROLE_OPERATOR' WHERE id IN (?, ?)",
                pilot1.userId(),
                otherFleetOwner.getId());
        var pilot = authToken(users.findById(pilot1.userId()).orElseThrow());
        String missionUrl = "/api/v1/missions/";

        send(post(missionUrl + first.getId() + "/start"), authToken(otherFleetOwner), Map.of())
                .andExpect(status().isForbidden());
        jdbc.update("UPDATE uavs SET status='MAINTENANCE' WHERE id=?", uav1.id());
        refused(
                send(post(missionUrl + first.getId() + "/start"), pilot, Map.of()),
                409,
                "UAV_NOT_AVAILABLE");
        jdbc.update("UPDATE uavs SET status='AVAILABLE' WHERE id=?", uav1.id());

        send(post(missionUrl + first.getId() + "/start"), pilot, Map.of())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));
        refused(
                send(post(missionUrl + later.getId() + "/start"), pilot, Map.of()),
                409,
                "UAV_IN_USE");

        // Ending the flight frees the drone and the pilot although the later order is still open.
        send(
                        post(missionUrl + first.getId() + "/fail"),
                        pilot,
                        Map.of("failureReason", "Gió giật", "notes", "Bay lại sau"))
                .andExpect(status().isOk());
        org.junit.jupiter.api.Assertions.assertEquals(
                "AVAILABLE/AVAILABLE",
                jdbc.queryForObject(
                        "SELECT CONCAT(u.status, '/', p.pilot_status) FROM uavs u, provider_pilots p WHERE u.id=? AND p.id=?",
                        String.class,
                        uav1.id(),
                        pilot1.id()));
        send(post(missionUrl + later.getId() + "/start"), pilot, Map.of())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));
    }

    @Test
    void remindersSayWhatHasExpiredWhatExpiresTodayAndShortenLongLists() {
        jdbc.update(
                "UPDATE provider_pilots SET license_expires_on=? WHERE id=?",
                LocalDate.now(),
                pilot1.id());
        jdbc.update(
                "UPDATE provider_documents SET expires_on=? WHERE provider_id=?",
                LocalDate.now().minusDays(7),
                fleetProfile.getId());
        for (int i = 0; i < 4; i++) {
            fleetService.createPilot(
                    new ProviderPilotUpsertRequest(
                            createUser("cf_more", UserRole.ROLE_PILOT).getId(),
                            null,
                            "Kỹ sư thêm " + i,
                            null,
                            null,
                            "LIC-MORE-" + i,
                            com.uav.platform.enums.PilotLicenseClass.A,
                            LocalDate.now().plusDays(7),
                            null,
                            ProviderPilotStatus.AVAILABLE,
                            null),
                    fleetOwner.getUsername());
        }
        Mission late = createProviderOrder(9, 11, MissionStatus.CONFIRMED);
        jdbc.update(
                "UPDATE missions SET permit_status='PENDING', start_time=? WHERE id=?",
                LocalDate.now().plusDays(3).atTime(9, 0),
                late.getId());

        reminders.sendDailyReminders();

        String all = notificationsOf(fleetOwner);
        for (String expected :
                List.of("hết hạn hôm nay", "đã hết hạn ngày", "mục khác", "Đã quá hạn nộp hồ sơ")) {
            org.junit.jupiter.api.Assertions.assertTrue(
                    all.contains(expected), expected + ": " + all);
        }
    }

    private String notificationsOf(AppUser user) {
        return String.join(
                "|",
                jdbc.queryForList(
                        "SELECT content FROM notifications WHERE user_id=?",
                        String.class,
                        user.getId()));
    }

    private static void refused(
            org.springframework.test.web.servlet.ResultActions result, int status, String code)
            throws Exception {
        result.andExpect(status().is(status)).andExpect(jsonPath("$.code").value(code));
    }

    private org.springframework.test.web.servlet.ResultActions fleetPost(String url, Object body)
            throws Exception {
        return send(post(url), authToken(fleetOwner), body);
    }

    private org.springframework.test.web.servlet.ResultActions fleetPatch(String url, Object body)
            throws Exception {
        return send(patch(url), authToken(fleetOwner), body);
    }

    private org.springframework.test.web.servlet.ResultActions send(
            org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request,
            UsernamePasswordAuthenticationToken who,
            Object body)
            throws Exception {
        return mvc.perform(
                request.with(authentication(who))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(body)));
    }

    private org.springframework.test.web.servlet.ResultActions newPilot(Long userId, String phone)
            throws Exception {
        Map<String, Object> body = new java.util.HashMap<>();
        body.put("userId", userId);
        body.put("phone", phone);
        body.put("fullName", "Kỹ sư mới");
        body.put("licenseNumber", "LIC-NEW");
        body.put("licenseClass", "B");
        body.put("licenseExpiresOn", LocalDate.now().plusYears(1));
        return fleetPost("/api/v1/marketplace/provider/pilots", body);
    }

    private org.springframework.test.web.servlet.ResultActions filePermit(
            String url,
            UsernamePasswordAuthenticationToken who,
            LocalDateTime from,
            LocalDateTime until)
            throws Exception {
        return send(
                put(url),
                who,
                Map.of(
                        "permitNumber",
                        "GP-01",
                        "permitAuthority",
                        "Cục Tác chiến",
                        "validFrom",
                        from.toString(),
                        "validUntil",
                        until.toString()));
    }

    private org.springframework.test.web.servlet.ResultActions verifyPermit(
            String url, UsernamePasswordAuthenticationToken who, boolean approved, String note)
            throws Exception {
        Map<String, Object> body = new java.util.HashMap<>();
        body.put("approved", approved);
        body.put("note", note);
        return send(post(url + "/verify"), who, body);
    }

    private static UsernamePasswordAuthenticationToken withAuthorities(
            AppUser user, String... codes) {
        var all = new java.util.ArrayList<SimpleGrantedAuthority>();
        all.add(new SimpleGrantedAuthority(user.getRole().name()));
        for (String code : codes) all.add(new SimpleGrantedAuthority(code));
        return UsernamePasswordAuthenticationToken.authenticated(user.getUsername(), null, all);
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
