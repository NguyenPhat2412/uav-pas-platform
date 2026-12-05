import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {adminQuickService} from '@/api/admin-quick.api';
import {
    useAdminAirspaceZones,
    useAdminPendingInvoices,
    useAdminQuickMutations,
    useAdminSlaIntelligence,
    useAdminUsers,
} from '@/hooks/useAdminQuickActions';
import {useAuth} from '@/providers/AuthContext';
import {queryKeys} from '@/shared/lib/query';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/admin-quick.api', () => ({
    adminQuickService: {
        slaIntelligence: vi.fn(),
        users: vi.fn(),
        pendingInvoices: vi.fn(),
        airspaceZones: vi.fn(),
        lockUser: vi.fn(),
        unlockUser: vi.fn(),
        confirmInvoicePayment: vi.fn(),
        toggleAirspaceZone: vi.fn(),
        createPreventiveRepairOrder: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useAdminQuickActions hooks', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue({
            user: {id: 1},
            permissionsReady: true,
            can: () => true,
        } as unknown as ReturnType<typeof useAuth>);
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('fetches SLA intelligence, users, pending invoices, and airspace zones with permission checks', async () => {
        vi.mocked(adminQuickService.slaIntelligence).mockResolvedValue({onTimeRate: 0.96} as never);
        vi.mocked(adminQuickService.users).mockResolvedValue({content: [{id: 2}]} as never);
        vi.mocked(adminQuickService.pendingInvoices).mockResolvedValue({content: [{id: 9}]} as never);
        vi.mocked(adminQuickService.airspaceZones).mockResolvedValue([{id: 5}] as never);

        const sla = await renderHook(() => useAdminSlaIntelligence());
        const users = await renderHook(() => useAdminUsers('  pilot '));
        const invoices = await renderHook(() => useAdminPendingInvoices());
        const zones = await renderHook(() => useAdminAirspaceZones());

        await waitFor(() => {
            expect(sla.result.current.isSuccess).toBe(true);
            expect(users.result.current.isSuccess).toBe(true);
            expect(invoices.result.current.isSuccess).toBe(true);
            expect(zones.result.current.isSuccess).toBe(true);
        });
        expect(adminQuickService.users).toHaveBeenCalledWith('  pilot ', expect.any(AbortSignal));
    });

    test('useAdminQuickMutations runs all 5 admin quick mutations and invalidates admin-quick, airspace, customer, fleet', async () => {
        vi.mocked(adminQuickService.lockUser).mockResolvedValue(undefined as never);
        vi.mocked(adminQuickService.unlockUser).mockResolvedValue(undefined as never);
        vi.mocked(adminQuickService.confirmInvoicePayment).mockResolvedValue({id: 9} as never);
        vi.mocked(adminQuickService.toggleAirspaceZone).mockResolvedValue({id: 5} as never);
        vi.mocked(adminQuickService.createPreventiveRepairOrder).mockResolvedValue({id: 100} as never);

        const {result, queryClient} = await renderHook(() => useAdminQuickMutations());
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        await act(async () => {
            await result.current.lockUser.mutateAsync(12);
            await result.current.unlockUser.mutateAsync(12);
            await result.current.confirmPayment.mutateAsync({invoiceId: 9, bankReference: 'VCB-999'});
            await result.current.toggleZone.mutateAsync({zone: {id: 5} as never, active: false});
            await result.current.createPreventiveOrder.mutateAsync({uavId: 3, fields: {title: 'Rotor check'} as never});
        });

        expect(adminQuickService.lockUser).toHaveBeenCalledWith(12);
        expect(adminQuickService.unlockUser).toHaveBeenCalledWith(12);
        expect(adminQuickService.confirmInvoicePayment).toHaveBeenCalledWith(9, 'VCB-999');
        expect(adminQuickService.toggleAirspaceZone).toHaveBeenCalledWith({id: 5}, false);
        expect(adminQuickService.createPreventiveRepairOrder).toHaveBeenCalledWith(3, {title: 'Rotor check'});

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(1, 'admin-quick')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(1, 'airspace')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(1, 'customer')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(1, 'fleet')});
    });
});
