// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {
    ProviderDocument,
    ProviderPilot,
    ProviderProfile,
    ProviderUav,
} from '@/types/marketplace.types';

const mockUsePathname = vi.fn(() => '/operations/provider/pilots');

vi.mock('next/navigation', () => ({
    usePathname: () => mockUsePathname(),
    useRouter: () => ({push: vi.fn(), replace: vi.fn()}),
    useSearchParams: () => new URLSearchParams(),
}));

vi.mock('next/link', () => ({
    default: ({
        href,
        children,
        ...rest
    }: {
        href: string;
        children: React.ReactNode;
        scroll?: boolean;
        [key: string]: unknown;
    }) => {
        const safe = {...rest};
        delete safe.scroll;
        return (
            <a href={href} {...safe}>
                {children}
            </a>
        );
    },
}));

vi.mock('@/components/layout/OperationsPage', () => ({
    OperationsPage: ({children}: {children: React.ReactNode}) => <div data-testid="ops-page">{children}</div>,
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
    }),
}));

vi.mock('@/hooks/useSiteInfo', () => ({
    useSiteInfo: () => ({defaultServiceRadiusKm: 50}),
}));

const mockProfileQuery = {
    data: null as ProviderProfile | null,
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
};

const mockPilotsQuery = {
    data: [] as ProviderPilot[],
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
};

const mockFleetQuery = {
    data: {uavs: [] as ProviderUav[]},
    isLoading: false,
    isError: false,
};

const mockPilotActions = {
    createPilot: {mutateAsync: vi.fn(), isPending: false},
    updatePilot: {mutateAsync: vi.fn(), isPending: false},
    deletePilot: {mutateAsync: vi.fn(), isPending: false},
};

const mockOnboardingActions = {
    upsertProfile: {mutateAsync: vi.fn(), isPending: false},
    addDocument: {mutateAsync: vi.fn(), isPending: false},
    deleteDocument: {mutate: vi.fn(), isPending: false},
    uploadDocumentFile: {mutateAsync: vi.fn(), isPending: false},
    discardDocumentUpload: {mutateAsync: vi.fn(), isPending: false},
    getDocumentDownloadUrl: {mutateAsync: vi.fn(), isPending: false},
};

vi.mock('@/hooks/useMarketplace', () => ({
    useMyProviderProfile: () => mockProfileQuery,
    useProviderPilots: () => mockPilotsQuery,
    useMyProviderFleet: () => mockFleetQuery,
    useProviderPilotActions: () => mockPilotActions,
    useProviderOnboardingActions: () => mockOnboardingActions,
}));

import {ProviderPilotsView} from '@/components/marketplace/provider/ProviderPilotsView';
import {ProviderOnboardingView} from '@/components/marketplace/provider/ProviderOnboardingView';
import {ProviderVerificationStepper} from '@/components/marketplace/provider/ProviderVerificationStepper';
import {ProviderUavSelectField} from '@/components/marketplace/provider/ProviderUavSelectField';

function makeDoc(overrides: Partial<ProviderDocument> = {}): ProviderDocument {
    return {
        id: 1,
        documentType: 'PILOT_CERTIFICATE',
        title: 'Chứng chỉ bay A2',
        documentNumber: 'CERT-01',
        fileUrl: 'https://cdn.example.com/cert.png',
        downloadUrl: 'https://cdn.example.com/cert.png',
        mediaAssetId: 101,
        status: 'PENDING',
        reviewerNote: null,
        createdAt: '2026-01-01T00:00:00Z',
        ...overrides,
    };
}

function makeProfile(overrides: Partial<ProviderProfile> = {}): ProviderProfile {
    return {
        id: 10,
        userId: 99,
        displayName: 'Đội bay Sao Việt',
        providerType: 'COMPANY',
        taxOrIdNumber: '0109998888',
        flightLicenseNumber: 'FL-2026',
        province: 'Hà Nội',
        serviceRadiusKm: 80,
        contactPhone: '0901234567',
        bio: 'Chuyên khảo sát công nghiệp',
        bankName: 'Vietcombank',
        bankAccountNumber: '0011002233',
        bankAccountHolder: 'CONG TY SAO VIET',
        verificationStatus: 'DRAFT',
        reviewNote: null,
        ratingAvg: 4.8,
        completedMissionsCount: 15,
        documents: [],
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-02T00:00:00Z',
        ...overrides,
    };
}

