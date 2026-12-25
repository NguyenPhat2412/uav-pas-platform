package com.uav.platform.dao.impl;

import com.uav.platform.dao.ICustomerRefundDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.CustomerRefund;
import com.uav.platform.enums.RefundStatus;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

import org.hibernate.query.Query;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public class CustomerRefundDaoImpl extends HibernateGenericDao<Long, CustomerRefund>
        implements ICustomerRefundDao {

    private static final String LOADED =
            "select r from CustomerRefund r join fetch r.invoice i join fetch i.user"
                    + " left join fetch i.mission ";

    public CustomerRefundDaoImpl(final EntityManager entityManager) {
        super(CustomerRefund.class, entityManager);
    }

    @Override
    public Optional<CustomerRefund> findByIdForUpdate(Long id) {
        return hql("select r from CustomerRefund r where r.id = :id", CustomerRefund.class)
                .setParameter("id", id)
                .setLockMode(LockModeType.PESSIMISTIC_WRITE)
                .uniqueResultOptional();
    }

    @Override
    public Optional<CustomerRefund> findByInvoiceId(Long invoiceId) {
        return hql(
                        "select r from CustomerRefund r where r.invoice.id = :invoiceId",
                        CustomerRefund.class)
                .setParameter("invoiceId", invoiceId)
                .uniqueResultOptional();
    }

    @Override
    public Page<CustomerRefund> findPage(RefundStatus status, Pageable pageable) {
        String where = status == null ? "" : "where r.status = :status ";
        Query<CustomerRefund> rows =
                hql(LOADED + where + "order by r.createdAt desc, r.id desc", CustomerRefund.class);
        Query<Long> total = hql("select count(r) from CustomerRefund r " + where, Long.class);
        if (status != null) {
            rows.setParameter("status", status);
            total.setParameter("status", status);
        }
        return new PageImpl<>(
                rows.setFirstResult((int) pageable.getOffset())
                        .setMaxResults(pageable.getPageSize())
                        .getResultList(),
                pageable,
                total.getSingleResult());
    }

    @Override
    public List<CustomerRefund> findByCustomerId(Long userId) {
        return hql(LOADED + "where i.user.id = :userId order by r.id desc", CustomerRefund.class)
                .setParameter("userId", userId)
                .getResultList();
    }

    @Override
    public long countByCustomerIdAndStatus(Long userId, RefundStatus status) {
        return hql(
                        "select count(r) from CustomerRefund r"
                                + " where r.invoice.user.id = :userId and r.status = :status",
                        Long.class)
                .setParameter("userId", userId)
                .setParameter("status", status)
                .getSingleResult();
    }

    @Override
    public boolean existsByBankReference(String bankReference) {
        return hql(
                                "select count(r) from CustomerRefund r"
                                        + " where upper(r.bankReference) = upper(:reference)",
                                Long.class)
                        .setParameter("reference", bankReference)
                        .getSingleResult()
                > 0;
    }

    @Override
    public List<CustomerRefund> findRefundedBetween(LocalDateTime from, LocalDateTime to) {
        return hql(
                        "select r from CustomerRefund r where r.status = :status"
                                + " and r.processedAt >= :from and r.processedAt < :to",
                        CustomerRefund.class)
                .setParameter("status", RefundStatus.REFUNDED)
                .setParameter("from", from)
                .setParameter("to", to)
                .getResultList();
    }
}
