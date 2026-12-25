package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.uav.platform.entity.ProviderDocument;
import com.uav.platform.entity.ProviderPilot;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.entity.Uav;
import com.uav.platform.enums.PilotLicenseClass;
import com.uav.platform.enums.ProviderDocumentStatus;
import com.uav.platform.enums.ProviderDocumentType;
import com.uav.platform.error.SystemException;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

class FlightCredentialRulesTest {
    private static final LocalDate FLIGHT = LocalDate.of(2027, 3, 10);

    @Test
    void classAIsLimitedToDronesUnderTwoKilograms() {
        ProviderPilot pilot = pilot(PilotLicenseClass.A, FLIGHT);
        // Valid up to and including the last day.
        assertDoesNotThrow(
                () -> FlightCredentialOperations.requireLicensed(pilot, uav("1.999"), FLIGHT));
        assertEquals("PILOT_LICENSE_CLASS_INSUFFICIENT", refusal(pilot, uav("2"), FLIGHT));
        assertEquals("PILOT_LICENSE_EXPIRED", refusal(pilot, uav("1"), FLIGHT.plusDays(1)));
        assertEquals("PILOT_LICENSE_REQUIRED", refusal(pilot(null, FLIGHT), uav("1"), FLIGHT));
        assertEquals("PILOT_LICENSE_REQUIRED", refusal(null, uav("1"), FLIGHT));
        ProviderPilot classB = pilot(PilotLicenseClass.B, FLIGHT);
        assertDoesNotThrow(
                () -> FlightCredentialOperations.requireLicensed(classB, uav("25"), FLIGHT));
    }

    @Test
    void registrationNeedsBothTheNumberAndTheWeight() {
        Uav uav = uav("1");
        assertDoesNotThrow(() -> FlightCredentialOperations.requireRegistered(uav));
        uav.setMaxTakeoffWeightKg(null);
        assertThrows(
                SystemException.class, () -> FlightCredentialOperations.requireRegistered(uav));
    }

    @Test
    void aRenewedPaperReplacesTheExpiredOneOnlyOnceApproved() {
        ProviderProfile provider = new ProviderProfile();
        ProviderDocument expired = insurance(ProviderDocumentStatus.APPROVED, FLIGHT.minusDays(1));
        ProviderDocument renewed = insurance(ProviderDocumentStatus.PENDING, FLIGHT.plusYears(1));
        List<ProviderDocument> docs = List.of(expired, renewed);

        SystemException refused =
                assertThrows(
                        SystemException.class,
                        () ->
                                MarketplaceProviderOperations.requireDocumentsCurrent(
                                        provider, docs, FLIGHT));
        assertEquals("PROVIDER_DOCUMENT_EXPIRED", refused.getCode());

        renewed.setStatus(ProviderDocumentStatus.APPROVED);
        assertDoesNotThrow(
                () ->
                        MarketplaceProviderOperations.requireDocumentsCurrent(
                                provider, docs, FLIGHT));
    }

    @Test
    void insuranceNeedsAnExpiryDateButAFeeAgreementDoesNot() {
        assertThrows(
                SystemException.class,
                () ->
                        MarketplaceProviderOperations.requireExpiryRecorded(
                                ProviderDocumentType.INSURANCE_POLICY, null));
        assertDoesNotThrow(
                () ->
                        MarketplaceProviderOperations.requireExpiryRecorded(
                                ProviderDocumentType.PLATFORM_FEE_AGREEMENT, null));
    }

    @Test
    void remindersFireOnFixedDaysThenWeeklyForFourWeeks() {
        for (long day : new long[] {30, 14, 7, 3, 1, 0, -7, -28})
            assertTrue(CredentialReminderServiceImpl.isExpiryReminderDay(day), "day " + day);
        for (long day : new long[] {31, 29, 2, -1, -8, -35})
            assertFalse(CredentialReminderServiceImpl.isExpiryReminderDay(day), "day " + day);
    }

    private static String refusal(ProviderPilot pilot, Uav uav, LocalDate on) {
        return assertThrows(
                        SystemException.class,
                        () -> FlightCredentialOperations.requireLicensed(pilot, uav, on))
                .getCode();
    }

    private static Uav uav(String kg) {
        Uav uav = new Uav("Mavic", "SN-1", "DJI");
        uav.setRegistrationNumber("VN-1");
        uav.setMaxTakeoffWeightKg(new BigDecimal(kg));
        return uav;
    }

    private static ProviderPilot pilot(PilotLicenseClass licenseClass, LocalDate expiresOn) {
        ProviderPilot pilot = new ProviderPilot();
        pilot.setFullName("Phi công A");
        pilot.setLicenseClass(licenseClass);
        pilot.setLicenseExpiresOn(expiresOn);
        return pilot;
    }

    private static ProviderDocument insurance(ProviderDocumentStatus status, LocalDate expiresOn) {
        ProviderDocument doc = new ProviderDocument();
        doc.setDocumentType(ProviderDocumentType.INSURANCE_POLICY);
        doc.setStatus(status);
        doc.setExpiresOn(expiresOn);
        return doc;
    }
}
