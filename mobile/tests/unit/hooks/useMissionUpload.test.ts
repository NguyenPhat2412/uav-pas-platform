import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {mediaService, type LocalFile} from '@/api/media.api';
import {useMediaDownload, useMissionUpload} from '@/hooks/useMissionUpload';
import {useAuth} from '@/providers/AuthContext';
import type {MissionMedia} from '@/shared/types/mission.types';
import {cleanupHooks, renderHook} from './_helpers/renderHook';

vi.mock('@/api/media.api', () => ({
    mediaService: {
        uploadToMission: vi.fn(),
        downloadUrl: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useMissionUpload & useMediaDownload', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue({user: {id: 9}} as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('useMissionUpload supports bare LocalFile and explicit role payload and invalidates customer/operations caches', async () => {
        const uploaded = {id: 501} as unknown as MissionMedia;
        vi.mocked(mediaService.uploadToMission).mockResolvedValue(uploaded);

        const {result, queryClient} = await renderHook(() => useMissionUpload(77, 'OUTPUT'));
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
        const file: LocalFile = {uri: 'file:///photo.jpg', name: 'photo.jpg', contentType: 'image/jpeg', size: 2048};

        await result.current.mutateAsync(file);
        expect(mediaService.uploadToMission).toHaveBeenCalledWith(77, file, 'OUTPUT');

        await result.current.mutateAsync({file, mediaRole: 'DOCUMENT'});
        expect(mediaService.uploadToMission).toHaveBeenCalledWith(77, file, 'DOCUMENT');

        await result.current.mutateAsync({file});
        expect(mediaService.uploadToMission).toHaveBeenCalledWith(77, file, 'OUTPUT');

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['session', 9, 'customer', 'mission', 77, 'media']});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['session', 9, 'operations', 'mission', 77]});
    });

    test('useMediaDownload resolves signed download URL for mediaId', async () => {
        vi.mocked(mediaService.downloadUrl).mockResolvedValue({url: 'https://cdn.example/f.pdf'} as unknown as Awaited<ReturnType<typeof mediaService.downloadUrl>>);
        const {result} = await renderHook(() => useMediaDownload());

        const res = await result.current.mutateAsync(321);
        expect(res).toEqual({url: 'https://cdn.example/f.pdf'});
        expect(mediaService.downloadUrl).toHaveBeenCalledWith(321);
    });
});
