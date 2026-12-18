package com.uav.platform.service;

import java.math.BigDecimal;

public interface MarketplaceEscrowService {

    BigDecimal effectivePlatformFeeRate(Long providerId);

    void issueOrSyncEscrowInvoiceForMission(Long missionId);

    void onInvoicePaid(Long invoiceId);

    void onMissionReviewed(Long missionId);

    void onMissionCancelledOrFailed(Long missionId, String reason);

    boolean hasReleasedEscrow(Long missionId);

    /**
     * Releases HELD escrow of a marketplace mission COMPLETED before {@code completedBefore}
     * whose customer has not rejected the deliverables. Returns the number of invoices released.
     */
    int autoReleaseEscrow(Long missionId, java.time.LocalDateTime completedBefore);
}
