package com.uav.platform.config;

import com.uav.platform.common.util.AesCryptoRegistry;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;

/**
 * Initializes the shared AES-256-GCM encryption registry from a dedicated
 * {@code app.crypto.aes-secret} (strictly isolated from {@code app.jwt.secret}) with optional
 * {@code app.crypto.aes-legacy-secret} read fallback during key rotation.
 */
@Configuration
public class AesCryptoConfig {

    private static final int MIN_SECRET_LENGTH = 32;

    public AesCryptoConfig(
            @Value("${app.crypto.aes-secret:}") String aesSecret,
            @Value("${app.crypto.aes-legacy-secret:}") String legacySecret,
            @Value("${app.jwt.secret:}") String jwtSecret) {
        String trimmedAes = aesSecret == null ? "" : aesSecret.trim();
        if (trimmedAes.length() < MIN_SECRET_LENGTH) {
            throw new IllegalStateException(
                    "APP_CRYPTO_AES_SECRET must be configured independently (>= 32 chars) and must not fall back to APP_JWT_SECRET.");
        }
        String trimmedJwt = jwtSecret == null ? "" : jwtSecret.trim();
        if (!trimmedJwt.isEmpty() && trimmedAes.equals(trimmedJwt)) {
            throw new IllegalStateException(
                    "APP_CRYPTO_AES_SECRET must be distinct from APP_JWT_SECRET.");
        }
        String trimmedLegacy = legacySecret == null ? "" : legacySecret.trim();
        AesCryptoRegistry.configure(trimmedAes, trimmedLegacy.isEmpty() ? null : trimmedLegacy);
    }
}
