package com.uav.platform.service.impl;

import com.uav.platform.common.constant.CoreConstants;
import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dao.ICustomerRefundDao;
import com.uav.platform.dao.IUserBankAccountDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.RefundCompleteRequest;
import com.uav.platform.dto.response.CustomerRefundResponse;
import com.uav.platform.entity.CustomerRefund;
import com.uav.platform.entity.Invoice;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.UserBankAccount;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.RefundStatus;
import com.uav.platform.enums.UserRole;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.CustomerRefundService;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class CustomerRefundServiceImpl implements CustomerRefundService {
    private final ICustomerRefundDao refunds;
    private final IUserBankAccountDao bankAccounts;
    private final IUserDao users;
    private final NotificationEventOperations notifications;
    private final AuditLogService audit;

    @Override
    public void open(Invoice invoice, String reason) {
        if (refunds.findByInvoiceId(invoice.getId()).isPresent()) return;
        CustomerRefund refund = new CustomerRefund();
        refund.setInvoice(invoice);
        refund.setAmountVnd(invoice.getAmount());
        refund.setReason(reason);
        Long customerId = invoice.getUser().getId();
        // Ordered with the default account first.
        bankAccounts.findByUserId(customerId).stream()
                .findFirst()
                .ifPresent(account -> sendTo(refund, account));
        refunds.save(refund);

        String code = orderCode(invoice);
        String money = money(refund.getAmountVnd());
        notifyCustomer(
                refund,
                "Bạn sẽ được hoàn " + money,
                refund.getBankAccountNumber() == null
                        ? "Đơn " + code + ": hãy chọn tài khoản ngân hàng nhận tiền hoàn."
                        : "Đơn "
                                + code
                                + ": tiền sẽ về "
                                + destination(refund)
                                + ". Bạn có thể đổi tài khoản khác trong trang đơn.");
        notifications.notifyRoles(
                List.of(UserRole.ROLE_ADMIN),
                null,
                "Cần hoàn tiền " + money,
                "Đơn " + code + ": chuyển khoản trả khách rồi nhập mã giao dịch để xác nhận.",
                NotificationType.PAYMENT,
                "REFUND",
                refund.getId());
    }

    @Override
    @Transactional(readOnly = true)
    public List<CustomerRefundResponse> listOwn(String username) {
        return refunds.findByCustomerId(userId(username)).stream()
                .map(refund -> toResponse(refund, false))
                .toList();
    }

    @Override
    public CustomerRefundResponse chooseAccount(
            String username, Long refundId, Long bankAccountId) {
        Long userId = userId(username);
        CustomerRefund refund =
                refunds.findByIdForUpdate(refundId)
                        .filter(r -> userId.equals(r.getInvoice().getUser().getId()))
                        .orElseThrow(CustomerRefundServiceImpl::refundNotFound);
        requirePending(refund);
        UserBankAccount account =
                bankAccounts
                        .findById(bankAccountId)
                        .filter(a -> userId.equals(a.getUser().getId()))
                        .orElseThrow(
                                () ->
                                        SystemException.notFound(
                                                        "Không tìm thấy tài khoản ngân hàng này.",
                                                        "BANK_ACCOUNT_NOT_FOUND")
                                                .at("bankAccountId"));
        sendTo(refund, account);
        return toResponse(refunds.save(refund), false);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CustomerRefundResponse> list(RefundStatus status, Pageable pageable) {
        return PageResponse.from(
                refunds.findPage(status, pageable), refund -> toResponse(refund, true));
    }

    @Override
    public CustomerRefundResponse complete(
            Long refundId, RefundCompleteRequest request, String adminUsername) {
        CustomerRefund refund =
                refunds.findByIdForUpdate(refundId)
                        .orElseThrow(CustomerRefundServiceImpl::refundNotFound);
        requirePending(refund);
        if (refund.getBankAccountNumber() == null) {
            throw SystemException.conflict(
                    "Khách chưa chọn tài khoản nhận tiền.", "REFUND_ACCOUNT_MISSING");
        }
        if (!refund.getBankAccountNumber().equals(request.paidAccountNumber().trim())) {
            throw SystemException.conflict(
                    "Khách vừa đổi tài khoản nhận tiền. Hãy tải lại và kiểm tra trước khi xác nhận.",
                    "REFUND_ACCOUNT_CHANGED");
        }
        String reference = request.bankReference().trim();
        String note = request.note();
        if (refunds.existsByBankReference(reference)) {
            throw SystemException.conflict(
                            "Mã giao dịch này đã dùng cho một lần hoàn tiền khác.",
                            "DUPLICATE_BANK_TRANSFER_REF")
                    .at("bankReference");
        }
        refund.setStatus(RefundStatus.REFUNDED);
        refund.setBankReference(reference);
        refund.setAdminNote(note == null || note.isBlank() ? null : note.trim());
        refund.setProcessedBy(adminUsername);
        refund.setProcessedAt(LocalDateTime.now());
        Mission mission = refund.getInvoice().getMission();
        if (mission != null) mission.setBillingStatus("REFUNDED");
        refunds.save(refund);
        audit.record(
                null,
                adminUsername,
                AuditAction.UPDATE,
                "CUSTOMER_REFUND",
                refundId.toString(),
                "REFUNDED " + refund.getAmountVnd() + " ref=" + reference);
        notifyCustomer(
                refund,
                "Đã hoàn " + money(refund.getAmountVnd()),
                "Đơn "
                        + orderCode(refund.getInvoice())
                        + ": tiền đã chuyển về "
                        + destination(refund)
                        + ", mã giao dịch "
                        + reference
                        + ".");
        return toResponse(refund, true);
    }

    private static void sendTo(CustomerRefund refund, UserBankAccount account) {
        refund.setBankName(account.getBankName());
        refund.setBankAccountNumber(account.getAccountNumber());
        refund.setBankAccountHolder(account.getAccountHolder());
    }

    private static void requirePending(CustomerRefund refund) {
        if (refund.getStatus() != RefundStatus.PENDING) {
            throw SystemException.conflict(
                    "Khoản này đã được hoàn trước đó.", "REFUND_ALREADY_DONE");
        }
    }

    private static SystemException refundNotFound() {
        return SystemException.notFound("Không tìm thấy khoản hoàn tiền này.", "REFUND_NOT_FOUND");
    }

    private Long userId(String username) {
        return users.findByUsername(username)
                .orElseThrow(() -> SystemException.notFound(CoreConstants.USER_NOT_FOUND))
                .getId();
    }

    private void notifyCustomer(CustomerRefund refund, String title, String content) {
        Mission mission = refund.getInvoice().getMission();
        notifications.notifyUser(
                refund.getInvoice().getUser().getId(),
                title,
                content,
                NotificationType.PAYMENT,
                mission != null ? "MISSION" : "INVOICE",
                mission != null ? mission.getId() : refund.getInvoice().getId());
    }

    private static String orderCode(Invoice invoice) {
        return invoice.getMission() != null ? invoice.getMission().getCode() : invoice.getCode();
    }

    /** Notifications are pushed to phones, so only the last digits are written there. */
    private static String destination(CustomerRefund refund) {
        String number = refund.getBankAccountNumber();
        return refund.getBankName() + " ••••" + number.substring(Math.max(0, number.length() - 4));
    }

    private static String money(BigDecimal amount) {
        return String.format(
                                java.util.Locale.ROOT,
                                "%,d",
                                amount.setScale(0, RoundingMode.HALF_UP).longValue())
                        .replace(',', '.')
                + "đ";
    }

    static CustomerRefundResponse toResponse(CustomerRefund refund, boolean forAdmin) {
        Invoice invoice = refund.getInvoice();
        Mission mission = invoice.getMission();
        return new CustomerRefundResponse(
                refund.getId(),
                invoice.getId(),
                invoice.getCode(),
                mission != null ? mission.getId() : null,
                mission != null ? mission.getCode() : null,
                invoice.getUser().getId(),
                invoice.getUser().getFullName(),
                invoice.getUser().getEmail(),
                refund.getAmountVnd(),
                refund.getStatus(),
                refund.getReason(),
                refund.getBankName(),
                refund.getBankAccountNumber(),
                refund.getBankAccountHolder(),
                refund.getBankReference(),
                forAdmin ? refund.getAdminNote() : null,
                forAdmin ? refund.getProcessedBy() : null,
                refund.getProcessedAt(),
                refund.getCreatedAt());
    }
}
