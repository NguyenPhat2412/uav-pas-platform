// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ProjectSubscriptionWizardDialog} from '@/components/marketplace/booking/ProjectSubscriptionWizardDialog';
import type {MarketplaceListing} from '@/types/marketplace.types';

const pushMock = vi.fn();
const toastSuccessMock = vi.fn();
const createProjectMock = vi.fn();
const createSubMock = vi.fn();
let projectsData: Array<{id: number; name: string; province: string; areaGeoJson?: string}> = [];

vi.mock('next/navigation', () => ({useRouter: () => ({push: pushMock})}));
vi.mock('@/providers/I18nContext', () => ({useI18n: () => ({t: (k: string) => k})}));
vi.mock('@/providers/ToastContext', () => ({toast: {success: (...a: unknown[]) => toastSuccessMock(...a)}}));
vi.mock('@/hooks/useDialogFocusTrap', () => ({useDialogFocusTrap: vi.fn()}));
vi.mock('@/hooks/useCustomerProjects', () => ({
    useCustomerProjects: () => ({data: {content: projectsData}, isLoading: false}),
    useProjectActions: () => ({
        createProject: {mutateAsync: createProjectMock, isPending: false},
        createSubscription: {mutateAsync: createSubMock, isPending: false},
    }),
}));
vi.mock('@/components/marketplace/booking/ProjectSubscriptionStepPanels', () => ({
    ProjectStepPanel: ({onNewNameChange, onModeChange}: {onNewNameChange: (v: string) => void; onModeChange: (m: 'existing' | 'new') => void}) => (
        <div data-testid="step-1">
            <button type="button" onClick={() => onModeChange('new')}>switch-new</button>
            <input aria-label="new-proj" onChange={e => onNewNameChange(e.target.value)} />
        </div>
    ),
    AreaStepPanel: ({onFlightPlanChange}: {onFlightPlanChange: (p: unknown) => void}) => (
        <div data-testid="step-2">
            <button
                type="button"
                onClick={() => onFlightPlanChange({
                    areaType: 'CIRCLE',
                    vertices: [[21.0285, 105.8542]],
                    radiusMeters: 200,
                    altitudeAglMeters: 60,
                })}
            >
                draw-area
            </button>
        </div>
    ),
    ScheduleStepPanel: ({subtotal}: {subtotal: number}) => (
        <div data-testid="step-3">subtotal:{subtotal}</div>
    ),
}));

const listing: MarketplaceListing = {
    id: 10,
    slug: 'lidar-hn',
    title: 'LiDAR',
    listingType: 'FLIGHT_SERVICE',
    missionType: 'AREA_INSPECTION',
    pricingModel: 'PER_HECTARE',
    basePriceVnd: 1_000_000,
    minBookingUnits: 2,
    province: 'Hà Nội',
} as MarketplaceListing;

describe('ProjectSubscriptionWizardDialog', () => {
    afterEach(cleanup);
    beforeEach(() => {
        pushMock.mockClear();
        toastSuccessMock.mockClear();
        createProjectMock.mockReset();
        createSubMock.mockReset();
        projectsData = [{id: 5, name: 'Hanoi Solar', province: 'Hà Nội'}];
    });

    it('walks 3 steps (project -> area guard -> schedule confirm), creates subscription, and routes to first mission', async () => {
        const onClose = vi.fn();
        createSubMock.mockResolvedValueOnce({id: 99, firstMissionId: 777});

        render(<ProjectSubscriptionWizardDialog open={true} listing={listing} initialUnits={3} onClose={onClose} />);
        expect(screen.getByTestId('step-1')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'marketplaceShop.nextStep'}));
        await waitFor(() => expect(screen.getByTestId('step-2')).toBeTruthy());

        // Attempting step 2 -> 3 without area shows alert
        fireEvent.click(screen.getByRole('button', {name: 'marketplaceShop.nextStep'}));
        expect(screen.getByRole('alert').textContent).toBe('marketplaceShop.areaMissing');

        // Draw area -> proceed to step 3 -> confirm
        fireEvent.click(screen.getByText('draw-area'));
        fireEvent.click(screen.getByRole('button', {name: 'marketplaceShop.nextStep'}));
        expect(screen.getByTestId('step-3').textContent).toBe('subtotal:3000000');

        fireEvent.click(screen.getByRole('button', {name: 'marketplaceShop.confirmBooking'}));
        await waitFor(() => expect(createSubMock).toHaveBeenCalledWith(expect.objectContaining({
            projectId: 5,
            payload: expect.objectContaining({listingId: 10, units: 3}),
        })));
        expect(toastSuccessMock).toHaveBeenCalledWith('marketplaceShop.bookingSuccess');
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(pushMock).toHaveBeenCalledWith('/customer/missions/777');
    });
});
