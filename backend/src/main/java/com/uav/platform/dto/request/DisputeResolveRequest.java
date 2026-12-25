package com.uav.platform.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Admin decision on held money after the customer refused the result. */
public record DisputeResolveRequest(
        @NotNull(message = "Chọn hoàn tiền cho khách hoặc trả cho đối tác.") Boolean refundCustomer,
        @NotBlank(message = "Nhập lý do quyết định.") @Size(max = 300) String note) {}
