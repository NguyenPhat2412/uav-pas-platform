// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {AdminMarketplaceListings} from '@/components/marketplace/AdminMarketplaceListings';
import {AdminMarketplaceProjects} from '@/components/marketplace/AdminMarketplaceProjects';
import {ProviderDocumentReviewList} from '@/components/marketplace/ProviderDocumentReviewList';
import type {AdminCustomerProject, AdminMarketplaceListing, AdminProviderDocument, AdminProviderProfile} from '@/types/marketplace.types';

const state = vi.hoisted(() => ({
    perms: new Set<string>(['MARKETPLACE_MODERATE', 'USER_MANAGE']),
    listingsQuery: {
        isLoading: false,
        isError: false,
        isPlaceholderData: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as {content: AdminMarketplaceListing[]; size?: number; totalElements?: number} | undefined,
    },
    moderateListing: {
        mutate: vi.fn(),
        isPending: false,
        isError: false,
        error: null as unknown,
    },
    projectsQuery: {
        isLoading: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: undefined as {content: AdminCustomerProject[]; totalElements?: number} | undefined,
    },
    translateMissing: false,
}));

const toastMock = vi.hoisted(() => ({success: vi.fn(), error: vi.fn()}));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, role: 'ROLE_ADMIN'},
        permissionsReady: true,
        can: (c: string) => state.perms.has(c),
    }),
}));

vi.mock('@/providers/ToastContext', () => ({toast: toastMock}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) => {
            if (state.translateMissing && (key.startsWith('adminCommerce.marketplace.docType.') || key.startsWith('adminCommerce.marketplace.docStatus.'))) {
                return key;
            }
            if (!params) return key.startsWith('adminCommerce.marketplace.doc') ? `T:${key}` : key;
            return `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}`;
        },
        formatDate: (v: string) => `d:${v}`,
    }),
}));

vi.mock('@/hooks/useAdminMarketplace', () => ({
    useAdminListings: () => state.listingsQuery,
    useModerateListing: () => state.moderateListing,
    useAdminCustomerProjects: () => state.projectsQuery,
    useAdminProjectSubscriptions: () => ({isLoading: false, isError: false, error: null, refetch: vi.fn(), data: {content: [], totalElements: 0}}),
    useCancelAdminProjectSubscription: () => ({isPending: false, mutateAsync: vi.fn()}),
}));

vi.mock('@/components/marketplace/ListingModerationRow', () => ({
    ListingModerationRow: ({
        item, error, onNoteChange, onFeaturedChange, onInspect, onModerate,
    }: {
        item: AdminMarketplaceListing;
        error?: string;
        onNoteChange: (v: string) => void;
        onFeaturedChange: (v: boolean) => void;
        onInspect: () => void;
        onModerate: (s: 'PUBLISHED' | 'REJECTED') => void;
    }) => (
        <div>
            <span>listing:{item.title}</span>
            {error && <p role="alert">{error}</p>}
            <button type="button" onClick={() => onNoteChange('Needs fix')}>set-note</button>
            <button type="button" onClick={() => onFeaturedChange(true)}>set-feat</button>
            <button type="button" onClick={onInspect}>inspect-listing</button>
            <button type="button" onClick={() => onModerate('REJECTED')}>reject-listing</button>
            <button type="button" onClick={() => onModerate('PUBLISHED')}>publish-listing</button>
        </div>
    ),
}));

vi.mock('@/components/marketplace/ListingModerationDrawer', () => ({
    ListingModerationDrawer: ({error, onNoteChange, onFeaturedChange, onModerate, onClose}: {
        error?: string;
        onNoteChange: (v: string) => void;
        onFeaturedChange: (v: boolean) => void;
        onModerate: (s: 'PUBLISHED' | 'REJECTED') => void;
        onClose: () => void;
    }) => (
        <div role="dialog">
            {error && <p role="alert">{error}</p>}
            <button type="button" onClick={() => onNoteChange('Drawer note')}>drawer-note</button>
            <button type="button" onClick={() => onFeaturedChange(false)}>drawer-feat</button>
            <button type="button" onClick={() => onModerate('REJECTED')}>drawer-rej</button>
            <button type="button" onClick={() => onModerate('PUBLISHED')}>drawer-pub</button>
            <button type="button" onClick={onClose}>drawer-close</button>
        </div>
    ),
}));

beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () {
        this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function () {
        this.removeAttribute('open');
    };
});

