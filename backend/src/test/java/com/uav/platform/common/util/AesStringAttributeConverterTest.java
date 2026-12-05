package com.uav.platform.common.util;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Encrypted PII columns: what is written to the database and what comes back. */
class AesStringAttributeConverterTest {

    private static final String SECRET = "unit-test-aes-secret-at-least-32-characters";
    private final AesStringAttributeConverter converter = new AesStringAttributeConverter();

    @BeforeEach
    void configureKey() {
        AesCryptoRegistry.configure(SECRET);
    }

    @Test
    void textThatLooksLikeCiphertextIsStillEncryptedAndReadsBackUnchanged() {
        // A provider typing this as their bank account holder used to be stored as plaintext and
        // then crash every read of their profile.
        String typed = AesGcmCipher.TEXT_PREFIX + "abc";

        String stored = converter.convertToDatabaseColumn(typed);

        assertNotEquals(typed, stored);
        assertTrue(AesGcmCipher.isEncryptedText(stored));
        assertEquals(typed, converter.convertToEntityAttribute(stored));
    }

    @Test
    void legacyPlaintextRowWithThePrefixIsReadAsIsInsteadOfFailingTheLoad() {
        String legacyRow = AesGcmCipher.TEXT_PREFIX + "abc";

        assertEquals(legacyRow, converter.convertToEntityAttribute(legacyRow));
    }

    @Test
    void ciphertextFromAnotherKeyStillFailsLoudly() {
        String stored = converter.convertToDatabaseColumn("0011001234567");
        AesCryptoRegistry.configure("a-different-secret-also-32-characters-long");

        assertThrows(IllegalStateException.class, () -> converter.convertToEntityAttribute(stored));
    }

    @Test
    void blankSecretIsRefusedInsteadOfFallingBackToABuiltInKey() {
        assertThrows(IllegalArgumentException.class, () -> AesCryptoRegistry.configure(" "));
        assertThrows(IllegalArgumentException.class, () -> AesCryptoRegistry.configure(null));
    }
}
