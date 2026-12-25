package com.uav.platform.dao;

import com.uav.platform.dao.base.IGenericDao;
import com.uav.platform.entity.CustomerRefund;
import com.uav.platform.enums.RefundStatus;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface ICustomerRefundDao extends IGenericDao<Long, CustomerRefund> {
    Optional<CustomerRefund> findByIdForUpdate(Long id);

    Optional<CustomerRefund> findByInvoiceId(Long invoiceId);

    /** Newest first, with invoice, customer and mission loaded; status is optional. */
    Page<CustomerRefund> findPage(RefundStatus status, Pageable pageable);

    List<CustomerRefund> findByCustomerId(Long userId);

    long countByCustomerIdAndStatus(Long userId, RefundStatus status);

    boolean existsByBankReference(String bankReference);

    List<CustomerRefund> findRefundedBetween(LocalDateTime from, LocalDateTime to);
}
