'use client';
import {keepPreviousData, useMutation, useQueries, useQuery} from '@tanstack/react-query';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {queryKeys, type MutationOptions} from '@/lib/query';
import {useOperationMutation} from '@/hooks/useOperationMutation';
import {mediaService} from '@/api/media.api';
import type {MediaUploadOptions} from '@/types/media-upload.types';
import {mediaKeys} from '@/hooks/media-query-keys';

// Signed URLs expire; refresh well before a typical 15-minute validity window.
const SIGNED_URL_STALE_MS = 4 * 60 * 1000;

export function useMedia(page = 0) {
    const {user, can} = useAuth();
    return useQuery({
        queryKey: queryKeys.list(user?.id, 'media', page),
        placeholderData: keepPreviousData,
        queryFn: ({signal}) => mediaService.listMedia(page, signal),
        enabled: can('MEDIA_VIEW')
    });
}

/** Signed download URL of one stored file; nothing is requested while `mediaId` is empty. */
export function useMediaDownloadUrl(mediaId: number | null | undefined) {
    const {user} = useAuth();
    return useQuery({
        queryKey: mediaKeys.downloadUrl(user?.id, mediaId),
        queryFn: ({signal}) => mediaService.downloadUrl(mediaId!, signal),
        enabled: mediaId != null,
        staleTime: SIGNED_URL_STALE_MS,
    });
}

/** Signed download URLs for several files, in the order given. */
export function useMediaDownloadUrls(mediaIds: number[]) {
    const {user} = useAuth();
    return useQueries({
        queries: mediaIds.map(id => ({
            queryKey: mediaKeys.downloadUrl(user?.id, id),
            queryFn: ({signal}: { signal: AbortSignal }) => mediaService.downloadUrl(id, signal),
            staleTime: SIGNED_URL_STALE_MS,
        })),
    });
}

/** A fresh signed URL on demand, e.g. when the user clicks "download". */
export function useMediaDownloadLink(options?: MutationOptions<{ url: string; expiresInSeconds: number }, number>) {
    return useMutation({...options, mutationFn: (mediaId: number) => mediaService.downloadUrl(mediaId)});
}

export type MediaUploadInput = MediaUploadOptions & { file: File };

/** Media library writes; each refreshes the library and the audit trail. */
export function useMediaMutations() {
    const {t} = useI18n();
    return {
        upload: useOperationMutation(({file, ...options}: MediaUploadInput) => {
            const {existing} = options;
            if (existing && (existing.size !== file.size || existing.contentType !== file.type)) throw new Error(t('opsAssets.media.reuploadMismatch'));
            return mediaService.upload(file, options);
        }, ['media', 'audit']),
        confirm: useOperationMutation(mediaService.confirmMedia, ['media', 'audit']),
        remove: useOperationMutation(mediaService.deleteMedia, ['media', 'audit']),
        open: useOperationMutation((id: number) => mediaService.downloadUrl(id), ['audit']),
    };
}
