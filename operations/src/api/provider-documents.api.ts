import {apiClient, API_ROUTES, uploadPresignedBinary} from '@/lib/api';

/**
 * Shared 3-step private KYC document upload (presigned PUT -> confirm) and fresh signed download
 * URL lookup shared between the Customer and Operations web portals.
 */
export async function uploadProviderDocumentFile(file: File): Promise<{mediaId: number}> {
    const mime = file.type || 'application/octet-stream';
    const signed = await apiClient.post<{mediaId: number; url: string}>(
        API_ROUTES.marketplace.providerDocumentUploadUrl,
        {
            originalName: file.name,
            contentType: mime,
            size: file.size,
            type: mime === 'application/pdf' ? 'DOCUMENT' : 'IMAGE',
        },
    );
    await uploadPresignedBinary(signed.url, file, mime);
    await apiClient.post(API_ROUTES.marketplace.providerDocumentUploadConfirm(signed.mediaId));
    return {mediaId: signed.mediaId};
}

export function getProviderDocumentDownloadUrl(id: number): Promise<{mediaId: number; url: string}> {
    return apiClient.get<{mediaId: number; url: string}>(
        API_ROUTES.marketplace.providerDocumentDownloadUrl(id),
    );
}

export function discardProviderDocumentUpload(mediaId: number): Promise<void> {
    return apiClient.delete<void>(
        API_ROUTES.marketplace.providerDocumentUploadByMediaId(mediaId),
    );
}
