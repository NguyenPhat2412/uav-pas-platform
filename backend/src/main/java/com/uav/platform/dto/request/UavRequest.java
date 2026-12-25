package com.uav.platform.dto.request;

import com.uav.platform.enums.*;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record UavRequest(
        @NotBlank @Size(max = 100) String model,
        @NotBlank @Size(max = 100) String serialNumber,
        @NotBlank @Size(max = 120) String manufacturer,
        @Size(max = 40) String registrationNumber,
        @DecimalMin(value = "0.001", message = "Trọng lượng phải lớn hơn 0.")
                @Digits(integer = 4, fraction = 3, message = "Trọng lượng không hợp lệ.")
                BigDecimal maxTakeoffWeightKg) {}
