import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {projectsService} from '@/api/projects.api';
import {
    useProjectDetail,
    useProjectList,
    useProjectMutations,
    useProjectSubscriptions,
} from '@/hooks/useProjects';
import {useAuth} from '@/providers/AuthContext';
import {projectKeys} from '@/shared/hooks/project-query-keys';
import {queryKeys} from '@/shared/lib/query';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/projects.api', () => ({
    projectsService: {
        list: vi.fn(),
        detail: vi.fn(),
        listSubscriptions: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        remove: vi.fn(),
        createSubscription: vi.fn(),
        updateSubscription: vi.fn(),
        cancelSubscription: vi.fn(),
    },
}));

vi.mock('@/hooks/useOrders', () => ({
    useOrderRealtimeSync: vi.fn(),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useProjects hooks', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 33},
            status: 'signed-in',
        } as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('fetches project list, detail, and subscriptions with ID/auth guards', async () => {
        vi.mocked(projectsService.list).mockResolvedValue({content: [{id: 7}]} as never);
        vi.mocked(projectsService.detail).mockResolvedValue({id: 7, name: 'Delta Rice'} as never);
        vi.mocked(projectsService.listSubscriptions).mockResolvedValue({content: [{id: 55}]} as never);

        const list = await renderHook(() => useProjectList('delta', 1));
        await waitFor(() => expect(list.result.current.isSuccess).toBe(true));
        expect(projectsService.list).toHaveBeenCalledWith(1, 'delta', expect.any(AbortSignal));

        const invalidDetail = await renderHook(() => useProjectDetail(0));
        expect(invalidDetail.result.current.fetchStatus).toBe('idle');

        const detail = await renderHook(() => useProjectDetail(7));
        await waitFor(() => expect(detail.result.current.data).toEqual({id: 7, name: 'Delta Rice'}));

        const subs = await renderHook(() => useProjectSubscriptions(7));
        await waitFor(() => expect(subs.result.current.isSuccess).toBe(true));
        expect(projectsService.listSubscriptions).toHaveBeenCalledWith(7, 0, expect.any(AbortSignal));
    });

    test('useProjectMutations runs all 6 CRUD/subscription mutations and invalidates projects, orders, customer', async () => {
        vi.mocked(projectsService.create).mockResolvedValue({id: 8} as never);
        vi.mocked(projectsService.update).mockResolvedValue({id: 8} as never);
        vi.mocked(projectsService.remove).mockResolvedValue(undefined as never);
        vi.mocked(projectsService.createSubscription).mockResolvedValue({id: 60} as never);
        vi.mocked(projectsService.updateSubscription).mockResolvedValue({id: 60} as never);
        vi.mocked(projectsService.cancelSubscription).mockResolvedValue({id: 60} as never);

        const {result, queryClient} = await renderHook(() => useProjectMutations());
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        await act(async () => {
            await result.current.createProject.mutateAsync({name: 'North Farm'} as never);
            await result.current.updateProject.mutateAsync({id: 8, payload: {name: 'North Farm 2'}});
            await result.current.deleteProject.mutateAsync(8);
            await result.current.createSubscription.mutateAsync({projectId: 7, payload: {frequency: 'WEEKLY'} as never});
            await result.current.updateSubscription.mutateAsync({projectId: 7, subId: 60, payload: {paused: true} as never});
            await result.current.cancelSubscription.mutateAsync({projectId: 7, subId: 60});
        });

        expect(projectsService.create).toHaveBeenCalledTimes(1);
        expect(projectsService.update).toHaveBeenCalledWith(8, {name: 'North Farm 2'});
        expect(projectsService.remove).toHaveBeenCalledWith(8);
        expect(projectsService.createSubscription).toHaveBeenCalledWith(7, {frequency: 'WEEKLY'});
        expect(projectsService.updateSubscription).toHaveBeenCalledWith(7, 60, {paused: true});
        expect(projectsService.cancelSubscription).toHaveBeenCalledWith(7, 60);

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: projectKeys.all(33)});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(33, 'orders')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(33, 'customer')});
    });
});
