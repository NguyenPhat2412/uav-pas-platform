// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import CustomerProjectsPage from '@/components/project/CustomerProjectsView';

const deleteAsyncMock = vi.fn();
let projectsState: Record<string, unknown> = {};

vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('next/navigation', () => ({
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: ReactNode}) => <>{children}</>,
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string) => k, formatDate: (v: string) => v.slice(0, 10)}),
}));
vi.mock('@/hooks/useCustomerProjects', () => ({
    useCustomerProjects: () => projectsState,
    useProjectActions: () => ({
        deleteProject: {mutateAsync: deleteAsyncMock, isPending: false},
    }),
}));
vi.mock('@/hooks/useCustomerMissions', () => ({
    useMissions: () => ({
        isLoading: false,
        data: {content: [{id: 88, code: 'MSN-88', title: 'Bay định kỳ', status: 'COMPLETED', startTime: '2026-05-01T08:00:00'}]},
    }),
}));
vi.mock('@/components/project/ProjectSubscriptionsSection', () => ({
    ProjectSubscriptionsSection: ({projectId}: {projectId: number}) => <div data-testid="subs-section">subs:{projectId}</div>,
}));
vi.mock('@/components/project/ProjectZoneMapPreview', () => ({
    ProjectZoneMapPreview: () => <div data-testid="zone-preview" />,
}));
vi.mock('@/components/project/ProjectUpsertDialog', () => ({
    ProjectUpsertDialog: ({open}: {open: boolean}) => (open ? <div data-testid="upsert-dialog" /> : null),
}));

describe('CustomerProjectsView', () => {
    afterEach(cleanup);
    beforeEach(() => deleteAsyncMock.mockReset());

    it('shows empty state CTA when user has no projects', () => {
        projectsState = {isLoading: false, isError: false, data: {content: []}};
        render(<CustomerProjectsPage />);
        expect(screen.getByText('marketplaceShop.emptyProjectsTitle')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'marketplaceShop.emptyProjectsFirstCta'}));
        expect(screen.getByTestId('upsert-dialog')).toBeTruthy();
    });

    it('renders project list, linked orders, edit dialog trigger, and two-step delete confirmation', async () => {
        deleteAsyncMock.mockResolvedValueOnce(undefined);
        projectsState = {
            isLoading: false,
            isError: false,
            data: {
                content: [
                    {id: 1, name: 'Solar Bình Dương', province: 'Bình Dương', note: 'Phase 1'},
                    {id: 2, name: 'Cầu Nhật Tân', province: 'Hà Nội'},
                ],
            },
        };
        render(<CustomerProjectsPage />);
        expect(screen.getByTestId('subs-section').textContent).toBe('subs:1');
        expect(screen.getByText('MSN-88')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /Cầu Nhật Tân/}));
        expect(screen.getByTestId('subs-section').textContent).toBe('subs:2');

        fireEvent.click(screen.getByRole('button', {name: 'marketplaceShop.deleteProjectBtn'}));
        expect(screen.getByText('marketplaceShop.confirmDeleteProject')).toBeTruthy();
        const deleteButtons = screen.getAllByRole('button', {name: 'marketplaceShop.deleteProjectBtn'});
        fireEvent.click(deleteButtons[deleteButtons.length - 1]);
        await waitFor(() => expect(deleteAsyncMock).toHaveBeenCalledWith(2));
    });
});