describe('AdminMarketplaceListings branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.listingsQuery = {isLoading: false, isError: false, isPlaceholderData: false, error: null, refetch: vi.fn(), data: undefined};
        state.moderateListing = {mutate: vi.fn(), isPending: false, isError: false, error: null};
    });
    afterEach(cleanup);

    it('covers loading, error+retry, empty default & filtered + clearFilter, moderation validation error, mutation errors & success, and drawer', () => {
        // 1. Loading
        state.listingsQuery.isLoading = true;
        const {rerender} = render(<AdminMarketplaceListings/>);

        // 2. Error + retry
        state.listingsQuery = {isLoading: false, isError: true, isPlaceholderData: false, error: new Error('list fail'), refetch: vi.fn(), data: undefined};
        rerender(<AdminMarketplaceListings/>);
        fireEvent.click(screen.getByRole('button', {name: /retry/i}));
        expect(state.listingsQuery.refetch).toHaveBeenCalled();

        // 3. Empty default -> set keyword -> empty filtered -> clearFilter
        state.listingsQuery = {isLoading: false, isError: false, isPlaceholderData: false, error: null, refetch: vi.fn(), data: {content: [], totalElements: 0}};
        rerender(<AdminMarketplaceListings/>);
        expect(screen.getByText('adminCommerce.marketplace.listings.emptyDefault')).toBeTruthy();

        fireEvent.change(screen.getByLabelText('adminCommerce.marketplace.listings.searchAria'), {target: {value: 'drone'}});
        expect(screen.getByText('adminCommerce.marketplace.listings.emptyFiltered')).toBeTruthy();
        fireEvent.click(screen.getAllByRole('button').find(b => b.textContent?.includes('clear'))!);

        // 4. Populated + isPlaceholderData + moderation validation fail, success, Error & non-Error
        const item = {id: 1, title: 'Spray Pro', featured: false, moderationNote: null} as unknown as AdminMarketplaceListing;
        state.listingsQuery = {isLoading: false, isError: false, isPlaceholderData: true, error: null, refetch: vi.fn(), data: {content: [item], size: 20, totalElements: 1}};
        rerender(<AdminMarketplaceListings/>);

        // Reject without note from row -> the drawer opens with the reason error (the row has no reason field)
        fireEvent.click(screen.getByText('reject-listing'));
        expect(screen.getByRole('alert').textContent).toContain('errNoteRequired');
        fireEvent.click(screen.getByText('drawer-close'));

        // A PAUSED listing keeps its pause reason; a row reject must not reuse it silently (prod UAT T-003)
        const paused = {...item, id: 2, title: 'Paused', moderationStatus: 'PAUSED', moderationNote: 'Old pause reason'} as unknown as AdminMarketplaceListing;
        state.listingsQuery = {...state.listingsQuery, data: {content: [paused], size: 20, totalElements: 1}};
        rerender(<AdminMarketplaceListings/>);
        fireEvent.click(screen.getByText('reject-listing'));
        expect(state.moderateListing.mutate).not.toHaveBeenCalled();
        expect(screen.getByRole('alert').textContent).toContain('errNoteRequired');
        fireEvent.click(screen.getByText('drawer-close'));
        state.listingsQuery = {...state.listingsQuery, data: {content: [item], size: 20, totalElements: 1}};
        rerender(<AdminMarketplaceListings/>);

        // Open drawer without note -> reject surfaces alert in drawer
        fireEvent.click(screen.getByText('inspect-listing'));
        fireEvent.click(screen.getByText('drawer-rej'));
        expect(screen.getByRole('alert').textContent).toContain('errNoteRequired');
        fireEvent.click(screen.getByText('drawer-close'));

        // Set note & featured, then publish -> triggers onSuccess toast
        fireEvent.click(screen.getByText('set-note'));
        fireEvent.click(screen.getByText('set-feat'));
        state.moderateListing.mutate.mockImplementation((_args: unknown, opts: {onSuccess?: () => void}) => opts.onSuccess?.());
        fireEvent.click(screen.getByText('publish-listing'));
        expect(toastMock.success).toHaveBeenCalled();

        // Open drawer and exercise drawer callbacks + drawer mutation error
        fireEvent.click(screen.getByText('inspect-listing'));
        fireEvent.click(screen.getByText('drawer-note'));
        fireEvent.click(screen.getByText('drawer-feat'));
        fireEvent.click(screen.getByText('drawer-pub'));
        state.moderateListing.mutate.mockImplementation((_args: unknown, opts: {onError?: (e: unknown) => void}) =>
            opts.onError?.(new Error('Không thể chuyển tin đăng')));
        fireEvent.click(screen.getByText('drawer-pub'));
        expect(screen.getByRole('alert').textContent).toContain('Không thể chuyển tin đăng');
        fireEvent.click(screen.getByText('drawer-close'));

        // Backend 409 (Error) vs non-Error from row surfaces via toast.error
        fireEvent.click(screen.getByText('publish-listing'));
        expect(toastMock.error).toHaveBeenLastCalledWith(expect.stringContaining('Không thể chuyển tin đăng'));

        state.moderateListing.mutate.mockImplementation((_args: unknown, opts: {onError?: (e: unknown) => void}) =>
            opts.onError?.('raw-mod'));
        fireEvent.click(screen.getByText('publish-listing'));
        expect(toastMock.error).toHaveBeenLastCalledWith(expect.stringContaining('updateError'));

        // Status tab click
        fireEvent.click(screen.getAllByRole('tab')[1]);
    });
});

