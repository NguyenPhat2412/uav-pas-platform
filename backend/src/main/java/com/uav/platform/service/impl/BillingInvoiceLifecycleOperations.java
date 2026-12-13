package com.uav.platform.service.impl;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dao.ICustomerBillingProfileDao;
import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IServicePlanDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.record.InvoiceReceiptData;
import com.uav.platform.dto.record.PaymentAccountSettings;
import com.uav.platform.dto.request.CreateInvoiceRequest;
import com.uav.platform.dto.request.UpdateQuotaRequest;
import com.uav.platform.dto.response.InvoiceEmailDispatchResponse;
import com.uav.platform.dto.response.InvoiceResponse;
import com.uav.platform.dto.response.ServicePlanResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.CustomerBillingProfile;
import com.uav.platform.entity.Invoice;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.PaymentTransaction;
import com.uav.platform.entity.ServicePlan;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.BillingMapper;
import com.uav.platform.service.FinancialOutboxService;
import com.uav.platform.service.InvoiceMailService;
import com.uav.platform.service.PaymentSettingsService;
import com.uav.platform.service.PermissionService;
import com.uav.platform.service.QuotaService;

import lombok.extern.slf4j.Slf4j;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.function.Function;

/**
 * Invoice listing, creation, PDF receipt/email, plan subscription, cancellation and expiry
 * use-cases extracted from {@link BillingServiceImpl}. Runs inside the caller's transaction.
 */
@Slf4j
final class BillingInvoiceLifecycleOperations {

    @FunctionalInterface
    interface CustomerNotifier {
        void notify(Invoice invoice, String title, String content);
    }

    private final IServicePlanDao planDao;
    private final IInvoiceDao invoiceDao;
    private final IUserDao userDao;
    private final IMissionDao missionDao;
    private final PermissionService permissions;
    private final QuotaService quotaService;
    private final FinancialOutboxService financialEvents;
    private final JdbcTemplate billingJdbc;
    private final BillingMapper billingMapper;
    private final PaymentSettingsService paymentSettingsService;
    private final ICustomerBillingProfileDao billingProfileDao;
    private final InvoiceMailService invoiceMailService;

    BillingInvoiceLifecycleOperations(
            IServicePlanDao planDao,
            IInvoiceDao invoiceDao,
            IUserDao userDao,
            IMissionDao missionDao,
            PermissionService permissions,
            QuotaService quotaService,
            FinancialOutboxService financialEvents,
            JdbcTemplate billingJdbc,
            BillingMapper billingMapper,
            PaymentSettingsService paymentSettingsService,
            ICustomerBillingProfileDao billingProfileDao,
            InvoiceMailService invoiceMailService) {
        this.planDao = planDao;
        this.invoiceDao = invoiceDao;
        this.userDao = userDao;
        this.missionDao = missionDao;
        this.permissions = permissions;
        this.quotaService = quotaService;
        this.financialEvents = financialEvents;
        this.billingJdbc = billingJdbc;
        this.billingMapper = billingMapper;
        this.paymentSettingsService = paymentSettingsService;
        this.billingProfileDao = billingProfileDao;
        this.invoiceMailService = invoiceMailService;
    }

    List<ServicePlanResponse> listActivePlans() {
        return planDao.findByActiveTrue().stream().map(billingMapper::toPlanResponse).toList();
    }

    PageResponse<InvoiceResponse> listInvoices(
            AppUser user, Authentication auth, Pageable pageable) {
        boolean canManage = permissions.has(auth, "USER_MANAGE");
        Page<Invoice> page =
                canManage
                        ? invoiceDao.findAll(pageable)
                        : invoiceDao.findByUserIdOrderByCreatedAtDesc(user.getId(), pageable);
        return PageResponse.from(page.map(billingMapper::toInvoiceResponse));
    }

    PageResponse<InvoiceResponse> listInvoices(
            AppUser user,
            Authentication auth,
            Pageable pageable,
            InvoiceStatus status,
            boolean overdue) {
        if (status == null && !overdue) return listInvoices(user, auth, pageable);
        boolean canManage = permissions.has(auth, "USER_MANAGE");
        Long ownerId = canManage ? null : user.getId();
        return PageResponse.from(
                invoiceDao
                        .findAll(
                                BillingPaymentOperations.invoiceFilter(
                                        ownerId, status, overdue, LocalDateTime.now()),
                                pageable)
                        .map(billingMapper::toInvoiceResponse));
    }

