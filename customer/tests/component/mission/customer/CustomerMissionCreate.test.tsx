// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import CreateMissionPage from '@/components/mission/customer/CustomerMissionCreate';

const replaceMock = vi.fn();
const validateMock = vi.fn();
const availabilityMock = vi.fn();
const createMock = vi.fn();
const submitMock = vi.fn();

vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({replace: replaceMock}),
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: ReactNode}) => <>{children}</>,
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 7}, can: () => true, permissionsReady: true}),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k}),
}));
vi.mock('@/hooks/useSiteInfo', () => ({
    useSiteInfo: () => ({rfqEnabled: true, requireEscrowBeforeStart: true, invoiceDueDays: 7}),
}));
vi.mock('@/hooks/useMarketplace', () => ({
    usePublicListingDetail: () => ({data: undefined}),
}));
vi.mock('@/hooks/useMissionWorkflow', () => ({
    useCustomerMissionWorkflow: () => ({
        validateMission: (...a: unknown[]) => validateMock(...a),
        availability: (...a: unknown[]) => availabilityMock(...a),
    }),
}));
vi.mock('@/hooks/useCustomerMissions', () => ({
    useServices: () => ({
        isError: false,
        isLoading: false,
        data: [{id: 1, code: 'AREA_INSPECTION', name: 'Area Inspection', active: true}],
        refetch: vi.fn(),
    }),
    useMissionActions: () => ({
        create: {mutateAsync: createMock, isPending: false},
        submit: {mutateAsync: submitMock, isPending: false},
    }),
}));
vi.mock('@/components/mission/customer/MissionFields', () => ({
    MissionFields: ({onChange, form}: {onChange: (v: unknown) => void; form: Record<string, unknown>}) => (
        <input
            aria-label="mission-title"
            value={String(form.title ?? '')}
            onChange={e => onChange({...form, title: e.target.value, locationName: 'HN', description: 'Desc'})}
        />
    ),
    MissionErrorSummary: ({errors}: {errors: Record<string, string | undefined>}) =>
        Object.keys(errors).length ? <div data-testid="field-err-summary">{Object.values(errors).join(',')}</div> : null,
    focusMissionErrors: vi.fn(),
}));
vi.mock('@/components/weather/MissionWeatherAdvisor', () => ({MissionWeatherAdvisor: () => null}));
vi.mock('@/components/airspace/MissionAirspaceAdvisor', () => ({MissionAirspaceAdvisor: () => null}));
vi.mock('@/components/mission/customer/SavedFlightSitesBar', () => ({
    SavedFlightSitesBar: () => null,
    applySavedSiteToForm: vi.fn(),
}));
vi.mock('@/components/mission/customer/MissionMarketplaceBanner', () => ({MissionMarketplaceBanner: () => null}));
vi.mock('@/components/mission/customer/MissionReviewSummaryList', () => ({
    MissionReviewSummaryList: ({form}: {form: {title: string}}) => <div data-testid="review-summary">{form.title}</div>,
}));

describe('CustomerMissionCreate', () => {
    afterEach(cleanup);
    beforeEach(() => {
        replaceMock.mockClear();
        validateMock.mockReset();
        availabilityMock.mockReset();
        createMock.mockReset();
        submitMock.mockReset();
    });

    it('surfaces server field validation errors on step 1, then advances to step 2 review and creates + submits mission', async () => {
        validateMock.mockRejectedValueOnce({fields: {title: 'Thiếu tiêu đề'}});
        render(<CreateMissionPage />);

        fireEvent.click(screen.getByRole('button', {name: 'missionCreate.review'}));
        await waitFor(() => expect(screen.getByTestId('field-err-summary').textContent).toContain('Thiếu tiêu đề'));

        fireEvent.change(screen.getByLabelText('mission-title'), {target: {value: 'Khảo sát nhà máy'}});
        validateMock.mockResolvedValueOnce(undefined);
        availabilityMock.mockResolvedValueOnce({available: true});
        createMock.mockResolvedValueOnce({id: 501});
        submitMock.mockResolvedValueOnce({id: 501});

        fireEvent.click(screen.getByRole('button', {name: 'missionCreate.review'}));
        await waitFor(() => expect(screen.getByTestId('review-summary').textContent).toBe('Khảo sát nhà máy'));

        fireEvent.click(screen.getByRole('button', {name: 'missionCreate.sendNow'}));
        await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
        expect(submitMock).toHaveBeenCalledWith(501);
        expect(replaceMock).toHaveBeenCalledWith('/customer/missions/501');
    });
});