function makeUav(overrides: Partial<ProviderUav> = {}): ProviderUav {
    return {
        id: 1,
        serialNumber: 'DJI-M350-001',
        model: 'Matrice 350 RTK',
        manufacturer: 'DJI',
        status: 'AVAILABLE',
        maxFlightTimeMinutes: 45,
        maxRangeKm: 15,
        ...overrides,
    } as ProviderUav;
}

function makePilot(overrides: Partial<ProviderPilot> = {}): ProviderPilot {
    return {
        id: 1,
        fullName: 'Nguyễn Văn An',
        phone: '0912345678',
        email: 'an@uav.vn',
        licenseNumber: 'CAAV-001',
        specialization: 'Lập bản đồ LiDAR',
        status: 'AVAILABLE',
        assignedUavId: 1,
        assignedUavModel: 'Matrice 350 RTK',
        ...overrides,
    } as ProviderPilot;
}

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

beforeEach(() => {
    vi.clearAllMocks();
    mockUsePathname.mockReturnValue('/operations/provider/pilots');
    mockProfileQuery.data = makeProfile();
    mockProfileQuery.isLoading = false;
    mockProfileQuery.isError = false;
    mockProfileQuery.error = null;
    mockPilotsQuery.data = [];
    mockPilotsQuery.isLoading = false;
    mockPilotsQuery.isError = false;
    mockPilotsQuery.error = null;
    mockFleetQuery.data = {uavs: []};
    mockPilotActions.createPilot.mutateAsync.mockResolvedValue({});
    mockPilotActions.updatePilot.mutateAsync.mockResolvedValue({});
    mockPilotActions.deletePilot.mutateAsync.mockResolvedValue({});
    mockOnboardingActions.upsertProfile.mutateAsync.mockResolvedValue(makeProfile());
    mockOnboardingActions.addDocument.mutateAsync.mockResolvedValue(makeDoc());
    mockOnboardingActions.uploadDocumentFile.mutateAsync.mockResolvedValue({mediaId: 501});
    mockOnboardingActions.discardDocumentUpload.mutateAsync.mockResolvedValue(undefined);
    mockOnboardingActions.getDocumentDownloadUrl.mutateAsync.mockResolvedValue({
        mediaId: 101,
        url: 'https://cdn.example.com/fresh.png',
    });
    vi.stubGlobal('URL', {
        ...URL,
        createObjectURL: vi.fn(() => 'blob:mock-preview'),
        revokeObjectURL: vi.fn(),
    });
    vi.spyOn(window, 'open').mockReturnValue(null);
});

