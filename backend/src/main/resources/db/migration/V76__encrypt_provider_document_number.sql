-- V76: Widen provider_documents.document_number (CCCD/passport numbers) for AES-256-GCM ciphertext at rest.
-- Legacy plaintext rows stay readable: AesStringAttributeConverter returns untagged values as-is.
ALTER TABLE provider_documents
    ALTER COLUMN document_number TYPE VARCHAR(512);
