// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {ProviderDirectOrderCard} from '@/components/marketplace/escrow/ProviderDirectOrderCard';
import type {Mission} from '@/types/mission.types';

function renderCard(mission: Partial<Mission>, extra: Partial<Parameters<typeof ProviderDirectOrderCard>[0]> = {}) {
    const props = {
        mission: {id: 5, code: 'MSN-5', title: 'Đơn', status: 'PENDING_CONFIRMATION', ...mission} as Mission,
        myUavs: [],
        availablePilots: [{id: 7, fullName: 'Nguyễn An', licenseNumber: 'VN-UAV-1', status: 'AVAILABLE'}],
        handoverNote: '',
        requireEscrowBeforeStart: false,
        isResponding: false,
        isStarting: false,
        isCompleting: false,
        onSelectUav: vi.fn(),
        onSelectPilot: vi.fn(),
        onChangeHandoverNote: vi.fn(),
        onRespond: vi.fn(),
        onStart: vi.fn(),
        onComplete: vi.fn(),
        ...extra,
    };
    render(<ProviderDirectOrderCard {...props}/>);
    return props;
}

describe('ProviderDirectOrderCard', () => {
    afterEach(cleanup);

    it('offers the pilot picker (name + license, owner hint) and pilot conflict only while PENDING_PROVIDER', () => {
        const props = renderCard({providerResponseStatus: 'PENDING_PROVIDER'}, {pilotError: 'Kỹ sư trùng lịch'});
        const picker = screen.getByRole('combobox', {name: /Kỹ sư điều khiển/});
        expect(screen.getByRole('option', {name: 'Nguyễn An · VN-UAV-1'})).toBeTruthy();
        expect(screen.getByText('Để trống: chủ đội bay trực tiếp điều khiển')).toBeTruthy();
        expect(picker.getAttribute('aria-invalid')).toBe('true');
        expect(screen.getByRole('alert').textContent).toBe('Kỹ sư trùng lịch');
        fireEvent.change(picker, {target: {value: '7'}});
        expect(props.onSelectPilot).toHaveBeenCalledWith(7);
        fireEvent.change(picker, {target: {value: ''}});
        expect(props.onSelectPilot).toHaveBeenLastCalledWith(undefined);
        cleanup();

        renderCard({providerResponseStatus: 'ACCEPTED'});
        expect(screen.queryByRole('combobox', {name: /Kỹ sư điều khiển/})).toBeNull();
        expect(screen.queryByRole('button', {name: /Nhận đơn/})).toBeNull();
    });

    it('shows the complete action only while IN_PROGRESS, with the note error wired to the field', () => {
        renderCard({status: 'READY', providerResponseStatus: 'ACCEPTED'});
        expect(screen.queryByRole('button', {name: /Hoàn tất/})).toBeNull();
        cleanup();

        renderCard({status: 'IN_PROGRESS', providerResponseStatus: 'ACCEPTED'}, {handoverNoteError: 'Vui lòng nhập biên bản'});
        const note = screen.getByRole('textbox', {name: /Biên bản kết quả bàn giao/});
        expect(note.getAttribute('aria-invalid')).toBe('true');
        const describedBy = note.getAttribute('aria-describedby') ?? '';
        expect(document.getElementById(describedBy)?.textContent).toBe('Vui lòng nhập biên bản');
        expect(note.id).toBe('handover-note-5');
    });
});
