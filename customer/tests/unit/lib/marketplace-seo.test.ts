import {afterEach, describe, expect, it, vi} from 'vitest';
import {marketplaceApi} from '@/api/marketplace.api';
import {services} from '@/content/marketing/site-content';
import {buildPublicServiceMetadata} from '@/lib/marketplace-seo';

describe('buildPublicServiceMetadata', () => {
    afterEach(() => vi.restoreAllMocks());

    it('returns static marketing service metadata when slug matches a static service', async () => {
        const slug = services[0].slug;
        const meta = await buildPublicServiceMetadata(slug);
        expect(String(meta.title)).toContain('Dịch vụ:');
        expect(meta.alternates?.canonical).toContain(`/services/${slug}`);
    });

    it('fetches live marketplace listing metadata and falls back gracefully on API failure', async () => {
        vi.spyOn(marketplaceApi, 'getPublicListingBySlug').mockResolvedValueOnce({
            listing: {
                id: 1,
                slug: 'lidar-hn',
                title: 'Bay LiDAR Hà Nội',
                summary: 'Khảo sát địa hình',
                province: 'Hà Nội',
                basePriceVnd: 2_500_000,
                pricingModel: 'PER_HECTARE',
                listingType: 'FLIGHT_SERVICE',
                missionType: 'AREA_INSPECTION',
            },
        } as never);
        const live = await buildPublicServiceMetadata('lidar-hn');
        expect(String(live.title)).toContain('Bay LiDAR Hà Nội');

        vi.spyOn(marketplaceApi, 'getPublicListingBySlug').mockRejectedValueOnce(new Error('offline'));
        const fallback = await buildPublicServiceMetadata('missing-slug');
        expect(String(fallback.title)).toContain('Chi tiết Gói dịch vụ');
    });
});
