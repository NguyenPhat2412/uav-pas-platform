package com.uav.platform.dto.request;

import com.uav.platform.enums.ProviderPilotStatus;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ProviderPilotUpsertRequest(
        Long userId,
        Long pilotUserId,
        @NotBlank(message = "Họ tên kỹ sư không được để trống") @Size(max = 160) String fullName,
        @Email(message = "Email kỹ sư không hợp lệ.") @Size(max = 160) String email,
        @Size(max = 30) String phone,
        @NotBlank(message = "Nhập số giấy phép/chứng chỉ điều khiển UAV của kỹ sư.") @Size(max = 80)
                String licenseNumber,
        @Size(max = 120) String specialization,
        ProviderPilotStatus status,
        Long assignedUavId) {}
