package com.uav.platform.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.uav.platform.config.ApiRoutes;
import com.uav.platform.security.JwtTokenProvider;
import com.uav.platform.security.SecurityConfig;
import com.uav.platform.service.BankTransferService;
import com.uav.platform.service.BillingAdminService;
import com.uav.platform.service.BillingService;
import com.uav.platform.service.DeviceKeyService;
import com.uav.platform.service.FinancialOutboxAdminService;
import com.uav.platform.service.PaymentStatisticsService;
import com.uav.platform.service.PermissionService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Who may mark an invoice as paid or refund a transaction. Both move money, so both require
 * USER_MANAGE; a signed-in customer must never reach the service.
 */
@WebMvcTest(controllers = {BankTransferController.class, BillingAdminController.class})
@Import(SecurityConfig.class)
class BillingMoneyActionsWebTest {

    private static final String CONFIRM =
            ApiRoutes.Billing.BASE + "/admin/invoices/{id}/confirm-payment";
    private static final String REFUND =
            ApiRoutes.Billing.ADMIN + ApiRoutes.Billing.ADMIN_TRANSACTION_REFUND;
    private static final String REFERENCE = "{\"bankReference\":\"VCB-778899\"}";

    @Autowired private MockMvc mvc;

    @MockitoBean(name = "permissionService")
    private PermissionService permissions;

    @MockitoBean private BankTransferService bankTransfer;
    @MockitoBean private BillingService billing;
    @MockitoBean private BillingAdminService billingAdmin;
    @MockitoBean private FinancialOutboxAdminService outbox;
    @MockitoBean private PaymentStatisticsService statistics;
    @MockitoBean private DeviceKeyService deviceKeys;
    @MockitoBean private JwtTokenProvider jwtTokenProvider;

    @Test
    void anonymousCannotConfirmPayment() throws Exception {
        mvc.perform(
                        post(CONFIRM, 7)
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(REFERENCE))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(billing);
    }

    @Test
    void customerWithoutUserManageCannotMarkAnInvoicePaid() throws Exception {
        when(permissions.has(any(), eq("USER_MANAGE"))).thenReturn(false);

        mvc.perform(
                        post(CONFIRM, 7)
                                .with(user("customer"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(REFERENCE))
                .andExpect(status().isForbidden());

        verifyNoInteractions(billing);
    }

    @Test
    void adminWithUserManageConfirmsWithTheBankReference() throws Exception {
        when(permissions.has(any(), eq("USER_MANAGE"))).thenReturn(true);

        mvc.perform(
                        post(CONFIRM, 7)
                                .with(user("admin"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(REFERENCE))
                .andExpect(status().isOk());

        verify(billing).confirmBankTransfer(eq(7L), eq("VCB-778899"), any());
    }

    @Test
    void confirmationWithoutBankReferenceIsRejectedBeforeTheService() throws Exception {
        when(permissions.has(any(), eq("USER_MANAGE"))).thenReturn(true);

        mvc.perform(
                        post(CONFIRM, 7)
                                .with(user("admin"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"bankReference\":\"  \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.bankReference").exists());

        verifyNoInteractions(billing);
    }

    @Test
    void customerWithoutUserManageCannotRefund() throws Exception {
        when(permissions.has(any(), eq("USER_MANAGE"))).thenReturn(false);

        mvc.perform(
                        post(REFUND, 3)
                                .with(user("customer"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(REFERENCE))
                .andExpect(status().isForbidden());

        verifyNoInteractions(billingAdmin);
    }
}