describe('ProviderPilotsView & ProviderUavSelectField & ProviderStudioShell', () => {
    it('renders loading, onboarding-required empty, and error states with retry', () => {
        mockProfileQuery.isLoading = true;
        const {rerender} = render(<ProviderPilotsView/>);
        expect(screen.getByRole('status')).toBeTruthy();

        mockProfileQuery.isLoading = false;
        mockProfileQuery.data = null;
        mockPilotsQuery.data = [];
        mockFleetQuery.data = {uavs: []};
        rerender(<ProviderPilotsView/>);
        expect(screen.getByText('opsMarketplace.common.requiredOnboardingTitle')).toBeTruthy();
        expect(screen.getByText('opsMarketplace.common.goToOnboarding')).toBeTruthy();

        mockProfileQuery.data = makeProfile({verificationStatus: 'REJECTED'});
        mockPilotsQuery.isError = true;
        mockPilotsQuery.error = new Error('Network fail');
        rerender(<ProviderPilotsView/>);
        expect(screen.getByRole('alert')).toBeTruthy();
        fireEvent.click(screen.getByText('opsMarketplace.common.retry'));
        expect(mockPilotsQuery.refetch).toHaveBeenCalledTimes(1);
    });

    it('filters pilots, opens add/edit form, selects UAV, submits, changes status, and handles errors', async () => {
        mockProfileQuery.data = makeProfile({verificationStatus: 'VERIFIED'});
        const uavs = [
            makeUav({id: 1, serialNumber: 'DJI-M350-001', status: 'AVAILABLE'}),
            makeUav({id: 2, serialNumber: 'DJI-T50-002', status: 'IN_FLIGHT'}),
            makeUav({id: 3, serialNumber: 'AUTEL-003', status: 'MAINTENANCE', manufacturer: 'Autel', model: 'Evo Max'}),
        ];
        mockFleetQuery.data = {uavs};
        mockPilotsQuery.data = [
            makePilot({id: 1, fullName: 'Nguyễn Văn An', status: 'AVAILABLE', assignedUavId: 1}),
            makePilot({id: 2, fullName: 'Trần Thị Bình', status: 'IN_FLIGHT', assignedUavId: 2}),
            makePilot({id: 3, fullName: 'Lê Minh Cường', status: 'MAINTENANCE', assignedUavId: null}),
        ];

        render(<ProviderPilotsView/>);

        // Switch filter tabs
        fireEvent.click(screen.getByRole('tab', {name: /opsMarketplace\.fleet\.filter\.FLYING/}));
        expect(screen.getByText('Trần Thị Bình')).toBeTruthy();
        expect(screen.queryByText('Nguyễn Văn An')).toBeNull();

        fireEvent.click(screen.getByRole('tab', {name: /opsMarketplace\.fleet\.filter\.ALL/}));
        expect(screen.getByText('Nguyễn Văn An')).toBeTruthy();

        // Add new pilot with UAV selection
        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.fleet\.pilots\.add/}));
        const fullNameInput = screen.getByPlaceholderText('opsMarketplace.fleet.pilots.fullNamePlaceholder');
        fireEvent.change(fullNameInput, {target: {value: 'Phạm Quốc Dũng'}});
        const licenseInput = screen.getByPlaceholderText('opsMarketplace.fleet.pilots.licensePlaceholder');
        fireEvent.change(licenseInput, {target: {value: 'CAAV-099'}});
        const specInput = screen.getByPlaceholderText('opsMarketplace.fleet.pilots.specializationPlaceholder');
        fireEvent.change(specInput, {target: {value: 'Phun thuốc'}});

        // Open custom UAV dropdown, select UAV #2
        const uavCombobox = screen.getByRole('combobox', {name: 'opsMarketplace.fleet.pilots.assignedUav'});
        fireEvent.click(uavCombobox);
        expect(screen.getByRole('listbox')).toBeTruthy();
        fireEvent.click(screen.getByText('DJI-T50-002'));
        expect(screen.queryByRole('listbox')).toBeNull();

        // Change status select & submit
        const statusSelect = screen.getByRole('combobox', {name: /opsMarketplace\.fleet\.pilots\.status/});
        fireEvent.change(statusSelect, {target: {value: 'IN_FLIGHT'}});

        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.common.save'}));
        await waitFor(() => {
            expect(mockPilotActions.createPilot.mutateAsync).toHaveBeenCalledWith(
                expect.objectContaining({
                    fullName: 'Phạm Quốc Dũng',
                    licenseNumber: 'CAAV-099',
                    assignedUavId: 2,
                    status: 'IN_FLIGHT',
                }),
            );
        });

        // Edit existing flying pilot & test error path
        const editButtons = screen.getAllByRole('button', {name: 'opsMarketplace.common.edit'});
        fireEvent.click(editButtons[1]);
        expect(screen.getByDisplayValue('Trần Thị Bình')).toBeTruthy();
        mockPilotActions.updatePilot.mutateAsync.mockRejectedValueOnce(new Error('Update failed'));
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.common.save'}));
        await waitFor(() => {
            expect(screen.getByRole('alert')).toBeTruthy();
        });

        // Cancel form
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.common.cancel'}));

        // Status change on card + error path
        mockPilotActions.updatePilot.mutateAsync.mockRejectedValueOnce(new Error('Status err'));
        const flyingStatusBtns = screen.getAllByRole('button', {name: 'opsMarketplace.fleet.status.FLYING'});
        fireEvent.click(flyingStatusBtns[0]);
        await waitFor(() => {
            expect(mockPilotActions.updatePilot.mutateAsync).toHaveBeenCalled();
        });

        // Delete pilot + error path
        mockPilotActions.deletePilot.mutateAsync.mockRejectedValueOnce(new Error('Delete err'));
        const deleteButtons = screen.getAllByRole('button', {name: 'opsMarketplace.common.delete'});
        fireEvent.click(deleteButtons[0]);
        await waitFor(() => {
            expect(mockPilotActions.deletePilot.mutateAsync).toHaveBeenCalledWith(1);
        });
    });

    it('renders empty filtered list and exercises ProviderUavSelectField Escape & outside click', () => {
        mockPilotsQuery.data = [];
        render(<ProviderPilotsView/>);
        expect(screen.getByText('opsMarketplace.fleet.pilots.empty')).toBeTruthy();

        const onChange = vi.fn();
        render(
            <div>
                <button type="button">Outside</button>
                <ProviderUavSelectField
                    uavs={[makeUav({id: 1, serialNumber: 'SN-1', status: 'AVAILABLE'})]}
                    value={1}
                    onChange={onChange}
                    unassignedLabel="Chưa gán"
                    ariaLabel="Chọn UAV"
                />
            </div>,
        );

        const combo = screen.getByRole('combobox', {name: 'Chọn UAV'});
        fireEvent.click(combo);
        expect(screen.getByRole('listbox')).toBeTruthy();
        // Press Escape to close
        fireEvent.keyDown(window, {key: 'Escape'});
        expect(screen.queryByRole('listbox')).toBeNull();

        // Re-open and click outside
        fireEvent.click(combo);
        expect(screen.getByRole('listbox')).toBeTruthy();
        fireEvent.mouseDown(screen.getByText('Outside'));
        expect(screen.queryByRole('listbox')).toBeNull();

        // Re-open and choose unassigned
        fireEvent.click(combo);
        fireEvent.click(screen.getByText('Chưa gán'));
        expect(onChange).toHaveBeenCalledWith('');
    });
});

