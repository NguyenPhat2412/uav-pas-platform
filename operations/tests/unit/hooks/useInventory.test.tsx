// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {queryKeys} from '@/lib/query';
import {useEquipment, useEquipmentMutations, useInventoryHistory} from '@/hooks/useInventory';

const authState = {
    user: {id: 8} as { id: number } | null,
    perms: new Set<string>(['INVENTORY_VIEW', 'INVENTORY_HISTORY_VIEW']),
};

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: authState.user,
        can: (perm: string) => authState.perms.has(perm),
    }),
}));

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

function createWrapper(client?: QueryClient) {
    const qc = client ?? new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    function Wrapper({children}: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    }
    return {qc, Wrapper};
}

describe('hooks/useInventory', () => {
    beforeEach(() => {
        authState.user = {id: 8};
        authState.perms = new Set(['INVENTORY_VIEW', 'INVENTORY_HISTORY_VIEW']);
    });

    afterEach(cleanup);

    it('gates equipment and history queries on their respective permissions', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('history')) return json({content: [{id: 50, action: 'IN'}]});
            return json({content: [{id: 1, name: 'Pin TB65'}]});
        });
        vi.stubGlobal('fetch', fetchMock);

        authState.perms = new Set(['INVENTORY_VIEW']);
        const {Wrapper: Partial} = createWrapper();
        const {result: partialResult} = renderHook(() => ({
            equipment: useEquipment(0),
            history: useInventoryHistory(0),
        }), {wrapper: Partial});

        await waitFor(() => expect(partialResult.current.equipment.data?.content).toHaveLength(1));
        expect(partialResult.current.history.fetchStatus).toBe('idle');

        authState.perms = new Set(['INVENTORY_VIEW', 'INVENTORY_HISTORY_VIEW']);
        const {Wrapper} = createWrapper();
        const {result} = renderHook(() => ({
            equipment: useEquipment(0),
            history: useInventoryHistory(0),
        }), {wrapper: Wrapper});

        await waitFor(() => {
            expect(result.current.equipment.data?.content).toHaveLength(1);
            expect(result.current.history.data?.content).toHaveLength(1);
        });
    });

    it('invalidates equipment, dashboard, and audit after create and move', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => json({id: 1})));

        const {qc, Wrapper} = createWrapper();
        const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
        const {result} = renderHook(() => useEquipmentMutations(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.create.mutateAsync({name: 'Pin TB65'} as never);
            await result.current.move.mutateAsync({equipmentId: 1, movementType: 'IN', quantity: 2} as never);
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(8, 'equipment')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(8, 'dashboard')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(8, 'audit')});
    });
});
