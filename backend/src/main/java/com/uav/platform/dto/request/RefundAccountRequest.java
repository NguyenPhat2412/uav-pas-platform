package com.uav.platform.dto.request;

import jakarta.validation.constraints.NotNull;

/** The saved bank account a customer picked for a refund. */
public record RefundAccountRequest(
        @NotNull(message = "Chọn tài khoản nhận tiền.") Long bankAccountId) {}
