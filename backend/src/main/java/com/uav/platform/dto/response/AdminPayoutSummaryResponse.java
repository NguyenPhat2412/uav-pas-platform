package com.uav.platform.dto.response;

import java.math.BigDecimal;
import java.util.List;

public record AdminPayoutSummaryResponse(
        BigDecimal totalAvailableVnd,
        BigDecimal totalEscrowHeldVnd,
        BigDecimal totalPendingPayoutVnd,
        BigDecimal totalWithdrawnVnd,
        List<ProviderWalletRow> wallets) {
    public record ProviderWalletRow(
            Long providerId,
            String providerDisplayName,
            String verificationStatus,
            String bankName,
            String bankAccountNumber,
            String bankAccountHolder,
            BigDecimal availableBalanceVnd,
            BigDecimal escrowHeldVnd,
            BigDecimal pendingPayoutVnd,
            BigDecimal totalEarnedVnd,
            BigDecimal totalWithdrawnVnd) {}
}
