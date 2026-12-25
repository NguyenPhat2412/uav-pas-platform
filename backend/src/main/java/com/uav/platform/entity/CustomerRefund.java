package com.uav.platform.entity;

import com.uav.platform.common.entity.BaseEntity;
import com.uav.platform.common.util.AesStringAttributeConverter;
import com.uav.platform.enums.RefundStatus;

import jakarta.persistence.*;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * What the platform owes a customer for a paid order that did not happen. The bank account is
 * copied from the saved one, so deleting that later does not lose where the money goes.
 */
@Entity
@Table(name = "customer_refunds")
@Getter
@Setter
@NoArgsConstructor
public class CustomerRefund extends BaseEntity {

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "invoice_id", nullable = false, unique = true)
    private Invoice invoice;

    @Column(name = "amount_vnd", nullable = false, precision = 14, scale = 2)
    private BigDecimal amountVnd;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private RefundStatus status = RefundStatus.PENDING;

    @Column(length = 500)
    private String reason;

    @Column(name = "bank_name", length = 120)
    private String bankName;

    @Convert(converter = AesStringAttributeConverter.class)
    @Column(name = "bank_account_number", length = 512)
    private String bankAccountNumber;

    @Column(name = "bank_account_holder", length = 120)
    private String bankAccountHolder;

    /** Bank transaction code of the transfer back to the customer. */
    @Column(name = "bank_reference", length = 100)
    private String bankReference;

    @Column(name = "admin_note", length = 500)
    private String adminNote;

    @Column(name = "processed_by", length = 100)
    private String processedBy;

    @Column(name = "processed_at")
    private LocalDateTime processedAt;
}
