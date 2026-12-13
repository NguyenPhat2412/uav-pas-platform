package com.uav.platform.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record PayoutCreateRequest(
        // The real minimum is marketplace.min_payout_vnd, enforced (with its message) by the
        // service.
        @NotNull @DecimalMin(value = "1", message = "Số tiền rút phải lớn hơn 0.")
                BigDecimal amountVnd,
        @Size(max = 500) String providerNote) {}
