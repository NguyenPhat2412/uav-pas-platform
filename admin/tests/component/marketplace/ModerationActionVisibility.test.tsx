// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {ListingModerationRow} from '@/components/marketplace/ListingModerationRow';
import {ProviderModerationRow} from '@/components/marketplace/ProviderModerationRow';
import type {
    AdminMarketplaceListing,
    AdminProviderProfile,
    ListingModerationStatus,
    ProviderVerificationStatus,
} from '@/types/marketplace.types';

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (key: string) => key, formatDate: (v: string) => v}),
}));

const L = 'adminCommerce.marketplace.listings.';
const P = 'adminCommerce.marketplace.providers.';

function buttonKeys(prefix: string) {
    return screen.queryAllByRole('button')
        .map(b => b.textContent ?? '')
        .filter(text => text.startsWith(prefix) && !text.endsWith('inspectBtn') && !text.endsWith('viewDocs'))
        .map(text => text.slice(prefix.length));
}

function renderListing(status: ListingModerationStatus, extra: {isFeatured?: boolean; error?: string} = {}) {
    const onModerate = vi.fn();
    render(
        <ListingModerationRow
            item={{id: 1, title: 'Gói phun', moderationStatus: status, featured: false, listingType: 'SERVICE', pricingModel: 'PER_HECTARE', basePriceVnd: 1, bookingCount: 0} as unknown as AdminMarketplaceListing}
            noteValue=""
            isFeatured={extra.isFeatured ?? false}
            canModerate
            isPending={false}
            error={extra.error}
            onNoteChange={vi.fn()}
            onFeaturedChange={vi.fn()}
            onInspect={vi.fn()}
            onModerate={onModerate}
        />,
    );
    return onModerate;
}

function renderProvider(status: ProviderVerificationStatus, error?: string) {
    const onModerate = vi.fn();
    render(
        <ProviderModerationRow
            provider={{id: 2, displayName: 'SkyFarm', providerType: 'COMPANY', verificationStatus: status, documents: []} as unknown as AdminProviderProfile}
            defaultFeePct="10.0"
            noteValue=""
            feeValue=""
            canModerate
            isPending={false}
            error={error}
            onNoteChange={vi.fn()}
            onFeeChange={vi.fn()}
            onInspect={vi.fn()}
            onOpenDoc={vi.fn()}
            onModerate={onModerate}
        />,
    );
    return onModerate;
}

describe('listing moderation actions follow the backend transition whitelist', () => {
    afterEach(cleanup);

    it.each([
        ['PENDING_REVIEW', ['publishBtn', 'rejectBtn']],
        ['PUBLISHED', ['saveFeaturedBtn', 'pauseBtn', 'rejectBtn']],
        ['PAUSED', ['reopenBtn', 'rejectBtn']],
        ['REJECTED', []],
        ['DRAFT', []],
    ] as const)('%s → %j', (status, expected) => {
        renderListing(status);
        expect(buttonKeys(L)).toEqual(expected);
        expect(screen.queryByText(`${L}awaitingResubmit`) !== null).toBe(expected.length === 0);
    });

    it('PUBLISHED re-sends PUBLISHED only once featured actually changed, and shows the backend error inline', () => {
        cleanup();
        renderListing('PUBLISHED');
        expect((screen.getByRole('button', {name: `${L}saveFeaturedBtn`}) as HTMLButtonElement).disabled).toBe(true);
        cleanup();

        const onModerate = renderListing('PUBLISHED', {isFeatured: true, error: 'Không thể chuyển tin đăng'});
        fireEvent.click(screen.getByRole('button', {name: `${L}saveFeaturedBtn`}));
        expect(onModerate).toHaveBeenCalledWith('PUBLISHED');
        expect(screen.getByRole('alert').textContent).toBe('Không thể chuyển tin đăng');
    });

    it('PAUSED "reopen" publishes again', () => {
        const onModerate = renderListing('PAUSED');
        fireEvent.click(screen.getByRole('button', {name: `${L}reopenBtn`}));
        expect(onModerate).toHaveBeenCalledWith('PUBLISHED');
    });
});

describe('provider moderation actions follow the backend transition whitelist', () => {
    afterEach(cleanup);

    it.each([
        ['PENDING_REVIEW', ['approveBtn', 'rejectBtn']],
        ['VERIFIED', ['rejectBtn', 'suspendBtn']],
        ['SUSPENDED', ['unsuspendBtn', 'rejectBtn']],
        ['DRAFT', []],
        ['REJECTED', ['approveBtn', 'rejectBtn']],
    ] as const)('%s → %j', (status, expected) => {
        renderProvider(status);
        expect(buttonKeys(P)).toEqual(expected);
        expect(screen.queryByText(`${P}awaitingResubmit`) !== null).toBe(expected.length === 0);
    });

    it('SUSPENDED unlock sends VERIFIED; backend 409 shows inline', () => {
        const onModerate = renderProvider('SUSPENDED', 'Vui lòng duyệt từng hồ sơ pháp lý bắt buộc');
        fireEvent.click(screen.getByRole('button', {name: `${P}unsuspendBtn`}));
        expect(onModerate).toHaveBeenCalledWith('VERIFIED');
        expect(screen.getByRole('alert').textContent).toContain('hồ sơ pháp lý');
    });
});