describe('AdminMarketplaceProjects branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.projectsQuery = {isLoading: false, isError: false, error: null, refetch: vi.fn(), data: undefined};
    });
    afterEach(cleanup);

    it('covers loading, error+retry, empty+filters+clear, populated ACTIVE/ARCHIVED with fallbacks, and drawer open/close', () => {
        state.projectsQuery.isLoading = true;
        const {rerender} = render(<AdminMarketplaceProjects/>);

        state.projectsQuery = {isLoading: false, isError: true, error: new Error('prj fail'), refetch: vi.fn(), data: undefined};
        rerender(<AdminMarketplaceProjects/>);
        fireEvent.click(screen.getByRole('button', {name: /retry/i}));
        expect(state.projectsQuery.refetch).toHaveBeenCalled();

        state.projectsQuery = {isLoading: false, isError: false, error: null, refetch: vi.fn(), data: {content: [], totalElements: 0}};
        rerender(<AdminMarketplaceProjects/>);
        fireEvent.change(screen.getByLabelText('adminCommerce.marketplace.projects.searchPlaceholder'), {target: {value: 'rice'}});
        fireEvent.change(screen.getByLabelText('adminCommerce.marketplace.projects.provincePlaceholder'), {target: {value: 'Hanoi'}});
        fireEvent.change(screen.getByLabelText('adminCommerce.marketplace.projects.statusFilter'), {target: {value: 'ACTIVE'}});
        fireEvent.click(screen.getAllByRole('button', {name: /clearFilter/})[0]);

        const p1 = {id: 1, code: 'P1', name: 'Farm 1', status: 'ACTIVE', customerFullName: 'An', province: 'Can Tho', activeSubscriptionCount: 2, missionCount: 5} as unknown as AdminCustomerProject;
        const p2 = {id: 2, code: 'P2', name: 'Farm 2', status: 'ARCHIVED', customerFullName: '', customerUsername: '', customerId: 0, province: '', activeSubscriptionCount: undefined, missionCount: undefined} as unknown as AdminCustomerProject;
        state.projectsQuery = {isLoading: false, isError: false, error: null, refetch: vi.fn(), data: {content: [p1, p2]}};
        rerender(<AdminMarketplaceProjects/>);

        fireEvent.click(screen.getAllByRole('button', {name: /inspectBtn/})[0]);
        expect(screen.getByRole('dialog')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'opsShared.state.close'}));
        expect(screen.queryByRole('button', {name: /adminCommerce\.marketplace\.refresh/})).toBeNull();
    });
});

