import type {
    ProviderDocument,
    ProviderDocumentInput,
    ProviderDocumentType,
    ProviderType,
} from '@/types/marketplace.types';

/**
 * Provider (đội bay) KYC dossier rules for the onboarding wizard. Mirrors the backend submit-for-review
 * check; kept identical in customer/ and operations/ (src/forms/provider-kyc.ts).
 */
export type KycFileKind = 'IMAGE' | 'PDF';
export type KycFileError = 'TYPE' | 'SIZE';
export type KycTypeStatus = 'MISSING' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type KycUploadPhase = 'UPLOADING' | 'SAVING';

export const KYC_ACCEPT: Record<KycFileKind, string> = {
    IMAGE: 'image/jpeg,image/png,image/webp',
    PDF: 'application/pdf',
};
export const KYC_MAX_BYTES = 25_000_000;

/** Display order of every document type in the checklist. */
export const KYC_DOC_ORDER: readonly ProviderDocumentType[] = [
    'IDENTITY_CARD',
    'BUSINESS_LICENSE',
    'PILOT_CERTIFICATE',
    'UAV_REGISTRATION',
    'INSURANCE_POLICY',
    'PLATFORM_FEE_AGREEMENT',
    'TAX_SETTLEMENT_DOSSIER',
    'FLIGHT_OPERATION_PERMIT',
];

const REQUIRED_ALL: readonly ProviderDocumentType[] = [
    'IDENTITY_CARD',
    'PILOT_CERTIFICATE',
    'UAV_REGISTRATION',
    'INSURANCE_POLICY',
    'PLATFORM_FEE_AGREEMENT',
];
const REQUIRED_COMPANY_EXTRA: readonly ProviderDocumentType[] = ['BUSINESS_LICENSE', 'TAX_SETTLEMENT_DOSSIER'];

/** Types that carry an official number (CCCD, licences, UAV registration). */
export const KYC_TYPES_WITH_NUMBER: ReadonlySet<ProviderDocumentType> = new Set<ProviderDocumentType>([
    'IDENTITY_CARD',
    'BUSINESS_LICENSE',
    'PILOT_CERTIFICATE',
    'UAV_REGISTRATION',
    'FLIGHT_OPERATION_PERMIT',
]);

export function requiredDocTypes(providerType: ProviderType): ProviderDocumentType[] {
    return KYC_DOC_ORDER.filter(
        code => REQUIRED_ALL.includes(code) || (providerType === 'COMPANY' && REQUIRED_COMPANY_EXTRA.includes(code)),
    );
}

export function optionalDocTypes(providerType: ProviderType): ProviderDocumentType[] {
    const required = requiredDocTypes(providerType);
    return KYC_DOC_ORDER.filter(code => !required.includes(code));
}

export function docTypeStatus(docs: readonly ProviderDocument[]): KycTypeStatus {
    if (docs.some(d => d.status === 'APPROVED')) return 'APPROVED';
    if (docs.some(d => d.status === 'PENDING')) return 'PENDING';
    return docs.length > 0 ? 'REJECTED' : 'MISSING';
}

/** A required type counts once it has any document that was not rejected (same rule as the backend). */
export function kycReadiness(
    providerType: ProviderType,
    documents: readonly ProviderDocument[],
    taxOrIdNumber?: string | null,
) {
    const required = requiredDocTypes(providerType);
    const missing = required.filter(
        code => !documents.some(d => d.documentType === code && d.status !== 'REJECTED'),
    );
    const taxOk = Boolean(taxOrIdNumber?.trim());
    return {
        required,
        missing,
        done: required.length - missing.length,
        total: required.length,
        taxOk,
        canSubmit: taxOk && missing.length === 0,
    };
}

export function validateKycFile(file: File, kind: KycFileKind): KycFileError | null {
    if (!KYC_ACCEPT[kind].split(',').includes(file.type)) return 'TYPE';
    if (file.size > KYC_MAX_BYTES) return 'SIZE';
    return null;
}

export function safeHttpUrl(url?: string | null): string | null {
    return url && /^https?:\/\//i.test(url) ? url : null;
}

export function isImageUrl(url?: string | null): boolean {
    return Boolean(url && /\.(?:png|jpe?g|webp)(?:\?.*)?$/i.test(url));
}

/** Thumbnail only for images: trust the stored contentType, fall back to the link extension for legacy rows. */
export function isImageDocument(doc: Pick<ProviderDocument, 'contentType'>, href: string | null): boolean {
    if (!href) return false;
    return doc.contentType ? doc.contentType.startsWith('image/') : isImageUrl(href);
}

/** Upload → confirm → create the document; frees the stored file if the document cannot be created. */
export async function uploadKycDocument({
    file,
    documentType,
    title,
    documentNumber,
    upload,
    attach,
    discard,
    onPhase,
}: {
    file: File;
    documentType: ProviderDocumentType;
    title: string;
    documentNumber?: string;
    upload: (file: File) => Promise<{mediaId: number}>;
    attach: (input: ProviderDocumentInput) => Promise<unknown>;
    discard?: (mediaId: number) => unknown;
    onPhase?: (phase: KycUploadPhase) => void;
}): Promise<void> {
    onPhase?.('UPLOADING');
    const {mediaId} = await upload(file);
    onPhase?.('SAVING');
    try {
        await attach({
            documentType,
            title,
            documentNumber: documentNumber?.trim() || undefined,
            mediaAssetId: mediaId,
        });
    } catch (err) {
        void Promise.resolve()
            .then(() => discard?.(mediaId))
            .catch(() => undefined);
        throw err;
    }
}
