// @vitest-environment jsdom
import {cleanup, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {ProviderOrderCard, type ProviderOrderCardProps} from '@/components/marketplace/provider/ProviderOrderCard';
import type {Mission} from '@/types/mission.types';

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (key: string) => key}),
}));
vi.mock('next/link', () => ({
    default: ({href, children}: {href: string; children: ReactNode}) => <a href={href}>{children}</a>,
}));

const noop = () => undefined;

function renderCard(mission: Partial<Mission>, extra: Partial<ProviderOrderCardProps> = {}) {
    const props: ProviderOrderCardProps = {
        mission: {id: 9, code: 'ORD-9', title: 'Đơn', status: 'PENDING_CONFIRMATION', ...mission} as Mission,
        tab: 'PENDING_ACCEPT',
        uavs: [],
        pilots: [
            {id: 1, fullName: 'Nguyễn An', licenseNumber: 'VN-UAV-1', status: 'AVAILABLE'},
            {id: 2, fullName: 'Trần Bình', status: 'IN_FLIGHT'},
        ],
        selectedUavId: '',
        selectedPilotId: '',
        hasAssignmentChanged: false,
        rejecting: false,
        rejectReason: '',
        handoverNote: '',
        equipmentCondition: '',
        uploading: false,
        uploadedNames: [],
        responding: false,
        assigning: false,
        starting: false,
        completing: false,
        onSelectUav: noop,
        onSelectPilot: noop,
        onToggleReject: noop,
        onRejectReasonChange: noop,
        onRespond: noop,
        onAssign: noop,
        onStartSimulation: noop,
        onHandoverNoteChange: noop,
        onEquipmentConditionChange: noop,
        onUploadDeliverable: noop,
        onComplete: noop,
        ...extra,
    };
    return render(<ProviderOrderCard {...props}/>);
}

describe('ProviderOrderCard action visibility', () => {
    afterEach(cleanup);

    it('PENDING_PROVIDER: accept + decline, AVAILABLE pilots only (name · license), owner hint and inline pilot error', () => {
        renderCard({providerResponseStatus: 'PENDING_PROVIDER'}, {pilotError: 'Kỹ sư trùng lịch'});
        expect(screen.getByRole('button', {name: /orders\.card\.accept/})).toBeTruthy();
        expect(screen.getByRole('button', {name: /orders\.card\.reject/})).toBeTruthy();
        const options = screen.getAllByRole('option').map(o => o.textContent);
        expect(options).toEqual(['opsMarketplace.orders.card.ownerPilot', 'Nguyễn An · VN-UAV-1']);
        expect(screen.getByText('opsMarketplace.orders.card.ownerPilotHint')).toBeTruthy();
        const picker = screen.getByRole('combobox', {name: /selectPilot/});
        expect(picker.getAttribute('aria-invalid')).toBe('true');
        expect(screen.getByRole('alert').textContent).toBe('Kỹ sư trùng lịch');
    });

    it('ACCEPTED before flight: decline only, no accept and no pilot picker', () => {
        renderCard({providerResponseStatus: 'ACCEPTED'});
        expect(screen.queryByRole('button', {name: /orders\.card\.accept/})).toBeNull();
        expect(screen.getByRole('button', {name: /orders\.card\.reject/})).toBeTruthy();
        expect(screen.queryByRole('combobox', {name: /selectPilot/})).toBeNull();
    });

    it('DECLINED / unknown response: no respond actions', () => {
        renderCard({providerResponseStatus: 'DECLINED'});
        expect(screen.queryByRole('button', {name: /orders\.card\.(accept|reject)/})).toBeNull();
    });

    it('keeps a busy pilot that is already assigned visible in the waiting-flight picker', () => {
        renderCard({status: 'CONFIRMED', providerResponseStatus: 'ACCEPTED'}, {tab: 'WAITING_FLIGHT', selectedPilotId: 2});
        expect(screen.getAllByRole('option').map(o => o.textContent)).toContain('Trần Bình');
        expect(screen.queryByRole('button', {name: /orders\.card\.completeOrder/})).toBeNull();
    });

    it('IN_FLIGHT: complete action with the note error wired to the field', () => {
        renderCard({status: 'IN_PROGRESS', providerResponseStatus: 'ACCEPTED'}, {
            tab: 'IN_FLIGHT',
            handoverNoteError: 'Nhập biên bản',
        });
        expect(screen.getByRole('button', {name: /orders\.card\.completeOrder/})).toBeTruthy();
        const note = screen.getByPlaceholderText('opsMarketplace.orders.card.handoverPlaceholder');
        expect(note.id).toBe('handover-note-9');
        expect(note.getAttribute('aria-invalid')).toBe('true');
        expect(document.getElementById(note.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Nhập biên bản');
    });
});