describe('ProviderDocumentReviewList branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.translateMissing = false;
    });
    afterEach(cleanup);

    it('needs an expiry date before insurance can be approved, and can add one to an approved paper', () => {
        const onModerateDoc = vi.fn();
        const provider = {
            id: 1,
            providerType: 'INDIVIDUAL',
            documents: [
                {id: 7, documentType: 'INSURANCE_POLICY', title: 'BH mới', status: 'PENDING', mediaAssetId: 1},
                {id: 8, documentType: 'PILOT_CERTIFICATE', title: 'Bằng cũ', status: 'APPROVED', mediaAssetId: 2},
            ],
        } as unknown as AdminProviderProfile;
        render(<ProviderDocumentReviewList provider={provider} canModerate onOpenDoc={vi.fn()} onModerateDoc={onModerateDoc} onAppendReason={vi.fn()}/>);

        const approve = screen.getByRole('button', {name: /docStatus\.APPROVED/}) as HTMLButtonElement;
        expect(approve.disabled).toBe(true);
        const dates = screen.getAllByLabelText(/docExpiryAria/);
        // Rows follow the checklist order: the pilot certificate comes before the insurance.
        fireEvent.change(dates[1], {target: {value: '2035-05-01'}});
        fireEvent.click(approve);
        expect(onModerateDoc).toHaveBeenLastCalledWith(provider.documents![0], 'APPROVED', undefined, '2035-05-01');

        fireEvent.change(dates[0], {target: {value: '2034-01-01'}});
        fireEvent.click(screen.getByRole('button', {name: /docExpirySave/}));
        expect(onModerateDoc).toHaveBeenLastCalledWith(provider.documents![1], 'APPROVED', undefined, '2034-01-01');
    });

    it('covers APPROVED/REJECTED/PENDING docs, image preview, managed storage, missing link, otherDocuments, missing required append, checklist, and quick reasons', () => {
        const docs: AdminProviderDocument[] = [
            {id: 1, documentType: 'IDENTITY_CARD', title: 'CCCD', status: 'APPROVED', downloadUrl: 'https://cdn/id.png', mediaAssetId: 10, documentNumber: '01234', createdAt: '2026-01-01', reviewerNote: 'Looks clear'},
            {id: 2, documentType: 'FLIGHT_LICENSE', title: 'License', status: 'REJECTED', fileUrl: null, mediaAssetId: null, documentNumber: null, createdAt: null, reviewerNote: null},
            {id: 3, documentType: 'UAV_REGISTRATION', title: 'Reg', status: 'PENDING', fileUrl: 'https://cdn/reg.pdf', mediaAssetId: 11, documentNumber: 'REG-1', createdAt: '2026-01-02'},
            {id: 4, documentType: 'OTHER', title: 'Extra Cert', status: '' as AdminProviderDocument['status'], fileUrl: 'https://cdn/extra.pdf'},
        ] as unknown as AdminProviderDocument[];

        const provider = {
            id: 1,
            providerType: 'INDIVIDUAL',
            documents: docs,
        } as unknown as AdminProviderProfile;

        const onOpenDoc = vi.fn();
        const onModerateDoc = vi.fn();
        const onAppendReason = vi.fn();

        const {rerender} = render(
            <ProviderDocumentReviewList
                provider={provider}
                canModerate
                onOpenDoc={onOpenDoc}
                onModerateDoc={onModerateDoc}
                onAppendReason={onAppendReason}
            />,
        );

        // Open doc button, approve/reject doc buttons
        fireEvent.click(screen.getAllByRole('button', {name: /docDownloadBtn/})[0]);
        expect(onOpenDoc).toHaveBeenCalledWith(docs[0]);

        fireEvent.click(screen.getAllByRole('button', {name: /APPROVED/})[0]);
        expect(onModerateDoc).toHaveBeenCalledWith(expect.anything(), 'APPROVED', undefined, undefined);
        // Reject opens an inline required-reason form; confirm stays disabled until a reason is typed.
        fireEvent.click(screen.getAllByRole('button', {name: /REJECTED/})[0]);
        const confirmReject = screen.getByRole('button', {name: /docRejectConfirm/}) as HTMLButtonElement;
        expect(confirmReject.disabled).toBe(true);
        fireEvent.change(screen.getByPlaceholderText(/docRejectReasonPlaceholder/), {target: {value: ' Ảnh mờ '}});
        fireEvent.click(confirmReject);
        expect(onModerateDoc).toHaveBeenCalledWith(expect.anything(), 'REJECTED', 'Ảnh mờ');
        expect(screen.queryByRole('button', {name: /docRejectConfirm/})).toBeNull();

        // Append missing required doc reason + toggle checklist + click quick reason
        const appendBtns = screen.queryAllByRole('button', {name: /docAppendMissing/});
        if (appendBtns[0]) fireEvent.click(appendBtns[0]);
        const checkboxes = screen.getAllByRole('checkbox');
        fireEvent.click(checkboxes[0]);
        fireEvent.click(screen.getByText(/quickReasons\.missingFlight/));
        expect(onAppendReason).toHaveBeenCalled();

        // Missing translation fallback + COMPANY with empty documents
        state.translateMissing = true;
        rerender(
            <ProviderDocumentReviewList
                provider={{id: 2, providerType: 'COMPANY', documents: undefined as unknown as AdminProviderDocument[]} as AdminProviderProfile}
                canModerate={false}
                onOpenDoc={onOpenDoc}
                onAppendReason={onAppendReason}
            />,
        );
    });
});
