package com.uav.platform.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record ProviderUavCreateRequest(
        @NotBlank(message = "Nhập dòng máy bay UAV.") @Size(max = 100) String model,
        @NotBlank(message = "Nhập số serial máy bay.") @Size(max = 100) String serialNumber,
        @NotBlank(message = "Nhập hãng sản xuất.") @Size(max = 120) String manufacturer,
        @NotBlank(message = "Nhập số đăng ký máy bay.") @Size(max = 40) String registrationNumber,
        @NotNull(message = "Nhập trọng lượng cất cánh tối đa (kg).")
                @DecimalMin(value = "0.001", message = "Trọng lượng phải lớn hơn 0.")
                @Digits(integer = 4, fraction = 3, message = "Trọng lượng không hợp lệ.")
                BigDecimal maxTakeoffWeightKg) {}
