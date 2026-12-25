package com.uav.platform.dto.request;

import com.uav.platform.enums.ProviderDocumentStatus;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record ProviderDocumentModerationRequest(
        @NotNull ProviderDocumentStatus status,
        @Size(max = 500) String reviewerNote,
        LocalDate expiresOn) {}
