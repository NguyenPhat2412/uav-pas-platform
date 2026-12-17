// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {MarketplaceListing, MarketplaceListingUpsertInput} from '@/types/marketplace.types';
import type {UavService} from '@/types/mission.types';

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode; [k: string]: unknown}) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({locale: 'vi', t: (k: string) => k}),
}));

vi.mock('@/hooks/useSiteInfo', () => ({
    useSiteInfo: () => ({defaultServiceRadiusKm: 50}),
}));

vi.mock('@/components/marketplace/provider/ProviderStudioShell', () => ({
    ProviderStudioShell: ({children}: {children: React.ReactNode}) => <div>{children}</div>,
}));

vi.mock('@/components/marketplace/provider/IllustrativeDisclaimer', () => ({
    IllustrativeFooterNote: () => <div data-testid="footer-note" />,
}));

vi.mock('@/components/marketplace/provider/ProviderListingEditorForm', () => ({
    ProviderListingEditorForm: (props: {
        editingId: number | 'new' | 'template';
        form: MarketplaceListingUpsertInput;
        errorMessage?: string;
        onFormChange: (next: MarketplaceListingUpsertInput) => void;
        onCancel: () => void;
        onSave: (submit: boolean) => void;
    }) => (
        <div data-testid="listing-editor" data-editing={String(props.editingId)}>
            {props.errorMessage && <div role="alert">{props.errorMessage}</div>}
            <button type="button" onClick={() => props.onFormChange({...props.form, title: ''})}>clear-title</button>
            <button type="button" onClick={() => props.onFormChange({...props.form, title: 'Valid Title', province: 'Đà Nẵng', coverImageUrl: 'ftp://bad.url'})}>set-bad-url</button>
            <button type="button" onClick={() => props.onFormChange({...props.form, title: 'Valid Title', province: 'Đà Nẵng', coverImageUrl: '/api/v1/public/marketplace/covers/9', summary: 'Sum', equipmentSpecs: 'Spec', deliverablesSummary: 'Deliv'})}>set-valid-form</button>
            <button type="button" onClick={() => props.onSave(true)}>save-submit</button>
            <button type="button" onClick={() => props.onSave(false)}>save-draft</button>
            <button type="button" onClick={props.onCancel}>cancel-editor</button>
        </div>
    ),
}));

vi.mock('@/components/marketplace/provider/ProviderListingGrid', () => ({
    ProviderListingGrid: ({listings, headerActions, onEdit, onTogglePause, onDelete}: {
        listings: MarketplaceListing[];
        headerActions?: React.ReactNode;
        onEdit: (item: MarketplaceListing) => void;
        onTogglePause: (id: number) => void;
        onDelete: (id: number) => void;
    }) => (
        <div data-testid="listing-grid">
            <div>{headerActions}</div>
            {listings.map(item => (
                <div key={item.id}>
                    <button type="button" onClick={() => onEdit(item)}>edit-{item.id}</button>
                    <button type="button" onClick={() => onTogglePause(item.id)}>pause-{item.id}</button>
                    <button type="button" onClick={() => onDelete(item.id)}>delete-{item.id}</button>
                </div>
            ))}
        </div>
    ),
}));

const state = {
    profileQuery: {data: {id: 1, province: '', serviceRadiusKm: undefined} as unknown, isLoading: false},
    templatesQuery: {data: [] as UavService[]},
    listingsQuery: {data: [] as MarketplaceListing[], isLoading: false, isError: false, error: null as unknown, refetch: vi.fn()},
    createListing: {mutateAsync: vi.fn(), isPending: false},
    createFromTemplate: {mutateAsync: vi.fn(), isPending: false},
    updateListing: {mutateAsync: vi.fn(), isPending: false},
    togglePause: {mutate: vi.fn(), isError: false, error: null as unknown},
    deleteListing: {mutate: vi.fn(), isError: false, error: null as unknown},
};

vi.mock('@/hooks/useMarketplace', () => ({
    useMyProviderProfile: () => state.profileQuery,
    useServiceTemplates: () => state.templatesQuery,
    useMyProviderListings: () => state.listingsQuery,
    useProviderListingActions: () => ({
        createListing: state.createListing,
        createFromTemplate: state.createFromTemplate,
        updateListing: state.updateListing,
        togglePause: state.togglePause,
        deleteListing: state.deleteListing,
    }),
}));

import {ProviderListingsView} from '@/components/marketplace/provider/ProviderListingsView';

const sparseListing: MarketplaceListing = {
    id: 77,
    categoryServiceId: null as unknown as number,
    title: 'Sparse Listing',
    summary: null as unknown as string,
    description: null as unknown as string,
    listingType: 'SERVICE_PACKAGE',
    missionType: 'AREA_INSPECTION',
    pricingModel: 'PER_HECTARE',
    basePriceVnd: 1000000,
    minBookingUnits: 0,
    securityDepositVnd: 0,
    province: 'Hà Nội',
    serviceRadiusKm: 30,
    equipmentSpecs: null as unknown as string,
    deliverablesSummary: null as unknown as string,
    onSiteSlaHours: null as unknown as number,
    deliverySlaHours: null as unknown as number,
    coverImageUrl: null as unknown as string,
} as MarketplaceListing;

