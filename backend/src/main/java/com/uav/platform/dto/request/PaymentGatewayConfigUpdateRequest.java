package com.uav.platform.dto.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

/** Admin update payload for VietQR / NAPAS 247 receiving account, VAT rate, and SePay webhook. */
public record PaymentGatewayConfigUpdateRequest(
        @NotNull @Size(max = 12) String bankBin,
        @NotNull @Size(max = 120) String bankName,
        @NotNull @Size(max = 32) String accountNumber,
        @NotNull @Size(max = 120) String accountName,
        @NotNull @DecimalMin("0.0") @DecimalMax("1.0") BigDecimal vatRate,
        Boolean providerEnabled,
        @Size(max = 128) String ipnSecret) {

    public PaymentGatewayConfigUpdateRequest(
            String bankBin,
            String bankName,
            String accountNumber,
            String accountName,
            BigDecimal vatRate) {
        this(bankBin, bankName, accountNumber, accountName, vatRate, null, null);
    }
}
