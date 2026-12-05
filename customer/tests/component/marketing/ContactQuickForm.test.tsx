// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ContactQuickForm} from '@/components/marketing/ContactQuickForm';
import {ApiError} from '@/lib/api';

const mutateMock = vi.fn();
const resetMock = vi.fn();
const saveTokenMock = vi.fn();
const openWidgetMock = vi.fn();
let mutationState: {isPending: boolean; error: unknown} = {isPending: false, error: null};

vi.mock('next/link', () => ({
    default: ({href, children, className}: {href: string; children: ReactNode; className?: string}) => (
        <a href={href} className={className}>{children}</a>
    ),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k)}),
}));
vi.mock('@/hooks/usePublicSupport', () => ({
    useCreatePublicSupportThread: () => ({
        mutate: (...args: unknown[]) => mutateMock(...args),
        reset: () => resetMock(),
        isPending: mutationState.isPending,
        error: mutationState.error,
    }),
    getSupportErrorMessage: (e: unknown) => (e instanceof Error ? e.message : 'err'),
    saveStoredSupportToken: (...args: unknown[]) => saveTokenMock(...args),
    openPublicSupportWidget: (...args: unknown[]) => openWidgetMock(...args),
}));

describe('ContactQuickForm', () => {
    afterEach(cleanup);
    beforeEach(() => {
        mutateMock.mockReset();
        resetMock.mockClear();
        saveTokenMock.mockClear();
        openWidgetMock.mockClear();
        mutationState = {isPending: false, error: null};
    });

    it('keeps submit disabled until name + contactInfo are filled, submits payload with scope tag, and shows confirmation screen', () => {
        mutateMock.mockImplementation((_payload: unknown, opts: {onSuccess: (s: unknown) => void}) => {
            opts.onSuccess({visitorToken: 'tok-99', code: 'SUP-99', fullName: 'Nguyễn An'});
        });

        render(<ContactQuickForm />);
        const submitBtn = screen.getByRole('button', {name: 'publicSite.contact.submitBtn'});
        expect((submitBtn as HTMLButtonElement).disabled).toBe(true);

        fireEvent.change(screen.getByLabelText(/publicSite\.contact\.fullNameLabel/), {target: {value: 'Nguyễn An'}});
        fireEvent.change(screen.getByLabelText(/publicSite\.contact\.contactInfoLabel/), {target: {value: '0909123456'}});
        fireEvent.change(screen.getByLabelText(/publicSite\.contact\.orgLabel/), {target: {value: 'Sky Co'}});
        fireEvent.change(screen.getByPlaceholderText('publicSite.contact.messagePlaceholder'), {target: {value: 'Cần khảo sát'}});
        expect((submitBtn as HTMLButtonElement).disabled).toBe(false);

        fireEvent.click(submitBtn);
        expect(mutateMock).toHaveBeenCalledWith(
            expect.objectContaining({
                fullName: 'Nguyễn An',
                contactInfo: '0909123456',
                organization: 'Sky Co',
                source: 'CONTACT_FORM',
                message: 'Cần khảo sát',
            }),
            expect.any(Object),
        );
        expect(saveTokenMock).toHaveBeenCalledWith('tok-99', {open: false});
        expect(screen.getAllByText(/SUP-99/).length).toBeGreaterThanOrEqual(1);

        fireEvent.click(screen.getByRole('button', {name: 'publicSite.contact.openChatBtn'}));
        expect(openWidgetMock).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', {name: 'publicSite.contact.sendAnotherBtn'}));
        expect(resetMock).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('button', {name: 'publicSite.contact.submitBtn'})).toBeTruthy();
    });

    it('renders server field errors and error banner when createThread fails', () => {
        mutationState = {
            isPending: false,
            error: new ApiError(400, 'Bad Request', 'Thiếu số điện thoại', undefined, undefined, {
                contactInfo: 'Số điện thoại không hợp lệ',
            }),
        };
        render(<ContactQuickForm />);
        expect(screen.getByRole('alert').textContent).toBe('Thiếu số điện thoại');
        expect(screen.getByText('Số điện thoại không hợp lệ')).toBeTruthy();
    });
});
