package com.uav.platform.dto.response;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Money held because the customer refused the delivered result. */
public record EscrowDisputeResponse(
        Long invoiceId,
        String invoiceCode,
        BigDecimal amountVnd,
        BigDecimal providerNetVnd,
        Long missionId,
        String missionCode,
        String customerName,
        String providerName,
        Integer rating,
        String customerComment,
        LocalDateTime reviewedAt) {}