const fullListing: MarketplaceListing = {
    ...sparseListing,
    id: 78,
    categoryServiceId: 5,
    title: 'Full Listing',
    summary: 'Summary text',
    description: 'Desc text',
    minBookingUnits: 2,
    securityDepositVnd: 500000,
    equipmentSpecs: 'M300 RTK',
    deliverablesSummary: 'GeoTIFF',
    onSiteSlaHours: 12,
    deliverySlaHours: 24,
    coverImageUrl: 'https://cdn.example/c.jpg',
};

describe('ProviderListingsView branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.profileQuery = {data: {id: 1, province: '', serviceRadiusKm: undefined}, isLoading: false};
        state.templatesQuery = {data: []};
        state.listingsQuery = {data: [sparseListing, fullListing], isLoading: false, isError: false, error: null, refetch: vi.fn()};
        state.createListing = {mutateAsync: vi.fn().mockResolvedValue({}), isPending: false};
        state.createFromTemplate = {mutateAsync: vi.fn().mockResolvedValue({}), isPending: false};
        state.updateListing = {mutateAsync: vi.fn().mockResolvedValue({}), isPending: false};
        state.togglePause = {mutate: vi.fn(), isError: false, error: null};
        state.deleteListing = {mutate: vi.fn(), isError: false, error: null};
    });

    afterEach(() => cleanup());

    it('renders listings error view and retries refetch', () => {
        state.listingsQuery = {data: [], isLoading: false, isError: true, error: new Error('Fetch err'), refetch: vi.fn()};
        render(<ProviderListingsView />);
        expect(screen.getByRole('alert')).toBeTruthy();
        fireEvent.click(screen.getByText('opsMarketplace.common.retry'));
        expect(state.listingsQuery.refetch).toHaveBeenCalledTimes(1);
    });

    it('covers custom create, validation guards, bad cover URL, create error, edit sparse & full listings, cancel, and mutation error banners', async () => {
        render(<ProviderListingsView />);
        fireEvent.click(screen.getByText('opsMarketplace.listings.fromTemplateToggle'));
        expect(screen.getByText('opsMarketplace.listings.templatesEmpty')).toBeTruthy();
        fireEvent.click(screen.getByLabelText('opsShared.state.close'));

        // Open custom create -> test empty title guard, bad URL guard, then save error, then save success
        fireEvent.click(screen.getByText('opsMarketplace.listings.customCreate'));
        expect(screen.getByTestId('listing-editor').getAttribute('data-editing')).toBe('new');

        fireEvent.click(screen.getByText('clear-title'));
        fireEvent.click(screen.getByText('save-submit'));
        expect(state.createListing.mutateAsync).not.toHaveBeenCalled();

        fireEvent.click(screen.getByText('set-bad-url'));
        fireEvent.click(screen.getByText('save-submit'));
        expect(screen.getByRole('alert').textContent).toBe('opsMarketplace.onboarding.actions.errorUrl');

        fireEvent.click(screen.getByText('set-valid-form'));
        state.createListing.mutateAsync.mockRejectedValueOnce(new Error('Create boom'));
        fireEvent.click(screen.getByText('save-submit'));
        await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Create boom'));

        fireEvent.click(screen.getByText('save-draft'));
        await waitFor(() => expect(state.createListing.mutateAsync).toHaveBeenCalledTimes(2));
        expect(screen.queryByTestId('listing-editor')).toBeNull();

        // Edit sparse listing -> covers nullish fallbacks -> cancel
        fireEvent.click(screen.getByText('edit-77'));
        expect(screen.getByTestId('listing-editor').getAttribute('data-editing')).toBe('77');
        fireEvent.click(screen.getByText('cancel-editor'));
        expect(screen.queryByTestId('listing-editor')).toBeNull();

        // Edit full listing -> updateListing
        fireEvent.click(screen.getByText('edit-78'));
        fireEvent.click(screen.getByText('save-submit'));
        await waitFor(() => expect(state.updateListing.mutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({id: 78}),
        ));

        // Template creation with populated profile fields
        state.profileQuery.data = {id: 1, province: 'TP.HCM', serviceRadiusKm: 80};
        state.templatesQuery.data = [{id: 5, code: 'AGRI', name: 'Phun thuốc', description: 'Mô tả'}] as UavService[];
    });

    it('covers template creation (with & without optional text fields) and togglePause/deleteListing error banners', async () => {
        state.profileQuery.data = {id: 1, province: 'TP.HCM', serviceRadiusKm: 80};
        state.templatesQuery.data = [{id: 5, code: 'AGRI', name: 'Phun thuốc', description: 'Mô tả'}] as UavService[];
        state.togglePause = {mutate: vi.fn(), isError: true, error: new Error('Pause failed')};
        const {rerender} = render(<ProviderListingsView />);
        expect(screen.getByRole('alert').textContent).toContain('Pause failed');

        fireEvent.click(screen.getByText('opsMarketplace.listings.fromTemplateToggle'));
        fireEvent.click(screen.getByText('opsMarketplace.listings.useTemplate'));
        fireEvent.click(screen.getByText('set-valid-form'));
        fireEvent.click(screen.getByText('save-submit'));
        await waitFor(() => expect(state.createFromTemplate.mutateAsync).toHaveBeenCalledWith(
            expect.objectContaining({serviceOfferingId: 5, summary: 'Sum', equipmentSpecs: 'Spec', deliverablesSummary: 'Deliv'}),
        ));

        state.togglePause = {mutate: vi.fn(), isError: false, error: null};
        state.deleteListing = {mutate: vi.fn(), isError: true, error: new Error('Delete failed')};
        rerender(<ProviderListingsView />);
        expect(screen.getByRole('alert').textContent).toContain('Delete failed');
    });
});