describe('ProviderOnboardingView, DocumentsStep, AreaStep & VerificationStepper', () => {
    it('renders loading, error, and all verification status cards & stepper states', () => {
        mockUsePathname.mockReturnValue('/operations/provider/onboarding');
        mockProfileQuery.isLoading = true;
        const {rerender} = render(<ProviderOnboardingView/>);
        expect(screen.getByRole('status')).toBeTruthy();

        mockProfileQuery.isLoading = false;
        mockProfileQuery.isError = true;
        mockProfileQuery.error = new Error('Fetch profile err');
        rerender(<ProviderOnboardingView/>);
        expect(screen.getByRole('alert')).toBeTruthy();
        fireEvent.click(screen.getByText('opsMarketplace.common.retry'));
        expect(mockProfileQuery.refetch).toHaveBeenCalled();

        mockProfileQuery.isError = false;
        for (const status of ['PENDING_REVIEW', 'VERIFIED', 'REJECTED', 'SUSPENDED', 'DRAFT'] as const) {
            mockProfileQuery.data = makeProfile({
                id: status === 'DRAFT' ? 11 : status === 'VERIFIED' ? 12 : status === 'REJECTED' ? 13 : status === 'SUSPENDED' ? 14 : 15,
                verificationStatus: status,
                reviewNote: status === 'REJECTED' ? 'Thiếu ảnh mặt sau CCCD' : null,
            });
            rerender(<ProviderOnboardingView/>);
            expect(screen.getAllByText(`opsMarketplace.studio.verification.${status}`).length).toBeGreaterThan(0);
        }

        // Direct stepper check for DRAFT with profileDone=false and requiredDocsDone=true
        const allCompanyDocs = [
            'IDENTITY_CARD',
            'BUSINESS_LICENSE',
            'PILOT_CERTIFICATE',
            'UAV_REGISTRATION',
            'INSURANCE_POLICY',
            'PLATFORM_FEE_AGREEMENT',
            'TAX_SETTLEMENT_DOSSIER',
        ].map((code, idx) => makeDoc({id: idx + 1, documentType: code as ProviderDocument['documentType']}));

        render(
            <>
                <ProviderVerificationStepper profile={null} providerType="INDIVIDUAL" profileDone={false}/>
                <ProviderVerificationStepper
                    profile={makeProfile({verificationStatus: 'DRAFT', documents: allCompanyDocs})}
                    providerType="COMPANY"
                    profileDone={true}
                />
            </>,
        );
        expect(screen.getAllByText('opsMarketplace.onboarding.progress.title').length).toBeGreaterThan(0);
    });

    it('completes step 1 -> step 2 (documents upload/add/open/retry/delete) -> step 3 (area & submit)', async () => {
        mockUsePathname.mockReturnValue('/operations/provider/onboarding');
        mockProfileQuery.data = makeProfile({
            verificationStatus: 'DRAFT',
            documents: [
                makeDoc({
                    id: 1,
                    documentType: 'PILOT_CERTIFICATE',
                    title: 'Bằng bay A2',
                    status: 'APPROVED',
                    downloadUrl: 'https://cdn.example.com/a2.png',
                    mediaAssetId: 101,
                }),
                makeDoc({
                    id: 2,
                    documentType: 'IDENTITY_CARD',
                    title: 'CCCD mặt trước',
                    status: 'REJECTED',
                    reviewerNote: 'Ảnh mờ',
                    downloadUrl: 'https://cdn.example.com/id.pdf',
                    fileUrl: 'https://cdn.example.com/id.pdf',
                    mediaAssetId: null,
                }),
                makeDoc({
                    id: 3,
                    documentType: 'INSURANCE_POLICY',
                    title: 'Bảo hiểm không link',
                    status: 'PENDING',
                    downloadUrl: null,
                    fileUrl: null,
                    mediaAssetId: null,
                }),
            ],
        });

        render(<ProviderOnboardingView/>);

        // Step 1: test empty displayName validation error
        const displayNameInput = screen.getByPlaceholderText('opsMarketplace.onboarding.fields.displayNamePlaceholder');
        fireEvent.change(displayNameInput, {target: {value: '   '}});
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.onboarding.actions.saveDraft'}));
        expect(screen.getByRole('alert').textContent).toContain('opsMarketplace.onboarding.actions.errorMissing');

        // Fill valid fields and save+next to step 2
        fireEvent.change(displayNameInput, {target: {value: 'Đội bay Miền Bắc'}});
        fireEvent.change(screen.getByDisplayValue('opsMarketplace.onboarding.fields.typeCompany'), {
            target: {value: 'INDIVIDUAL'},
        });
        fireEvent.change(screen.getByPlaceholderText('opsMarketplace.onboarding.fields.bioPlaceholder'), {
            target: {value: 'Kinh nghiệm 5 năm'},
        });
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.onboarding.actions.saveAndNext'}));

        await waitFor(() => {
            expect(screen.getByText('opsMarketplace.onboarding.documents.title')).toBeTruthy();
        });

        // Step 2: checklist "uploadNow" selects document type
        const uploadNowBtns = screen.getAllByRole('button', {name: /opsMarketplace\.onboarding\.checklist\.uploadNow/});
        fireEvent.click(uploadNowBtns[0]);

        // Test invalid file upload (text/plain)
        const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
        const badFile = new File(['abc'], 'notes.txt', {type: 'text/plain'});
        fireEvent.change(fileInput, {target: {files: [badFile]}});
        expect(screen.getByRole('alert').textContent).toContain('25 MB');

        // Upload valid image file -> preview shown -> clear -> upload PDF
        const imgFile = new File(['img-bytes'], 'license.png', {type: 'image/png'});
        fireEvent.change(fileInput, {target: {files: [imgFile]}});
        await waitFor(() => {
            expect(mockOnboardingActions.uploadDocumentFile.mutateAsync).toHaveBeenCalledWith(imgFile);
            expect(screen.getByText('license.png')).toBeTruthy();
        });

        // Clear uploaded file (triggers discardDocumentUpload)
        fireEvent.click(screen.getByRole('button', {name: 'common.close'}));
        expect(mockOnboardingActions.discardDocumentUpload.mutateAsync).toHaveBeenCalledWith(501);

        // Upload PDF & submit document form
        mockOnboardingActions.uploadDocumentFile.mutateAsync.mockResolvedValueOnce({mediaId: 502});
        const pdfFile = new File(['pdf-bytes'], 'policy.pdf', {type: 'application/pdf'});
        fireEvent.change(fileInput, {target: {files: [pdfFile]}});
        await waitFor(() => {
            expect(screen.getByText('policy.pdf')).toBeTruthy();
        });

        fireEvent.click(screen.getByRole('button', {name: /opsMarketplace\.onboarding\.documents\.add/}));
        await waitFor(() => {
            expect(mockOnboardingActions.addDocument.mutateAsync).toHaveBeenCalledWith(
                expect.objectContaining({mediaAssetId: 502, title: 'license'}),
            );
        });

        // Test URL validation error on document form
        const titleInput = screen.getByPlaceholderText('opsMarketplace.onboarding.documents.docTitlePlaceholder');
        const urlInput = screen.getByPlaceholderText('https://...');
        fireEvent.change(titleInput, {target: {value: 'Tài liệu URL sai'}});
        fireEvent.change(urlInput, {target: {value: 'ftp://invalid.com/a.pdf'}});
        fireEvent.submit(titleInput.closest('form')!);
        await waitFor(() => {
            expect(screen.getByRole('alert').textContent).toContain('opsMarketplace.onboarding.actions.errorUrl');
        });

        // Test missing both mediaAssetId and URL error
        fireEvent.change(urlInput, {target: {value: ''}});
        fireEvent.submit(titleInput.closest('form')!);
        await waitFor(() => {
            expect(screen.getByRole('alert').textContent).toContain('https://');
        });

        // Open existing documents (mediaAssetId path + fallback URL path) & thumbnail onError retry
        const thumbImg = screen.getByAltText('Bằng bay A2');
        fireEvent.error(thumbImg);
        await waitFor(() => {
            expect(mockOnboardingActions.getDocumentDownloadUrl.mutateAsync).toHaveBeenCalledWith(1);
        });

        const a2Buttons = screen.getAllByRole('button', {name: 'Bằng bay A2'});
        fireEvent.click(a2Buttons[0]);
        await waitFor(() => {
            expect(window.open).toHaveBeenCalledWith('https://cdn.example.com/fresh.png', '_blank', 'noopener,noreferrer');
        });
        fireEvent.click(a2Buttons[1]);

        fireEvent.click(screen.getByRole('button', {name: 'CCCD mặt trước'}));
        expect(window.open).toHaveBeenCalledWith('https://cdn.example.com/id.pdf', '_blank', 'noopener,noreferrer');

        // Delete non-approved document
        const deleteBtns = screen.getAllByRole('button', {name: 'opsMarketplace.common.delete'});
        expect((deleteBtns[0] as HTMLButtonElement).disabled).toBe(true); // APPROVED is locked
        fireEvent.click(deleteBtns[1]);
        expect(mockOnboardingActions.deleteDocument.mutate).toHaveBeenCalledWith(2);

        // Move to Step 3 (Area & payout)
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.common.next'}));
        expect(screen.getByPlaceholderText('opsMarketplace.onboarding.fields.provincePlaceholder')).toBeTruthy();

        const provinceInput = screen.getByPlaceholderText('opsMarketplace.onboarding.fields.provincePlaceholder');
        fireEvent.change(provinceInput, {target: {value: 'Đà Nẵng'}});
        const radiusInput = screen.getByDisplayValue('80');
        fireEvent.change(radiusInput, {target: {value: '120'}});

        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.onboarding.actions.submitReview'}));
        await waitFor(() => {
            expect(mockOnboardingActions.upsertProfile.mutateAsync).toHaveBeenCalledWith(
                expect.objectContaining({
                    province: 'Đà Nẵng',
                    serviceRadiusKm: 120,
                    submitForReview: true,
                }),
            );
        });

        // Back button returns to step 2
        fireEvent.click(screen.getByRole('button', {name: 'opsMarketplace.common.back'}));
        expect(screen.getByText('opsMarketplace.onboarding.documents.title')).toBeTruthy();
    });
});
