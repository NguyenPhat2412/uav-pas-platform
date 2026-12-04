// @vitest-environment jsdom
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {ProjectUpsertDialog} from '@/components/project/ProjectUpsertDialog';
import {ApiError} from '@/lib/api';

const createAsyncMock = vi.fn();
const updateAsyncMock = vi.fn();

vi.mock('@/providers/I18nContext', () => ({useI18n: () => ({t: (k: string) => k})}));
vi.mock('@/hooks/useDialogFocusTrap', () => ({useDialogFocusTrap: vi.fn()}));
vi.mock('@/hooks/useCustomerProjects', () => ({
    useProjectActions: () => ({
        createProject: {mutateAsync: createAsyncMock, isPending: false},
        updateProject: {mutateAsync: updateAsyncMock, isPending: false},
    }),
}));
vi.mock('@/components/mission/customer/LocationPicker', () => ({
    LocationPicker: () => <div data-testid="location-picker" />,
}));

describe('ProjectUpsertDialog', () => {
    beforeEach(() => {
        createAsyncMock.mockReset();
        updateAsyncMock.mockReset();
    });

    it('validates blank fields, handles 404 API error, and creates or updates projects cleanly', async () => {
        const onClose = vi.fn();
        const onSaved = vi.fn();
        const {rerender} = render(<ProjectUpsertDialog open={false} onClose={onClose} onSaved={onSaved} />);
        expect(screen.queryByRole('dialog')).toBeNull();

        rerender(<ProjectUpsertDialog open={true} onClose={onClose} onSaved={onSaved} />);
        fireEvent.submit(screen.getByRole('button', {name: 'common.save'}).closest('form')!);
        expect(screen.getByRole('alert').textContent).toBe('missionForm.checkErrors');

        fireEvent.change(screen.getByPlaceholderText('marketplaceShop.projectNamePlaceholder'), {target: {value: 'Solar Farm'}});
        fireEvent.change(screen.getByPlaceholderText('marketplaceShop.projectProvincePlaceholder'), {target: {value: 'Ninh Thuận'}});
        fireEvent.click(screen.getByRole('button', {name: /marketplaceShop\.stepArea/}));
        expect(screen.getByTestId('location-picker')).toBeTruthy();

        createAsyncMock.mockRejectedValueOnce(new ApiError(404, 'Not Found', 'Not found'));
        fireEvent.click(screen.getByRole('button', {name: 'common.save'}));
        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('marketplaceShop.bookingApiUnavailable'));

        const created = {id: 5, name: 'Solar Farm', province: 'Ninh Thuận'};
        createAsyncMock.mockResolvedValueOnce(created);
        fireEvent.click(screen.getByRole('button', {name: 'common.save'}));
        await waitFor(() => expect(onSaved).toHaveBeenCalledWith(created));
        expect(onClose).toHaveBeenCalledTimes(1);

        updateAsyncMock.mockResolvedValueOnce({...created, name: 'Solar Farm 2'});
        rerender(<ProjectUpsertDialog open={true} editingProject={created as never} onClose={onClose} onSaved={onSaved} />);
        fireEvent.click(screen.getByRole('button', {name: 'common.save'}));
        await waitFor(() => expect(updateAsyncMock).toHaveBeenCalledWith(expect.objectContaining({id: 5})));
    });
});