    byte[] renderInvoiceReceiptPdf(
            Invoice invoice, Function<Long, PaymentTransaction> resolveSettledTxn) {
        AppUser customer = invoice.getUser();
        CustomerBillingProfile profile =
                (billingProfileDao != null && customer != null && customer.getId() != null)
                        ? billingProfileDao.findById(customer.getId()).orElse(null)
                        : null;
        PaymentTransaction settledTxn = resolveSettledTxn.apply(invoice.getId());
        PaymentAccountSettings settings =
                paymentSettingsService != null ? paymentSettingsService.current() : null;
        InvoiceReceiptData receiptData =
                InvoiceMailServiceImpl.buildReceiptData(
                        invoice, customer, profile, settledTxn, settings);
        return InvoiceReceiptOperations.renderPdf(receiptData);
    }

    InvoiceEmailDispatchResponse sendInvoiceEmail(Invoice invoice, String recipientEmail) {
        if (invoiceMailService == null) {
            throw SystemException.serviceUnavailable(
                    "Invoice email service is unavailable", "INVOICE_MAIL_UNAVAILABLE");
        }
        return invoiceMailService.sendInvoiceEmail(invoice, recipientEmail);
    }

    InvoiceResponse createInvoice(
            CreateInvoiceRequest request,
            Authentication auth,
            int dueDays,
            Consumer<Invoice> publishInvoiceRealtime) {
        if (!permissions.has(auth, "USER_MANAGE")) {
            throw SystemException.forbidden("Permission denied", "PERMISSION_DENIED");
        }
        AppUser user =
                userDao.findById(request.userId())
                        .orElseThrow(
                                () ->
                                        SystemException.notFound(
                                                "User not found with id: " + request.userId()));

        Mission mission = null;
        if (request.missionId() != null) {
            mission =
                    missionDao
                            .findById(request.missionId())
                            .orElseThrow(() -> SystemException.notFound("Mission not found"));
            if (!Objects.equals(mission.getCustomer().getId(), user.getId())) {
                throw SystemException.badRequest("Mission does not belong to invoice customer");
            }
            if (mission.getStatus() == MissionStatus.CANCELLED
                    || mission.getStatus() == MissionStatus.REJECTED) {
                throw SystemException.badRequest(
                        "A cancelled or rejected mission cannot be billed", "MISSION_NOT_BILLABLE");
            }
            if (invoiceDao.existsByMissionIdAndStatusIn(
                    mission.getId(), List.of(InvoiceStatus.PENDING, InvoiceStatus.PAID))) {
                throw SystemException.conflict(
                        "Mission already has an open or paid invoice", "INVOICE_ALREADY_EXISTS");
            }
        }

        ServicePlan plan = null;
        if (request.planId() != null) {
            plan =
                    planDao.findById(request.planId())
                            .orElseThrow(() -> SystemException.notFound("Service plan not found"));
            if (!Boolean.TRUE.equals(plan.getActive())) {
                throw SystemException.badRequest("Service plan is inactive");
            }
        }

        String code =
                "INV-"
                        + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"))
                        + "-"
                        + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        Invoice invoice =
                new Invoice(
                        code,
                        user,
                        mission,
                        plan,
                        BillingServiceImpl.wholeDong(request.amount()),
                        LocalDateTime.now().plusDays(dueDays),
                        request.notes());
        Invoice saved = invoiceDao.save(invoice);
        if (financialEvents != null) {
            financialEvents.recordInvoiceIssued(saved);
        }
        publishInvoiceRealtime.accept(saved);
        return billingMapper.toInvoiceResponse(saved);
    }

    InvoiceResponse subscribe(
            AppUser user, String planCode, int dueDays, Consumer<Invoice> publishInvoiceRealtime) {
        acquirePaymentGuard();
        userDao.findByIdForUpdate(user.getId());
        ServicePlan plan =
                planDao.findByCode(planCode)
                        .orElseThrow(() -> SystemException.notFound("Service plan not found"));
        if (!Boolean.TRUE.equals(plan.getActive())) {
            throw SystemException.badRequest("Service plan is inactive");
        }
        Invoice open =
                invoiceDao.findByUserId(user.getId()).stream()
                        .filter(
                                i ->
                                        i.getStatus() == InvoiceStatus.PENDING
                                                && i.getMission() == null
                                                && i.getPlan() != null)
                        .filter(i -> i.getPlan().getId().equals(plan.getId()))
                        .findFirst()
                        .orElse(null);
        if (open != null) return billingMapper.toInvoiceResponse(open);
        invoiceDao.findByUserId(user.getId()).stream()
                .filter(
                        i ->
                                i.getStatus() == InvoiceStatus.PENDING
                                        && i.getMission() == null
                                        && i.getPlan() != null)
                .forEach(
                        i -> {
                            Invoice locked =
                                    i.getId() != null
                                            ? invoiceDao.findByIdForUpdate(i.getId()).orElse(i)
                                            : i;
                            if (locked.getStatus() != InvoiceStatus.PENDING) {
                                return;
                            }
                            close(
                                    locked,
                                    InvoiceStatus.CANCELLED,
                                    "[Đổi sang gói " + plan.getCode() + "]",
                                    publishInvoiceRealtime);
                        });
        if (plan.getPrice() == null || plan.getPrice().signum() <= 0) {
            quotaService.updateQuota(
                    user.getId(),
                    new UpdateQuotaRequest(plan.getCode(), plan.getMaxMonthlyFlightHours()));
            return null;
        }
        Invoice saved =
                invoiceDao.save(BillingPaymentOperations.buildPlanInvoice(user, plan, dueDays));
        if (financialEvents != null) {
            financialEvents.recordInvoiceIssued(saved);
        }
        publishInvoiceRealtime.accept(saved);
        return billingMapper.toInvoiceResponse(saved);
    }

