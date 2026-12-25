package com.uav.platform.dto.response;

import com.uav.platform.enums.RefundStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** processedBy and adminNote are for admins; they are null in the customer's own list. */
public record CustomerRefundResponse(
        Long id,
        Long invoiceId,
        String invoiceCode,
        Long missionId,
        String missionCode,
        Long customerId,
        String customerName,
        String customerEmail,
        BigDecimal amountVnd,
        RefundStatus status,
        String reason,
        String bankName,
        String bankAccountNumber,
        String bankAccountHolder,
        String bankReference,
        String adminNote,
        String processedBy,
        LocalDateTime processedAt,
        LocalDateTime createdAt) {}
