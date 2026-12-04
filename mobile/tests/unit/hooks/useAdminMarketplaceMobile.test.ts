import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {mobileMarketplaceApi} from '@/api/marketplace.api';
import {mobileSettingsService} from '@/api/site-info.api';
import {
    useAdminMarketplaceListings,
    useAdminMarketplaceMutations,
    useAdminMarketplacePayouts,
    useAdminMarketplaceProviders,
    useAdminPlatformSettings,
} from '@/hooks/useAdminMarketplaceMobile';
import {SITE_INFO_QUERY_KEY} from '@/hooks/useSiteInfo';
import {useAuth} from '@/providers/AuthContext';
import {queryKeys} from '@/shared/lib/query';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/marketplace.api', () => ({
    mobileMarketplaceApi: {
        adminProviders: vi.fn(),
        adminListings: vi.fn(),
        adminPayouts: vi.fn(),
        adminModerateProvider: vi.fn(),
        adminModerateListing: vi.fn(),
        adminProcessPayout: vi.fn(),
    },
}));

vi.mock('@/api/site-info.api', () => ({
    mobileSettingsService: {
        listSettings: vi.fn(),
        updateSetting: vi.fn(),
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: vi.fn(),
}));

describe('useAdminMarketplaceMobile hooks', () => {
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

    test('fetches providers, listings, payouts, and platform settings with status filters', async () => {
        vi.mocked(mobileMarketplaceApi.adminProviders).mockResolvedValue({content: [{id: 10}]} as never);
        vi.mocked(mobileMarketplaceApi.adminListings).mockResolvedValue({content: [{id: 20}]} as never);
        vi.mocked(mobileMarketplaceApi.adminPayouts).mockResolvedValue({content: [{id: 30}]} as never);
        vi.mocked(mobileSettingsService.listSettings).mockResolvedValue([{key: 'marketplace.rfq_enabled', value: 'true'}] as never);

        const providers = await renderHook(() => useAdminMarketplaceProviders(''));
        const listings = await renderHook(() => useAdminMarketplaceListings('PENDING_REVIEW'));
        const payouts = await renderHook(() => useAdminMarketplacePayouts('PENDING'));
        const settings = await renderHook(() => useAdminPlatformSettings());

        await waitFor(() => {
            expect(providers.result.current.isSuccess).toBe(true);
            expect(listings.result.current.isSuccess).toBe(true);
            expect(payouts.result.current.isSuccess).toBe(true);
            expect(settings.result.current.isSuccess).toBe(true);
        });

        expect(mobileMarketplaceApi.adminProviders).toHaveBeenCalledWith('', expect.any(AbortSignal));
        expect(mobileMarketplaceApi.adminListings).toHaveBeenCalledWith('PENDING_REVIEW', expect.any(AbortSignal));
        expect(mobileMarketplaceApi.adminPayouts).toHaveBeenCalledWith('PENDING', expect.any(AbortSignal));
    });

    test('useAdminMarketplaceMutations runs moderation/payout/settings updates and invalidates admin-marketplace, marketplace, site-info', async () => {
        vi.mocked(mobileMarketplaceApi.adminModerateProvider).mockResolvedValue({id: 10} as never);
        vi.mocked(mobileMarketplaceApi.adminModerateListing).mockResolvedValue({id: 20} as never);
        vi.mocked(mobileMarketplaceApi.adminProcessPayout).mockResolvedValue({id: 30} as never);
        vi.mocked(mobileSettingsService.updateSetting).mockResolvedValue({key: 'k', value: 'v'} as never);

        const {result, queryClient} = await renderHook(() => useAdminMarketplaceMutations());
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        await act(async () => {
            await result.current.moderateProvider.mutateAsync({id: 10, payload: {status: 'APPROVED'} as never});
            await result.current.moderateListing.mutateAsync({id: 20, payload: {status: 'APPROVED'} as never});
            await result.current.processPayout.mutateAsync({id: 30, payload: {status: 'PAID'} as never});
            await result.current.updateSetting.mutateAsync({key: 'marketplace.rfq_enabled', value: 'false'});
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.feature(1, 'admin-marketplace')});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['marketplace']});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: SITE_INFO_QUERY_KEY});
    });
});
