package com.uav.platform.service;

import com.uav.platform.dto.record.PaymentAccountSettings;

import java.util.Optional;

/** Resolves payment settings from system_configurations first, then app.billing.* properties. */
public interface PaymentSettingsService {
    String BANK_BIN = "billing.bank_bin";
    String BANK_NAME = "billing.bank_name";
    String BANK_ACCOUNT_NUMBER = "billing.bank_account_number";
    String BANK_ACCOUNT_NAME = "billing.bank_account_name";
    String VAT_RATE = "billing.vat_rate";
    String PROVIDER_ENABLED = "billing.provider_enabled";
    String IPN_SECRET = "billing.ipn_secret";

    PaymentAccountSettings current();

    /** Present when billing.provider_enabled is explicitly overridden in DB. */
    default Optional<Boolean> providerEnabledOverride() {
        return Optional.empty();
    }

    /** Non-blank when billing.ipn_secret is explicitly overridden in DB. */
    default String ipnSecretOverride() {
        return null;
    }
}
