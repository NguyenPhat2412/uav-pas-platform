package com.uav.platform.common.util;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/**
 * Holds the process-wide AES-256-GCM cipher configured from Spring properties so Hibernate
 * {@code @Converter} instances and document storage components share one consistent encryption key,
 * with optional read-only legacy key fallback for zero-downtime key rotation. There is no built-in
 * key: using the registry before {@code AesCryptoConfig} runs fails instead of encrypting with a
 * key anyone can read in the source.
 */
public final class AesCryptoRegistry {

    private static volatile AesGcmCipher current;
    private static volatile AesGcmCipher legacy;

    private AesCryptoRegistry() {}

    public static void configure(String rawSecret) {
        configure(rawSecret, null);
    }

    public static void configure(String rawSecret, String legacySecret) {
        if (rawSecret == null || rawSecret.isBlank()) {
            throw new IllegalArgumentException("AES secret must not be blank");
        }
        current = new AesGcmCipher(deriveKey256(rawSecret));
        legacy =
                (legacySecret != null && !legacySecret.isBlank() && !legacySecret.equals(rawSecret))
                        ? new AesGcmCipher(deriveKey256(legacySecret))
                        : null;
    }

    public static AesGcmCipher currentCipher() {
        AesGcmCipher cipher = current;
        if (cipher == null) {
            throw new IllegalStateException(
                    "AES key not configured yet: AesCryptoConfig must run before any encryption");
        }
        return cipher;
    }

    public static String decryptTagged(String dbData) throws GeneralSecurityException {
        try {
            return currentCipher().decryptTagged(dbData);
        } catch (GeneralSecurityException primaryEx) {
            AesGcmCipher fallback = legacy;
            if (fallback != null) {
                return fallback.decryptTagged(dbData);
            }
            throw primaryEx;
        }
    }

    public static byte[] deriveKey256(String secret) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return digest.digest(secret.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }
}
