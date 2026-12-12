import {apiClient, API_ROUTES, readLocalBlob, uploadToSignedUrl} from '@/lib/api/client';
import type {MediaAsset} from '@/shared/types/resources';
import type {MediaRole, MissionMedia, SignedMediaUrl} from '@/shared/types/mission.types';

/** A photo or document picked on the phone, ready to upload. */
export interface LocalFile {
    uri: string;
    name: string;
    contentType: string;
    size: number;
}

export const mediaService = {
    downloadUrl: (id: number) => apiClient.get<{ url: string; expiresInSeconds: number }>(API_ROUTES.media.downloadUrl(id)),
    /**
     * Presigned mission upload: requests a signed URL linked to the mission, PUTs the local asset, confirms it,
     * and attaches it under `mediaRole` ('INPUT' for customers, 'OUTPUT' | 'DOCUMENT' | 'FLIGHT_DATA' in the field).
     */
    uploadToMission: async (missionId: number, file: LocalFile, mediaRole: MediaRole = 'INPUT') => {
        const preBlob = file.size > 0 ? null : await readLocalBlob(file.uri);
        const exactSize = preBlob && preBlob.size > 0 ? preBlob.size : file.size;
        const signed = await apiClient.post<SignedMediaUrl>(API_ROUTES.missions.mediaUploadUrl(missionId), {
            originalName: file.name, contentType: file.contentType, size: exactSize,
            type: file.contentType.startsWith('video/') ? 'VIDEO' : file.contentType.startsWith('image/') ? 'IMAGE' : 'DOCUMENT',
        });
        await uploadToSignedUrl(signed.url, preBlob ?? file.uri, file.contentType);
        await apiClient.post<MediaAsset>(API_ROUTES.missions.mediaConfirm(missionId, signed.mediaId));
        return apiClient.post<MissionMedia>(API_ROUTES.missions.media(missionId), {mediaId: signed.mediaId, mediaRole});
    },
};
