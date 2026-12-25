package com.uav.platform.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * An admin's record of the transfer to the customer. paidAccountNumber is the account the admin saw
 * and paid; the customer may have picked another one in the meantime.
 */
public record RefundCompleteRequest(
        @NotBlank(message = "Nhập mã giao dịch ngân hàng.") @Size(max = 100) String bankReference,
        @NotBlank String paidAccountNumber,
        @Size(max = 500) String note) {}
