// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import EditMissionPage from '@/components/mission/customer/CustomerMissionEdit';

const replaceMock = vi.fn();
const updateAsyncMock = vi.fn();
const refetchMock = vi.fn();
let paramId = 'msn-10-10';
let missionQueryState: Record<string, unknown> = {};
let authState = {user: {id: 7}, can: () => true};

vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('next/navigation', () => ({
    useParams: () => ({id: paramId}),
    useRouter: () => ({replace: replaceMock}),
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: ReactNode}) => <>{children}</>,
}));
vi.mock('@/providers/AuthContext', () => ({useAuth: () => authState}));
vi.mock('@/providers/I18nContext', () => ({useI18n: () => ({t: (k: string) => k})}));
vi.mock('@/hooks/useCustomerMissions', () => ({
    useMission: () => missionQueryState,
    useServices: () => ({data: [{id: 1, code: 'AREA_INSPECTION', name: 'Area Inspection'}]}),
    useMissionActions: () => ({update: {mutateAsync: updateAsyncMock, isPending: false}}),
}));
vi.mock('@/components/mission/customer/MissionFields', () => ({
    MissionFields: ({form, onChange}: {form: Record<string, unknown>; onChange: (v: unknown) => void}) => (
        <input aria-label="edit-title" value={String(form.title ?? '')} onChange={e => onChange({...form, title: e.target.value})} />
    ),
    MissionErrorSummary: () => null,
    focusMissionErrors: vi.fn(),
}));
vi.mock('@/components/weather/MissionWeatherAdvisor', () => ({MissionWeatherAdvisor: () => null}));
vi.mock('@/components/airspace/MissionAirspaceAdvisor', () => ({MissionAirspaceAdvisor: () => null}));

const draftMission = {
    id: 10,
    code: 'MSN-10',
    title: 'Initial',
    description: 'Desc',
    missionType: 'AREA_INSPECTION',
    priority: 'NORMAL',
    status: 'DRAFT',
    customerId: 7,
    serviceId: 1,
    version: 2,
    requestedDate: '2026-06-01',
    startTime: '2026-06-01T08:00',
    expectedEndTime: '2026-06-01T10:00',
    locationName: 'Hà Nội',
};

describe('CustomerMissionEdit', () => {
    afterEach(cleanup);
    beforeEach(() => {
        paramId = 'msn-10-10';
        authState = {user: {id: 7}, can: () => true};
        replaceMock.mockClear();
        updateAsyncMock.mockReset();
        refetchMock.mockReset();
    });

    it('blocks non-owners and non-DRAFT missions from editing', () => {
        missionQueryState = {isLoading: false, data: {...draftMission, customerId: 999}, refetch: refetchMock};
        const {rerender} = render(<EditMissionPage />);
        expect(screen.getByRole('alert').textContent).toContain('missionEdit.notOwner');

        missionQueryState = {isLoading: false, data: {...draftMission, status: 'CONFIRMED'}, refetch: refetchMock};
        rerender(<EditMissionPage />);
        expect(screen.getByRole('alert').textContent).toContain('missionEdit.notDraft');
    });

    it('handles 409 optimistic version conflict via reloadDraft and saves updated draft with refreshed version', async () => {
        missionQueryState = {isLoading: false, data: draftMission, refetch: refetchMock};
        render(<EditMissionPage />);

        updateAsyncMock.mockRejectedValueOnce({status: 409});
        fireEvent.click(screen.getByRole('button', {name: 'missionEdit.saveChanges'}));
        await waitFor(() => expect(screen.getByText('missionEdit.reloadWarning')).toBeTruthy());

        refetchMock.mockResolvedValueOnce({isError: false, data: {...draftMission, version: 3, title: 'Fresh'}});
        fireEvent.click(screen.getByRole('button', {name: 'missionEdit.reloadDraft'}));
        await waitFor(() => expect((screen.getByLabelText('edit-title') as HTMLInputElement).value).toBe('Fresh'));

        updateAsyncMock.mockResolvedValueOnce({...draftMission, version: 4});
        fireEvent.click(screen.getByRole('button', {name: 'missionEdit.saveChanges'}));
        await waitFor(() => expect(updateAsyncMock).toHaveBeenCalledWith(expect.objectContaining({
            id: 10,
            expectedVersion: 3,
        })));
        expect(replaceMock).toHaveBeenCalledWith('/customer/missions/msn-10-10');
    });
});
