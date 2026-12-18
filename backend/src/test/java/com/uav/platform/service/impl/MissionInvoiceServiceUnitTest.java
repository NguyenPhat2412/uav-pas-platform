package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IInvoiceDao;
import com.uav.platform.dao.IMissionBillingJobDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.Invoice;
import com.uav.platform.entity.Mission;
import com.uav.platform.entity.MissionBillingJob;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.enums.EscrowStatus;
import com.uav.platform.enums.InvoiceStatus;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.service.FinancialOutboxService;
import com.uav.platform.service.MarketplaceEscrowService;
import com.uav.platform.service.SystemConfigService;

import jakarta.persistence.EntityNotFoundException;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.math.BigDecimal;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

class MissionInvoiceServiceUnitTest {

    private PlatformTransactionManager noopTxManager() {
        PlatformTransactionManager tm = mock(PlatformTransactionManager.class);
        when(tm.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        return tm;
    }

    @Test
    void enqueueProcessAndRetryCoverSuccessAndAllErrorCategories() {
        IMissionBillingJobDao jobs = mock(IMissionBillingJobDao.class);
        IInvoiceDao invoices = mock(IInvoiceDao.class);
        IMissionDao missions = mock(IMissionDao.class);
        SystemConfigService config = mock(SystemConfigService.class);
        FinancialOutboxService outbox = mock(FinancialOutboxService.class);

        MissionInvoiceServiceImpl service =
                new MissionInvoiceServiceImpl(jobs, invoices, missions, config, noopTxManager());
        ReflectionTestUtils.setField(service, "financialEvents", outbox);
        ReflectionTestUtils.setField(service, "workerEnabled", true);

        AppUser customer = new AppUser();
        customer.setId(2L);
        Mission m = new Mission();
        m.setId(10L);
        m.setCode("MSN-10");
        m.setCustomer(customer);

        // Auto-generate disabled & no marketplace quote -> skip
        when(config.valueOrDefault("billing.auto_generate_invoice", "false")).thenReturn("false");
        service.enqueue(m, 2.0);
        verify(jobs, never()).save(any());

        // Marketplace quoted price -> enqueues job
        m.setQuotedSubtotalVnd(new BigDecimal("450000"));
        when(jobs.findByMissionId(10L)).thenReturn(Optional.empty());
        when(invoices.existsByMissionIdAndStatusIn(eq(10L), any())).thenReturn(false);
        service.enqueue(m, 2.0);
        verify(jobs).save(any(MissionBillingJob.class));
        assertEquals("PENDING", m.getBillingStatus());

        // Process happy path -> issues invoice & records outbox event
        MissionBillingJob job = new MissionBillingJob(m, 2.0, new BigDecimal("450000"));
        when(jobs.missionIdForJob(1L)).thenReturn(Optional.of(10L));
        when(missions.findByIdForUpdate(10L)).thenReturn(Optional.of(m));
        when(jobs.findByIdForUpdate(1L)).thenReturn(Optional.of(job));
        when(config.valueOrDefault("billing.invoice_due_days", "7")).thenReturn("7");
        when(invoices.saveAndFlush(any(Invoice.class))).thenAnswer(inv -> inv.getArgument(0));

        service.process(1L);
        assertEquals("ISSUED", job.getStatus());
        assertEquals("ISSUED", m.getBillingStatus());
        verify(outbox).recordInvoiceIssued(any(Invoice.class));

        // Process when price not configured -> ERROR + INVOICE_PRICE_NOT_CONFIGURED
        MissionBillingJob unpriced = new MissionBillingJob(m, 2.0, null);
        when(jobs.missionIdForJob(2L)).thenReturn(Optional.of(10L));
        when(jobs.findByIdForUpdate(2L)).thenReturn(Optional.of(unpriced));
        when(config.valueOrDefault("billing.hourly_rate_vnd", "")).thenReturn("not-a-number");
        service.process(2L);
        assertEquals("ERROR", unpriced.getStatus());
        assertEquals("INVOICE_PRICE_NOT_CONFIGURED", unpriced.getLastError());

        // Process with DataIntegrityViolationException -> INVOICE_DATA_CONFLICT -> FAILED at
        // MAX_ATTEMPTS
        MissionBillingJob conflictJob = new MissionBillingJob(m, 2.0, new BigDecimal("100000"));
        conflictJob.setAttempts(MissionInvoiceServiceImpl.MAX_ATTEMPTS - 1);
        when(jobs.missionIdForJob(3L)).thenReturn(Optional.of(10L));
        when(jobs.findByIdForUpdate(3L)).thenReturn(Optional.of(conflictJob));
        when(invoices.saveAndFlush(any(Invoice.class)))
                .thenThrow(new DataIntegrityViolationException("dup"));
        service.process(3L);
        assertEquals("FAILED", conflictJob.getStatus());
        assertEquals("INVOICE_DATA_CONFLICT", conflictJob.getLastError());

        // Process with storage DataAccessException -> INVOICE_STORAGE_FAILURE
        MissionBillingJob storageJob = new MissionBillingJob(m, 2.0, new BigDecimal("100000"));
        when(jobs.missionIdForJob(4L)).thenReturn(Optional.of(10L));
        when(jobs.findByIdForUpdate(4L)).thenReturn(Optional.of(storageJob));
        when(invoices.saveAndFlush(any(Invoice.class)))
                .thenThrow(new QueryTimeoutException("timeout"));
        service.process(4L);
        assertEquals("INVOICE_STORAGE_FAILURE", storageJob.getLastError());

        // retryDue executes due jobs when enabled
        when(jobs.dueIds(any(), any())).thenReturn(List.of(99L));
        when(jobs.missionIdForJob(99L)).thenReturn(Optional.empty());
        service.retryDue();
        verify(jobs).missionIdForJob(99L);

        // retryDue skips when workerEnabled is false
        ReflectionTestUtils.setField(service, "workerEnabled", false);
        reset(jobs);
        service.retryDue();
        verifyNoInteractions(jobs);
    }

    @Test
    void enqueueProcessProviderEscrowExistingInvoiceCancellationAndErrorCategories() {
        IMissionBillingJobDao jobs = mock(IMissionBillingJobDao.class);
        IInvoiceDao invoices = mock(IInvoiceDao.class);
        IMissionDao missions = mock(IMissionDao.class);
        SystemConfigService config = mock(SystemConfigService.class);
        FinancialOutboxService outbox = mock(FinancialOutboxService.class);

        MissionInvoiceServiceImpl service =
                new MissionInvoiceServiceImpl(jobs, invoices, missions, config, noopTxManager());
        ReflectionTestUtils.setField(service, "financialEvents", outbox);

        AppUser customer = new AppUser();
        customer.setId(2L);
        Mission m = new Mission();
        m.setId(20L);
        m.setCode("MSN-20");
        m.setCustomer(customer);

        // enqueue: already has billing job -> returns early
        when(config.valueOrDefault("billing.auto_generate_invoice", "false")).thenReturn("true");
        when(jobs.findByMissionId(20L))
                .thenReturn(Optional.of(new MissionBillingJob(m, 1.0, null)));
        service.enqueue(m, 1.0);
        verify(jobs, never()).save(any());

        // enqueue: already has PENDING/PAID invoice -> returns early
        when(jobs.findByMissionId(20L)).thenReturn(Optional.empty());
        when(invoices.existsByMissionIdAndStatusIn(eq(20L), any())).thenReturn(true);
        service.enqueue(m, 1.0);
        verify(jobs, never()).save(any());

        // enqueue: auto-generate with non-positive hourly rate -> amount() returns null
        when(invoices.existsByMissionIdAndStatusIn(eq(20L), any())).thenReturn(false);
        when(config.valueOrDefault("billing.hourly_rate_vnd", "")).thenReturn("0");
        service.enqueue(m, 2.0);
        verify(jobs, times(1)).save(any(MissionBillingJob.class));

        // process: already ISSUED or FAILED job -> returns early
        MissionBillingJob issuedJob = new MissionBillingJob(m, 1.0, new BigDecimal("100000"));
        issuedJob.setStatus("ISSUED");
        when(jobs.missionIdForJob(10L)).thenReturn(Optional.of(20L));
        when(missions.findByIdForUpdate(20L)).thenReturn(Optional.of(m));
        when(jobs.findByIdForUpdate(10L)).thenReturn(Optional.of(issuedJob));
        service.process(10L);
        verify(invoices, never()).saveAndFlush(any());

        // process: CANCELLED mission (not REFUND_PENDING -> billingStatus CANCELLED)
        m.setStatus(MissionStatus.CANCELLED);
        m.setBillingStatus("PENDING");
        MissionBillingJob cancelJob = new MissionBillingJob(m, 1.0, new BigDecimal("100000"));
        when(jobs.missionIdForJob(11L)).thenReturn(Optional.of(20L));
        when(jobs.findByIdForUpdate(11L)).thenReturn(Optional.of(cancelJob));
        service.process(11L);
        assertEquals("FAILED", cancelJob.getStatus());
        assertEquals("MISSION_NOT_BILLABLE", cancelJob.getLastError());
        assertEquals("CANCELLED", m.getBillingStatus());

        // process: REJECTED mission with REFUND_PENDING keeps REFUND_PENDING
        m.setStatus(MissionStatus.REJECTED);
        m.setBillingStatus("REFUND_PENDING");
        MissionBillingJob rejectJob = new MissionBillingJob(m, 1.0, new BigDecimal("100000"));
        when(jobs.missionIdForJob(12L)).thenReturn(Optional.of(20L));
        when(jobs.findByIdForUpdate(12L)).thenReturn(Optional.of(rejectJob));
        service.process(12L);
        assertEquals("FAILED", rejectJob.getStatus());
        assertEquals("REFUND_PENDING", m.getBillingStatus());

        // process: existing PAID invoice reconciles job & mission status
        m.setStatus(MissionStatus.COMPLETED);
        m.setBillingStatus("PENDING");
        Invoice paidInv =
                new Invoice(
                        "INV-PAID",
                        customer,
                        m,
                        null,
                        new BigDecimal("300000"),
                        java.time.LocalDateTime.now().plusDays(7),
                        "paid");
        paidInv.setStatus(InvoiceStatus.PAID);
        when(invoices.existsByMissionIdAndStatusIn(eq(20L), any())).thenReturn(true);
        when(invoices.findByMissionIdOrderByIdDesc(20L)).thenReturn(List.of(paidInv));
        MissionBillingJob reconPaidJob = new MissionBillingJob(m, 1.0, null);
        when(jobs.missionIdForJob(13L)).thenReturn(Optional.of(20L));
        when(jobs.findByIdForUpdate(13L)).thenReturn(Optional.of(reconPaidJob));
        service.process(13L);
        assertSame(paidInv, reconPaidJob.getInvoice());
        assertEquals("PAID", m.getBillingStatus());
        assertEquals("ISSUED", reconPaidJob.getStatus());

        // process: existing PENDING invoice sets mission billingStatus ISSUED
        Invoice pendingInv =
                new Invoice(
                        "INV-PEND",
                        customer,
                        m,
                        null,
                        new BigDecimal("300000"),
                        java.time.LocalDateTime.now().plusDays(7),
                        "pending");
        pendingInv.setStatus(InvoiceStatus.PENDING);
        when(invoices.findByMissionIdOrderByIdDesc(20L)).thenReturn(List.of(pendingInv));
        MissionBillingJob reconPendingJob = new MissionBillingJob(m, 1.0, null);
        when(jobs.missionIdForJob(14L)).thenReturn(Optional.of(20L));
        when(jobs.findByIdForUpdate(14L)).thenReturn(Optional.of(reconPendingJob));
        service.process(14L);
        assertEquals("ISSUED", m.getBillingStatus());

        // process: existsByMissionIdAndStatusIn true, but list has no PAID/PENDING
        m.setBillingStatus("PENDING");
        Invoice cancelledInv =
                new Invoice(
                        "INV-CANC",
                        customer,
                        m,
                        null,
                        new BigDecimal("300000"),
                        java.time.LocalDateTime.now().plusDays(7),
                        "cancelled");
        cancelledInv.setStatus(InvoiceStatus.CANCELLED);
        when(invoices.findByMissionIdOrderByIdDesc(20L)).thenReturn(List.of(cancelledInv));
        MissionBillingJob reconEmptyJob = new MissionBillingJob(m, 1.0, null);
        when(jobs.missionIdForJob(15L)).thenReturn(Optional.of(20L));
        when(jobs.findByIdForUpdate(15L)).thenReturn(Optional.of(reconEmptyJob));
        service.process(15L);
        assertEquals("ISSUED", m.getBillingStatus());
        assertEquals("ISSUED", reconEmptyJob.getStatus());

        // process: provider present with escrowService == null -> uses parseFeeRate (valid,
        // out-of-range, invalid)
        ProviderProfile provider = new ProviderProfile();
        provider.setId(77L);
        m.setProvider(provider);
        when(invoices.existsByMissionIdAndStatusIn(eq(20L), any())).thenReturn(false);
        when(config.valueOrDefault("billing.invoice_due_days", "7")).thenReturn("7");
        when(invoices.saveAndFlush(any(Invoice.class))).thenAnswer(inv -> inv.getArgument(0));

        for (String[] pair :
                new String[][] {
                    {"0.15", "0.15", "15000", "85000"},
                    {"1.50", "0.10", "10000", "90000"},
                    {"bad", "0.10", "10000", "90000"}
                }) {
            when(config.valueOrDefault("marketplace.platform_fee_rate", "0.10"))
                    .thenReturn(pair[0]);
            MissionBillingJob provJob = new MissionBillingJob(m, 2.0, new BigDecimal("100000"));
            when(jobs.missionIdForJob(16L)).thenReturn(Optional.of(20L));
            when(jobs.findByIdForUpdate(16L)).thenReturn(Optional.of(provJob));
            service.process(16L);
            Invoice created = provJob.getInvoice();
            assertNotNull(created);
            assertEquals(EscrowStatus.UNFUNDED, created.getEscrowStatus());
            assertEquals(new BigDecimal(pair[1]), created.getPlatformFeeRate());
            assertEquals(new BigDecimal(pair[2]), created.getPlatformFeeVnd());
            assertEquals(new BigDecimal(pair[3]), created.getProviderNetVnd());
        }

        // process: provider present with escrowService != null
        MarketplaceEscrowService escrowService = mock(MarketplaceEscrowService.class);
        when(escrowService.effectivePlatformFeeRate(77L)).thenReturn(new BigDecimal("0.05"));
        ReflectionTestUtils.setField(service, "escrowService", escrowService);
        MissionBillingJob escrowJob = new MissionBillingJob(m, 2.0, new BigDecimal("200000"));
        when(jobs.missionIdForJob(17L)).thenReturn(Optional.of(20L));
        when(jobs.findByIdForUpdate(17L)).thenReturn(Optional.of(escrowJob));
        service.process(17L);
        assertEquals(new BigDecimal("10000"), escrowJob.getInvoice().getPlatformFeeVnd());
        assertEquals(new BigDecimal("190000"), escrowJob.getInvoice().getProviderNetVnd());

        // Error categories: SQLException 23505 (data conflict), SQLException 08001 (storage),
        // EntityNotFoundException (data conflict), TransactionException (storage), generic
        // (processing)
        Object[][] errorCases =
                new Object[][] {
                    {
                        new RuntimeException(new SQLException("unique", "23505")),
                        "INVOICE_DATA_CONFLICT"
                    },
                    {new EntityNotFoundException("gone"), "INVOICE_DATA_CONFLICT"},
                    {
                        new RuntimeException(new SQLException("conn", "08001")),
                        "INVOICE_STORAGE_FAILURE"
                    },
                    {new CannotCreateTransactionException("tx"), "INVOICE_STORAGE_FAILURE"},
                    {new IllegalStateException("unexpected"), "INVOICE_PROCESSING_FAILURE"}
                };
        long jobId = 30L;
        for (Object[] c : errorCases) {
            MissionBillingJob errJob = new MissionBillingJob(m, 2.0, new BigDecimal("100000"));
            when(jobs.missionIdForJob(jobId)).thenReturn(Optional.of(20L));
            when(jobs.findByIdForUpdate(jobId)).thenReturn(Optional.of(errJob));
            when(invoices.saveAndFlush(any(Invoice.class))).thenThrow((RuntimeException) c[0]);
            service.process(jobId);
            assertEquals(c[1], errJob.getLastError());
            jobId++;
        }

        // Catch block early-returns: job already FAILED or missionId gone on retry recording
        MissionBillingJob terminalJob = new MissionBillingJob(m, 2.0, new BigDecimal("100000"));
        when(jobs.missionIdForJob(40L)).thenReturn(Optional.of(20L));
        when(jobs.findByIdForUpdate(40L)).thenReturn(Optional.of(terminalJob));
        when(invoices.saveAndFlush(any(Invoice.class)))
                .thenAnswer(
                        inv -> {
                            terminalJob.setStatus("FAILED");
                            throw new IllegalStateException("fail after terminal");
                        });
        service.process(40L);
        assertEquals("FAILED", terminalJob.getStatus());

        MissionBillingJob vanishedJob = new MissionBillingJob(m, 2.0, new BigDecimal("100000"));
        when(jobs.missionIdForJob(41L)).thenReturn(Optional.of(20L), Optional.empty());
        when(jobs.findByIdForUpdate(41L)).thenReturn(Optional.of(vanishedJob));
        when(invoices.saveAndFlush(any(Invoice.class)))
                .thenThrow(new IllegalStateException("boom"));
        assertDoesNotThrow(() -> service.process(41L));
    }
}
