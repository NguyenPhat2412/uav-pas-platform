// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ListingBookingCalculator} from '@/components/marketplace/catalog/ListingBookingCalculator';
import type {MarketplaceListing} from '@/types/marketplace.types';

const openAuthModalMock = vi.fn();
const trackAbEventMock = vi.fn();
let currentUser: {id: number} | null = null;
let abVariant: 'control' | 'treatment' = 'treatment';

vi.mock('next/link', () => ({
    default: ({href, children, onClick, className}: {href: string; children: ReactNode; onClick?: () => void; className?: string}) => (
        <a href={href} onClick={onClick} className={className}>{children}</a>
    ),
}));
vi.mock('@/components/auth/modal/AuthModalPopup', () => ({
    openAuthModal: (...args: unknown[]) => openAuthModalMock(...args),
}));
vi.mock('@/hooks/useSiteInfo', () => ({
    useSiteInfo: () => ({invoiceDueDays: 7, rfqEnabled: true}),
}));
vi.mock('@/lib/experiments/ab-experiments', () => ({
    useAbExperiment: () => abVariant,
    trackAbEvent: (...args: unknown[]) => trackAbEventMock(...args),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: currentUser}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k), locale: 'vi'}),
}));

const listing: MarketplaceListing = {
    id: 1,
    slug: 'khao-sat-lidar',
    title: 'Khảo sát LiDAR 3D',
    listingType: 'FLIGHT_SERVICE',
    missionType: 'AREA_INSPECTION',
    pricingModel: 'PER_HECTARE',
    basePriceVnd: 1_500_000,
    minBookingUnits: 2,
    securityDepositVnd: 500_000,
    province: 'Hà Nội',
    onSiteSlaHours: 24,
    deliverySlaHours: 48,
} as MarketplaceListing;

describe('ListingBookingCalculator', () => {
    afterEach(cleanup);
    beforeEach(() => {
        openAuthModalMock.mockClear();
        trackAbEventMock.mockClear();
        currentUser = null;
        abVariant = 'treatment';
    });

    it('calculates subtotal + deposit with minBookingUnits floor, updates on presets/input, and opens in-place auth modal for anonymous treatment', () => {
        render(<ListingBookingCalculator listing={listing} />);
        // Initial: minUnits=2 -> subtotal=3.000.000, deposit=500.000, total=3.500.000
        expect(screen.getByText(/3\.500\.000/)).toBeTruthy();

        // Click 2x preset (4 ha -> subtotal 6.000.000, total 6.500.000)
        fireEvent.click(screen.getByRole('button', {name: /4 publicSite\.catalog\.unitHectare/}));
        expect(screen.getByText(/6\.500\.000/)).toBeTruthy();

        // Typing below minUnits still enforces minimum floor (2 ha -> 3.500.000)
        const input = screen.getByRole('spinbutton');
        fireEvent.change(input, {target: {value: '0.5'}});
        expect(screen.getByText(/3\.500\.000/)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /marketplaceShop\.subscribeForProject/}));
        expect(openAuthModalMock).toHaveBeenCalledWith(
            'login',
            '/customer/services/khao-sat-lidar?subscribe=1&units=2',
            expect.objectContaining({escrowDays: 7}),
        );
        expect(trackAbEventMock).toHaveBeenCalledWith(
            'in_place_booking_auth',
            'treatment',
            'click_subscribe_cta',
            {slug: 'khao-sat-lidar', units: 2},
        );
    });

    it('renders direct Link for authenticated customers instead of opening auth modal', () => {
        currentUser = {id: 7};
        render(<ListingBookingCalculator listing={{...listing, pricingModel: 'PER_DAY', securityDepositVnd: 0}} />);
        const link = screen.getByRole('link', {name: /marketplaceShop\.subscribeForProject/});
        expect(link.getAttribute('href')).toBe('/customer/services/khao-sat-lidar?subscribe=1&units=2');
        fireEvent.click(link);
        expect(openAuthModalMock).not.toHaveBeenCalled();
    });
});
