package com.uav.platform.service;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dto.request.RefundCompleteRequest;
import com.uav.platform.dto.response.CustomerRefundResponse;
import com.uav.platform.entity.Invoice;
import com.uav.platform.enums.RefundStatus;

import org.springframework.data.domain.Pageable;

import java.util.List;

/** Pays customers back for paid orders that did not happen. */
public interface CustomerRefundService {
    /**
     * Records that the whole invoice amount is owed back, aimed at the customer's default bank
     * account when there is one. Does nothing if the invoice already has a refund.
     */
    void open(Invoice invoice, String reason);

    List<CustomerRefundResponse> listOwn(String username);

    /** Sends an unpaid refund to another saved account of the same customer. */
    CustomerRefundResponse chooseAccount(String username, Long refundId, Long bankAccountId);

    PageResponse<CustomerRefundResponse> list(RefundStatus status, Pageable pageable);

    /** Records the bank transfer an admin made to the customer. */
    CustomerRefundResponse complete(
            Long refundId, RefundCompleteRequest request, String adminUsername);
}
