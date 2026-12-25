package com.uav.platform.entity;

import com.uav.platform.common.entity.BaseEntity;
import com.uav.platform.common.util.AesStringAttributeConverter;

import jakarta.persistence.*;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A bank account a customer saved to receive refunds. */
@Entity
@Table(name = "user_bank_accounts")
@Getter
@Setter
@NoArgsConstructor
public class UserBankAccount extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private AppUser user;

    @Column(name = "bank_name", nullable = false, length = 120)
    private String bankName;

    @Convert(converter = AesStringAttributeConverter.class)
    @Column(name = "account_number", nullable = false, length = 512)
    private String accountNumber;

    @Column(name = "account_holder", nullable = false, length = 120)
    private String accountHolder;

    @Column(name = "is_default", nullable = false)
    private boolean defaultAccount;
}
