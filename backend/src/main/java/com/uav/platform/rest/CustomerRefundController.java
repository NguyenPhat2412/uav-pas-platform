package com.uav.platform.rest;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.common.util.Pageables;
import com.uav.platform.config.ApiRoutes;
import com.uav.platform.dto.request.DisputeResolveRequest;
import com.uav.platform.dto.request.RefundAccountRequest;
import com.uav.platform.dto.request.RefundCompleteRequest;
import com.uav.platform.dto.response.CustomerRefundResponse;
import com.uav.platform.dto.response.EscrowDisputeResponse;
import com.uav.platform.enums.RefundStatus;
import com.uav.platform.service.CustomerRefundService;
import com.uav.platform.service.MarketplaceEscrowService;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Refunds of paid orders that did not happen, and decisions on money held in a dispute. */
@RestController
@RequestMapping(ApiRoutes.Billing.BASE)
@RequiredArgsConstructor
public class CustomerRefundController {
    private final CustomerRefundService refunds;
    private final MarketplaceEscrowService escrow;

    @GetMapping(ApiRoutes.Billing.REFUNDS)
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<CustomerRefundResponse>> own(Authentication auth) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(refunds.listOwn(auth.getName()));
    }

    @PutMapping(ApiRoutes.Billing.REFUND_ACCOUNT)
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<CustomerRefundResponse> chooseAccount(
            @PathVariable Long id,
            @Valid @RequestBody RefundAccountRequest request,
            Authentication auth) {
        return ResponseEntity.ok(
                refunds.chooseAccount(auth.getName(), id, request.bankAccountId()));
    }

    @GetMapping(ApiRoutes.Billing.ADMIN_REFUNDS)
    @PreAuthorize("@permissionService.has(authentication, 'PAYOUT_MANAGE')")
    public ResponseEntity<PageResponse<CustomerRefundResponse>> list(
            @RequestParam(required = false) RefundStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(refunds.list(status, Pageables.of(page, size)));
    }

    @PostMapping(ApiRoutes.Billing.ADMIN_REFUND_COMPLETE)
    @PreAuthorize("@permissionService.has(authentication, 'PAYOUT_MANAGE')")
    public ResponseEntity<CustomerRefundResponse> complete(
            @PathVariable Long id,
            @Valid @RequestBody RefundCompleteRequest request,
            Authentication auth) {
        return ResponseEntity.ok(refunds.complete(id, request, auth.getName()));
    }

    @GetMapping(ApiRoutes.Billing.ADMIN_DISPUTES)
    @PreAuthorize("@permissionService.has(authentication, 'PAYOUT_MANAGE')")
    public ResponseEntity<List<EscrowDisputeResponse>> disputes() {
        return ResponseEntity.ok(escrow.listDisputes());
    }

    @PostMapping(ApiRoutes.Billing.ADMIN_DISPUTE_RESOLVE)
    @PreAuthorize("@permissionService.has(authentication, 'PAYOUT_MANAGE')")
    public ResponseEntity<Void> resolveDispute(
            @PathVariable Long invoiceId,
            @Valid @RequestBody DisputeResolveRequest request,
            Authentication auth) {
        escrow.resolveDispute(invoiceId, request.refundCustomer(), request.note(), auth.getName());
        return ResponseEntity.noContent().build();
    }
}
