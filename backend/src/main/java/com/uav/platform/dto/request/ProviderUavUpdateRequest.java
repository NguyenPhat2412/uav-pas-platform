package com.uav.platform.dto.request;

import com.uav.platform.enums.UavStatus;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record ProviderUavUpdateRequest(
        @Size(max = 100) String model,
        @Size(max = 100) String serialNumber,
        @Size(max = 100) String manufacturer,
        @Size(max = 40) String registrationNumber,
        @DecimalMin(value = "0.001", message = "Trọng lượng phải lớn hơn 0.")
                @Digits(integer = 4, fraction = 3, message = "Trọng lượng không hợp lệ.")
                BigDecimal maxTakeoffWeightKg,
        UavStatus status) {}
