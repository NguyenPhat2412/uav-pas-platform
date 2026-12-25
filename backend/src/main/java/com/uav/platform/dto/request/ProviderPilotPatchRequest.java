package com.uav.platform.dto.request;

import com.uav.platform.enums.PilotLicenseClass;
import com.uav.platform.enums.ProviderPilotStatus;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record ProviderPilotPatchRequest(
        @Size(max = 160) String fullName,
        @Email(message = "Email kỹ sư không hợp lệ.") @Size(max = 160) String email,
        @Size(max = 30) String phone,
        @Size(max = 80) String licenseNumber,
        PilotLicenseClass licenseClass,
        LocalDate licenseExpiresOn,
        @Size(max = 120) String specialization,
        ProviderPilotStatus status,
        Long assignedUavId) {}
