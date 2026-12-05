package com.uav.platform.config;

import com.uav.platform.common.util.AesCryptoRegistry;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;

/**
 * Initializes the shared AES-256-GCM encryption registry from {@code app.crypto.aes-secret} with
 * optional {@code app.crypto.aes-legacy-secret} read fallback during key rotation. Does not fall
 * back to {@code app.jwt.secret}.
 */
@Configuration
public class AesCryptoConfig {

    private static final int MIN_SECRET_LENGTH = 32;

    public AesCryptoConfig(
            @Value("${app.crypto.aes-secret:}") String aesSecret,
            @Value("${app.crypto.aes-legacy-secret:}") String legacySecret) {
        String trimmedAes = aesSecret == null ? "" : aesSecret.trim();
        if (trimmedAes.length() < MIN_SECRET_LENGTH) {
            throw new IllegalStateException(
                    "APP_CRYPTO_AES_SECRET must be configured (>= 32 characters); falling back to APP_JWT_SECRET is no longer allowed.");
        }
        String trimmedLegacy = legacySecret == null ? "" : legacySecret.trim();
        AesCryptoRegistry.configure(trimmedAes, trimmedLegacy.isEmpty() ? null : trimmedLegacy);
    }
}
