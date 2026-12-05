import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {mobileSettingsService} from '@/api/site-info.api';
import {SITE_INFO_QUERY_KEY, useSiteInfo} from '@/hooks/useSiteInfo';
import {act, cleanupHooks, renderHook, waitFor} from './_helpers/renderHook';

vi.mock('@/api/site-info.api', () => ({
    mobileSettingsService: {
        publicSiteInfo: vi.fn(),
    },
}));

describe('useSiteInfo', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(async () => {
        await cleanupHooks();
    });

    test('fetches and parses public site info and supports refetch', async () => {
        vi.mocked(mobileSettingsService.publicSiteInfo)
            .mockResolvedValueOnce({
                dispatchHotline: '1900-1234',
                zaloPhone: '0900123456',
                email: 'ops@uav.local',
                address: 'HCMC',
                settings: {
                    'marketplace.platform_fee_rate': '0.15',
                    'marketplace.rfq_enabled': 'true',
                    'marketplace.require_escrow_before_start': 'true',
                    'billing.invoice_due_days': '14',
                },
            })
            .mockResolvedValueOnce({
                dispatchHotline: '1900-9999',
                settings: {
                    'marketplace.rfq_enabled': 'false',
                },
            });

        const {result, queryClient} = await renderHook(() => useSiteInfo());

        await waitFor(() => {
            expect(result.current.loaded).toBe(true);
        });

        expect(result.current.dispatchHotline).toBe('1900-1234');
        expect(result.current.email).toBe('ops@uav.local');
        expect(result.current.platformFeeRate).toBe(0.15);
        expect(result.current.rfqEnabled).toBe(true);
        expect(result.current.requireEscrowBeforeStart).toBe(true);
        expect(result.current.invoiceDueDays).toBe(14);
        expect(queryClient.getQueryData(SITE_INFO_QUERY_KEY)).toMatchObject({dispatchHotline: '1900-1234'});

        await act(async () => {
            result.current.refetch();
        });

        await waitFor(() => {
            expect(result.current.dispatchHotline).toBe('1900-9999');
            expect(result.current.rfqEnabled).toBe(false);
        });
        expect(mobileSettingsService.publicSiteInfo).toHaveBeenCalledTimes(2);
    });
});
