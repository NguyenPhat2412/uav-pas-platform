// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
vi.mock('@/providers/AuthContext', () => ({useAuth: () => ({user: {id: 9}, can: (code: string) => code === 'MISSION_VIEW'})}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({locale: 'vi', t: (key: string) => key, formatDate: (value: string) => value, formatNumber: String}),
}));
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
        onUpsertPermit: vi.fn().mockResolvedValue({}),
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

    it('lets the fleet owner file the flight permit once the order is accepted', () => {
        const permit = {status: 'PENDING'} as Mission['permit'];
        renderCard({status: 'READY', providerResponseStatus: 'ACCEPTED', providerId: 3, operatorId: 77, permit});
        expect(screen.getByRole('button', {name: 'permit.actions.submitNew'})).toBeTruthy();
        cleanup();
        // Rescue missions exempted by staff need none.
        renderCard({status: 'READY', providerResponseStatus: 'ACCEPTED', providerId: 3, permit: {status: 'NOT_REQUIRED'} as Mission['permit']});
        expect(screen.queryByRole('button', {name: 'permit.actions.submitNew'})).toBeNull();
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
