package com.uav.platform.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UserBankAccountRequest(
        @NotBlank(message = "Chọn ngân hàng.") @Size(max = 120) String bankName,
        @NotBlank(message = "Nhập số tài khoản.")
                @Pattern(
                        regexp = "\\s*|[0-9A-Za-z][0-9A-Za-z .-]{3,28}",
                        message = "Số tài khoản gồm 4 đến 19 chữ hoặc số.")
                String accountNumber,
        @NotBlank(message = "Nhập tên chủ tài khoản.") @Size(max = 120) String accountHolder) {}
