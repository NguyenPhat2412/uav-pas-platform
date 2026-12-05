package com.uav.platform.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.util.List;

/** Result of one inference task, posted by an edge device or cloud inference worker. */
public record AiTaskResultRequest(
        @NotNull @Pattern(regexp = "COMPLETED|FAILED") String status,
        @Min(0) @Max(600000) Integer inferenceTimeMs,
        @DecimalMin("0") @DecimalMax("1000") Double fps,
        @DecimalMin("0") @DecimalMax("100") Double dpuUtilization,
        @DecimalMin("-40") @DecimalMax("150") Double socTemperature,
        @Size(max = 500) String errorMessage,
        @Size(max = 500) List<@Valid AiDetectionResultRequest> detections) {}
