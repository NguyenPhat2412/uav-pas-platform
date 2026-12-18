import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen} from '@testing-library/react';
import {AssistantScreen} from '@/components/assistant/AssistantScreen';
import {AssistantLauncher} from '@/components/assistant/AssistantLauncher';
import {AssistantProvider, useAssistantThread} from '@/providers/AssistantContext';
import {renderWithProviders} from '../_setup/render';
import {loading, m, q} from '../_setup/query';
import {quota} from '../_setup/fixtures';
import {nav, router} from '../_setup/native-mocks';
import {resetAuth} from '../_setup/auth-mock';

const h = vi.hoisted(() => ({
    info: {} as Record<string, unknown>,
    chat: {} as Record<string, unknown>,
    quota: {} as Record<string, unknown>,
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/hooks/useCustomerBilling', () => ({useMyQuota: () => h.quota}));
vi.mock('@/hooks/useAssistant', () => ({
    useAssistantInfo: () => h.info,
    useAssistantChat: () => h.chat,
}));

function ThreadProbe() {
    useAssistantThread();
    return null;
}

describe('AssistantProvider, AssistantLauncher & AssistantScreen', () => {
    beforeEach(() => {
        resetAuth();
        nav.pathname = '/customer/home';
        h.quota = q(quota({planCode: 'PRO', allowSarAi: true}));
        h.info = q({
            enabled: true,
            modes: [
                {mode: 1, label: 'Nhanh'},
                {mode: 2, label: 'Chuyên sâu'},
            ],
        });
        h.chat = m({conversationId: 99, reply: '**Chào bạn!** # Hướng dẫn `UAV`'});
    });

    test('useAssistantThread throws outside AssistantProvider', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        expect(() => renderWithProviders(<ThreadProbe/>)).toThrow(/AssistantProvider/);
    });

    test('AssistantLauncher hides on non-root paths and navigates on customer/operations roots', () => {
        nav.pathname = '/customer/orders';
        const r1 = renderWithProviders(<AssistantLauncher/>);
        expect(screen.queryByRole('button')).toBeNull();
        r1.unmount();

        nav.pathname = '/customer/home';
        const r2 = renderWithProviders(<AssistantLauncher/>);
        fireEvent.click(screen.getByRole('button'));
        expect(router.push).toHaveBeenCalledWith('/customer/assistant');
        r2.unmount();

        nav.pathname = '/operations/missions';
        renderWithProviders(<AssistantLauncher/>);
        fireEvent.click(screen.getByRole('button'));
        expect(router.push).toHaveBeenCalledWith('/operations/assistant');
    });

    test('AssistantScreen: loading, disabled, FAQ click, composer send, mode switch, failed retry', () => {
        h.info = loading();
        renderWithProviders(<AssistantProvider><AssistantScreen/></AssistantProvider>).unmount();

        h.info = q({enabled: false, modes: []});
        const rDisabled = renderWithProviders(<AssistantProvider><AssistantScreen/></AssistantProvider>);
        fireEvent.click(screen.getByRole('button'));
        expect(router.replace).toHaveBeenCalledWith('/customer/support');
        rDisabled.unmount();

        router.replace.mockClear();
        const rOpsDisabled = renderWithProviders(<AssistantProvider><AssistantScreen portal="OPERATIONS"/></AssistantProvider>);
        fireEvent.click(screen.getByRole('button'));
        expect(router.replace).toHaveBeenCalledWith('/operations/support');
        rOpsDisabled.unmount();

        h.info = q({
            enabled: true,
            modes: [{mode: 1, label: 'Nhanh'}, {mode: 2, label: 'Chuyên sâu'}],
        });
        const r = renderWithProviders(<AssistantProvider><AssistantScreen/></AssistantProvider>);
        // Click a starter FAQ button -> dispatches turn & gets reply
        const buttons = screen.getAllByRole('button');
        fireEvent.click(buttons[0]);
        expect(screen.getByText(/Chào bạn!/)).toBeTruthy();

        // Switch mode chip and send custom prompt
        const modeBtn = screen.getByText('Chuyên sâu');
        fireEvent.click(modeBtn);

        // Simulate failed turn and retry
        let failOnce = true;
        h.chat = {
            ...m({conversationId: 100, reply: 'Đã gửi lại thành công'}),
            mutate: vi.fn((_vars: unknown, opts?: {onSuccess?: (r: unknown) => void; onError?: (e: Error) => void}) => {
                if (failOnce) {
                    failOnce = false;
                    opts?.onError?.(new Error('network'));
                } else {
                    opts?.onSuccess?.({conversationId: 100, reply: 'Đã gửi lại thành công'});
                }
            }),
        };
        r.rerender(<AssistantProvider><AssistantScreen/></AssistantProvider>);
        const input = screen.getByRole('textbox');
        fireEvent.change(input, {target: {value: 'Làm sao đặt bay?'}});
        fireEvent.click(screen.getByRole('button', {name: /gửi/i}));
        expect(screen.getByText(/Thử lại/)).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: /thử lại/i}));
        expect(screen.getByText('Đã gửi lại thành công')).toBeTruthy();
    });
});