    InvoiceResponse cancelInvoice(
            Invoice invoice,
            String reason,
            Authentication auth,
            Consumer<Invoice> publishInvoiceRealtime) {
        boolean admin = permissions.has(auth, "USER_MANAGE");
        if (!admin && invoice.getMission() != null) {
            throw SystemException.forbidden(
                    "A mission invoice can only be cancelled by an administrator",
                    "INVOICE_CANCEL_FORBIDDEN");
        }
        acquirePaymentGuard();
        Invoice locked =
                invoice.getId() != null
                        ? invoiceDao.findByIdForUpdate(invoice.getId()).orElse(invoice)
                        : invoice;
        if (locked.getStatus() != InvoiceStatus.PENDING) {
            throw SystemException.conflict("Invoice is not pending payment", "INVOICE_NOT_PENDING");
        }
        String note = BillingPaymentOperations.validateCancelReason(reason);
        close(
                locked,
                InvoiceStatus.CANCELLED,
                (admin ? "[Admin hủy] " : "[Khách hủy] ") + (note == null ? "" : note),
                publishInvoiceRealtime);
        return billingMapper.toInvoiceResponse(locked);
    }

    int cancelOpenMissionInvoices(
            Mission mission, String reason, Consumer<Invoice> publishInvoiceRealtime) {
        if (mission == null || mission.getId() == null) return 0;
        acquirePaymentGuard();
        List<Invoice> open =
                invoiceDao.findByMissionIdAndStatus(mission.getId(), InvoiceStatus.PENDING);
        for (Invoice invoice : open) {
            Invoice locked =
                    invoice.getId() != null
                            ? invoiceDao.findByIdForUpdate(invoice.getId()).orElse(invoice)
                            : invoice;
            if (locked.getStatus() != InvoiceStatus.PENDING) continue;
            close(
                    locked,
                    InvoiceStatus.CANCELLED,
                    "[Hủy tự động] " + reason,
                    publishInvoiceRealtime);
        }
        if (!open.isEmpty()) mission.setBillingStatus("CANCELLED");
        return open.size();
    }

    int expireOverduePlanInvoices(
            CustomerNotifier notifier, Consumer<Invoice> publishInvoiceRealtime) {
        acquirePaymentGuard();
        List<Invoice> overdue =
                invoiceDao.findByStatusAndDueDateBeforeAndMissionIsNull(
                        InvoiceStatus.PENDING, LocalDateTime.now());
        int expiredCount = 0;
        for (Invoice invoice : overdue) {
            Invoice locked =
                    invoice.getId() != null
                            ? invoiceDao.findByIdForUpdate(invoice.getId()).orElse(invoice)
                            : invoice;
            if (locked.getStatus() != InvoiceStatus.PENDING) continue;
            close(locked, InvoiceStatus.EXPIRED, "[Hết hạn thanh toán]", publishInvoiceRealtime);
            expiredCount++;
            notifier.notify(
                    locked,
                    "Hóa đơn đã hết hạn",
                    "Hóa đơn "
                            + locked.getCode()
                            + " đã quá hạn và được đóng. Hãy chọn lại gói nếu cần.");
        }
        if (expiredCount > 0) log.info("Expired {} overdue plan invoices", expiredCount);
        return expiredCount;
    }

    private void acquirePaymentGuard() {
        acquirePaymentGuard(billingJdbc);
    }

    static void acquirePaymentGuard(JdbcTemplate billingJdbc) {
        if (billingJdbc == null) return;
        try {
            billingJdbc.queryForObject(
                    "SELECT id FROM billing_payment_guard WHERE id=1 FOR UPDATE", Long.class);
        } catch (org.springframework.jdbc.BadSqlGrammarException ignored) {
            // H2 integration tests run without Flyway migrations (no billing_payment_guard table);
            // row-level findByIdForUpdate still serializes invoice transitions.
        }
    }

    private void close(
            Invoice invoice,
            InvoiceStatus status,
            String note,
            Consumer<Invoice> publishInvoiceRealtime) {
        BillingPaymentOperations.applyCloseStatus(invoice, status, note);
        invoiceDao.save(invoice);
        publishInvoiceRealtime.accept(invoice);
    }
}
