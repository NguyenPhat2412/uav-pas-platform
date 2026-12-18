package com.uav.platform.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record AdminPayoutCreateRequest(
        @NotNull Long providerId,
        @NotNull @DecimalMin(value = "1000", message = "Số tiền giải ngân tối thiểu 1.000 VNĐ.")
                BigDecimal amountVnd,
        @Size(max = 120) String bankTransferRef,
        @Size(max = 500) String adminNote) {}
