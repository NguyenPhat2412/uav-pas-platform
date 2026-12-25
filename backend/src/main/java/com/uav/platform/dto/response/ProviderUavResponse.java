package com.uav.platform.dto.response;

import com.uav.platform.enums.UavStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ProviderUavResponse(
        Long id,
        String model,
        String serialNumber,
        String manufacturer,
        String registrationNumber,
        BigDecimal maxTakeoffWeightKg,
        UavStatus status,
        LocalDateTime createdAt) {}
