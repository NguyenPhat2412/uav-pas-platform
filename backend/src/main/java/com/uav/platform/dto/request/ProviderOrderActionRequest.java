package com.uav.platform.dto.request;

import jakarta.validation.constraints.Size;

public record ProviderOrderActionRequest(
        Boolean accept,
        Long uavId,
        @Size(max = 1000) String responseNote,
        @Size(max = 1000) String reason,
        /** Optional provider pilot (ProviderPilot id) to fly the order; defaults to the owner. */
        Long pilotId) {

    public ProviderOrderActionRequest(boolean accept, Long uavId, String responseNote) {
        this(Boolean.valueOf(accept), uavId, responseNote, null, null);
    }

    public ProviderOrderActionRequest(
            Boolean accept, Long uavId, String responseNote, String reason) {
        this(accept, uavId, responseNote, reason, null);
    }

    public String effectiveNote() {
        if (responseNote != null && !responseNote.isBlank()) {
            return responseNote.trim();
        }
        if (reason != null && !reason.isBlank()) {
            return reason.trim();
        }
        return null;
    }
}
