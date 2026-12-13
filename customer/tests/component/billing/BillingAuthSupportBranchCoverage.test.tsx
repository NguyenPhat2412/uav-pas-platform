// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiError} from '@/lib/api';

const bm = vi.hoisted(() => ({
    planParam: 'PRO' as string | null,
    routerPush: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    toastInfo: vi.fn(),
    confirmVal: true,
    refreshBilling: vi.fn(),
    completeAuth: vi.fn(),
    quotaQuery: {isLoading: false, error: null as unknown, data: null as unknown},
    invoicesQuery: {isLoading: false, error: null as unknown, data: {content: [] as unknown[]}},
    plansQuery: {isLoading: false, isError: false, isSuccess: true, data: [] as unknown[], refetch: vi.fn()},
    transfer: {isPending: false, data: {enabled: true} as {enabled: boolean} | undefined},
    billingRealtime: {wsConnected: true, lastSettledInvoice: null as {invoiceId: number; invoiceCode: string; status: string; timestamp: string} | null},
    subscribeOpts: null as {onSuccess?: (inv?: unknown) => void; onError?: (err: unknown) => void} | null,
    subscribeState: {isPending: false, variables: null as string | null, mutate: vi.fn()},
    downloadOpts: null as {onError?: (err: unknown) => void} | null,
    downloadState: {isPending: false, variables: undefined as {id: number; code: string} | undefined, mutate: vi.fn()},
    emailOpts: null as {onSuccess?: (res: unknown) => void; onError?: (err: unknown) => void} | null,
    emailState: {isPending: false, variables: undefined as number | undefined, mutate: vi.fn()},
    storedSupportToken: null as string | null,
    supportPrefill: {fullName: 'Prefill Name', contactInfo: 'prefill@uav.vn', organization: 'UAV Co'},
    supportSession: {
        data: null as unknown,
        wsConnected: true,
        adminTyping: {isTyping: false, senderName: null},
        isPending: false,
        notifyVisitorTyping: vi.fn(),
    },
    createThreadMutate: vi.fn(),
    createThreadPending: false,
    sendMessageMutateAsync: vi.fn(async () => ({})),
    enqueue: vi.fn(),
    retryOutbox: vi.fn(),
    clearScope: vi.fn(),
    saveToken: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useSearchParams: () => new URLSearchParams(bm.planParam ? `plan=${bm.planParam}` : ''),
    useRouter: () => ({push: bm.routerPush, replace: vi.fn()}),
    usePathname: () => '/',
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${JSON.stringify(p)}` : k),
        formatCurrency: (n: number) => `${n} ₫`,
        formatDate: (v: Date | string) => String(v).slice(0, 10),
        formatNumber: (n: number) => String(n),
    }),
}));
vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...a: unknown[]) => bm.toastSuccess(...a),
        error: (...a: unknown[]) => bm.toastError(...a),
        info: (...a: unknown[]) => bm.toastInfo(...a),
    },
}));
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: vi.fn(async () => bm.confirmVal),
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({completeAuth: bm.completeAuth, user: null}),
}));
vi.mock('@/components/customer/CustomerLayout', () => ({
    PageGuard: ({children}: {children: ReactNode}) => <div data-testid="pg">{children}</div>,
}));
vi.mock('@/hooks/useCustomerBilling', () => ({
    useBilling: () => ({quota: bm.quotaQuery, invoices: bm.invoicesQuery, plans: bm.plansQuery}),
    useCustomerBillingRealtime: () => bm.billingRealtime,
    useRefreshCustomerBilling: () => bm.refreshBilling,
    useBankTransferStatus: () => bm.transfer,
    useSubscribePlan: (opts: typeof bm.subscribeOpts) => {
        bm.subscribeOpts = opts;
        return bm.subscribeState;
    },
    useDownloadInvoiceReceipt: (opts: typeof bm.downloadOpts) => {
        bm.downloadOpts = opts;
        return bm.downloadState;
    },
    useSendInvoiceEmail: (opts: typeof bm.emailOpts) => {
        bm.emailOpts = opts;
        return bm.emailState;
    },
}));
vi.mock('@/components/billing/ServicePlanCard', () => ({
    ServicePlanCards: ({plans, onSelect}: {plans: {code: string; name: string; price: number}[]; onSelect: (p: {code: string; name: string; price: number}) => void}) => (
        <div>
            {plans.map(p => (
                <button key={p.code} type="button" data-testid={`select-${p.code}`} onClick={() => onSelect(p)}>
                    {p.code}
                </button>
            ))}
        </div>
    ),
}));
vi.mock('@/components/billing/CustomerBillingInvoicesCard', () => ({
    CustomerBillingInvoicesCard: ({
        onPay,
        onDownloadReceipt,
        onSendEmail,
    }: {
        onPay: (inv: {id: number; code: string}) => void;
        onDownloadReceipt: (id: number, code: string) => void;
        onSendEmail: (id: number) => void;
    }) => (
        <div>
            <button type="button" data-testid="inv-pay" onClick={() => onPay({id: 77, code: 'INV-77'})}>pay</button>
            <button type="button" data-testid="inv-dl" onClick={() => onDownloadReceipt(77, 'INV-77')}>dl</button>
            <button type="button" data-testid="inv-mail" onClick={() => onSendEmail(77)}>mail</button>
        </div>
    ),
}));
vi.mock('@/components/billing/BankTransferDialog', () => ({
    BankTransferDialog: ({invoiceId, onClose}: {invoiceId: number; onClose: () => void}) => (
        <div data-testid="bank-dialog">
            <span>dialog-{invoiceId}</span>
            <button type="button" data-testid="close-bank-dialog" onClick={onClose}>close</button>
        </div>
    ),
}));

// AuthModalPopup step mocks so we can drive EVERY callback/branch of AuthModalPopup directly!
vi.mock('@/lib/experiments/ab-experiments', () => ({trackAbEvent: vi.fn()}));
vi.mock('@/hooks/useDialogFocusTrap', () => ({useDialogFocusTrap: vi.fn()}));
vi.mock('@/components/auth/steps/AuthLoginStep', () => ({
    AuthLoginStep: ({
        usernameOrEmail,
        invalid,
        onUsernameOrEmailChange,
        onOpenPasswordLogin,
        onForgotPassword,
        runAuthAction,
        onSignInResult,
    }: {
        usernameOrEmail: string;
        invalid: (name: string) => boolean | undefined;
        onUsernameOrEmailChange: (v: string) => void;
        onOpenPasswordLogin: () => void;
        onForgotPassword: () => void;
        runAuthAction: (fallback: string, fn: () => Promise<void>) => Promise<void>;
        onSignInResult: (res: unknown, fallbackEmail: string) => void;
    }) => (
        <div data-testid="step-login" data-invalid-email={String(invalid('email'))}>
            <input name="email" value={usernameOrEmail} onChange={e => onUsernameOrEmailChange(e.target.value)} />
            <button type="button" data-testid="btn-open-pw" onClick={onOpenPasswordLogin}>open-pw</button>
            <button type="button" data-testid="btn-forgot" onClick={onForgotPassword}>forgot</button>
            <button type="button" data-testid="btn-fail-field" onClick={() => void runAuthAction('fallback', async () => {
                throw new ApiError(400, 'Bad', 'Invalid', '/login', 'VAL', {email: 'Email sai'});
            })}>fail-field</button>
            <button type="button" data-testid="btn-fail-generic" onClick={() => void runAuthAction('fallback', async () => {
                throw new Error('Server down');
            })}>fail-generic</button>
            <button type="button" data-testid="btn-mfa-email-verify" onClick={() => onSignInResult({mfaRequired: true, mfaMethod: 'EMAIL_VERIFY', challengeToken: 'ct1', user: {email: 'a@b.vn'}}, 'fb@b.vn')}>mfa-ev</button>
            <button type="button" data-testid="btn-mfa-totp" onClick={() => onSignInResult({mfaRequired: true, mfaMethod: 'TOTP'}, 'fb@b.vn')}>mfa-totp</button>
            <button type="button" data-testid="btn-mfa-email" onClick={() => onSignInResult({mfaRequired: true, mfaMethod: 'EMAIL', maskedEmail: 'a***@b.vn'}, 'fb@b.vn')}>mfa-email</button>
            <button type="button" data-testid="btn-login-customer" onClick={() => onSignInResult({user: {role: 'ROLE_CUSTOMER'}}, 'fb@b.vn')}>login-cust</button>
            <button type="button" data-testid="btn-login-ops" onClick={() => onSignInResult({user: {role: 'ROLE_OPERATOR', username: 'op1'}}, 'fb@b.vn')}>login-ops</button>
            <button type="button" data-testid="btn-login-admin" onClick={() => onSignInResult({user: {role: 'ROLE_ADMIN', fullName: 'Admin'}}, 'fb@b.vn')}>login-admin</button>
        </div>
    ),
}));
vi.mock('@/components/auth/steps/AuthRegisterStep', () => ({
    AuthRegisterStep: ({onDraftChange, onOpenEmailSignup, onRegisteredChallenge}: {
        onDraftChange: (p: Record<string, string>) => void;
        onOpenEmailSignup: () => void;
        onRegisteredChallenge: (c: unknown) => void;
    }) => (
        <div data-testid="step-register">
            <button type="button" data-testid="btn-reg-draft" onClick={() => onDraftChange({fullName: 'Bob'})}>draft</button>
            <button type="button" data-testid="btn-reg-email" onClick={onOpenEmailSignup}>open-email</button>
            <button type="button" data-testid="btn-reg-challenge" onClick={() => onRegisteredChallenge({token: 't', email: 'e@x.vn', maskedEmail: 'e***', mfaMethod: 'EMAIL'})}>chal</button>
        </div>
    ),
}));
vi.mock('@/components/auth/steps/AuthVerificationStep', () => ({
    AuthVerificationStep: ({onPendingApproval, onBack}: {onPendingApproval: () => void; onBack: (v: string) => void}) => (
        <div data-testid="step-verify">
            <button type="button" data-testid="btn-pending-approval" onClick={onPendingApproval}>pending</button>
            <button type="button" data-testid="btn-verify-back" onClick={() => onBack('register')}>back-reg</button>
        </div>
    ),
}));
vi.mock('@/components/auth/steps/AuthPasswordRecoveryStep', () => ({
    AuthPasswordRecoveryStep: ({onResetChallengeIssued, onPasswordResetComplete}: {
        onResetChallengeIssued: (c: unknown) => void;
        onPasswordResetComplete: (id: string) => void;
    }) => (
        <div data-testid="step-recovery">
            <button type="button" data-testid="btn-reset-chal" onClick={() => onResetChallengeIssued({token: 'r', email: 'r@x.vn', maskedEmail: 'r***', mfaMethod: 'EMAIL'})}>reset-chal</button>
            <button type="button" data-testid="btn-reset-done" onClick={() => onPasswordResetComplete('r@x.vn')}>reset-done</button>
        </div>
    ),
}));
vi.mock('@/components/auth/steps/AuthPortalSelectStep', () => ({
    AuthPortalSelectStep: ({onSelectPortal}: {onSelectPortal: (d: string) => void}) => (
        <div data-testid="step-portal">
            <button type="button" data-testid="btn-pick-portal" onClick={() => onSelectPortal('/customer/dashboard')}>pick</button>
        </div>
    ),
}));

// PublicSupportWidget mocks
vi.mock('@/hooks/usePublicSupport', () => ({
    OPEN_SUPPORT_WIDGET_EVENT: 'uav:open-support',
    SUPPORT_SESSION_EVENT: 'uav:support-session',
    PUBLIC_SUPPORT_TOKEN_KEY: 'uav_public_support_token',
    readStoredSupportToken: () => bm.storedSupportToken,
    saveStoredSupportToken: (...a: unknown[]) => bm.saveToken(...a),
    getSupportErrorMessage: (e: unknown) => (e instanceof Error ? e.message : 'support-err'),
    usePublicSiteInfo: () => ({zaloPhone: '0901234567'}),
    useSupportVisitorPrefill: () => bm.supportPrefill,
    usePublicSupportSession: () => bm.supportSession,
    useCreatePublicSupportThread: () => ({mutate: bm.createThreadMutate, isPending: bm.createThreadPending}),
    useSendPublicSupportMessage: () => ({mutateAsync: bm.sendMessageMutateAsync, isPending: false}),
}));
vi.mock('@/hooks/useSupportOutbox', () => ({
    useSupportOutbox: () => ({outbox: [], enqueue: bm.enqueue, retry: bm.retryOutbox, clearScope: bm.clearScope}),
}));
vi.mock('@/components/support/PublicSupportLauncher', () => ({
    PublicSupportLauncher: ({onToggle, onOpen, unreadCount}: {onToggle: () => void; onOpen: () => void; unreadCount: number}) => (
        <div data-testid="support-launcher" data-unread={unreadCount}>
            <button type="button" data-testid="sup-toggle" onClick={onToggle}>toggle</button>
            <button type="button" data-testid="sup-open" onClick={onOpen}>open</button>
        </div>
    ),
}));
vi.mock('@/components/support/PublicSupportChatPanel', () => ({
    PublicSupportChatPanel: (props: {
        errorText: string | null;
        startDraft: {fullName: string; contactInfo: string; organization: string; message: string};
        replyDraft: string;
        quickTopics: readonly {topic: string; starterPrompt: string}[];
        onStartDraftChange: (p: Record<string, string>) => void;
        onSelectTopicChip: (opt: {topic: string; starterPrompt: string}) => void;
        onCreateSubmit: (e: React.FormEvent) => void;
        onReplyDraftChange: (v: string) => void;
        onSendReply: () => void;
        onResetSession: () => void;
        onClose: () => void;
    }) => (
        <div data-testid="support-panel">
            <span data-testid="sup-error">{props.errorText ?? ''}</span>
            <span data-testid="sup-reply-val">{props.replyDraft}</span>
            <span data-testid="sup-msg-val">{props.startDraft.message}</span>
            <button type="button" data-testid="sup-edit-fields" onClick={() => {
                props.onStartDraftChange({fullName: 'Custom'});
                props.onStartDraftChange({contactInfo: 'c@uav.vn'});
                props.onStartDraftChange({organization: 'Org X'});
                props.onStartDraftChange({message: 'Hello'});
            }}>edit</button>
            <button type="button" data-testid="sup-clear-fields" onClick={() => {
                props.onStartDraftChange({fullName: '', contactInfo: '', organization: '', message: ''});
            }}>clear</button>
            <button type="button" data-testid="sup-chip-0" onClick={() => props.onSelectTopicChip(props.quickTopics[0])}>chip0</button>
            <button type="button" data-testid="sup-chip-1" onClick={() => props.onSelectTopicChip(props.quickTopics[1])}>chip1</button>
            <form onSubmit={props.onCreateSubmit}>
                <button type="submit" data-testid="sup-submit">submit</button>
            </form>
            <button type="button" data-testid="sup-reply-set" onClick={() => props.onReplyDraftChange('Reply text')}>set-reply</button>
            <button type="button" data-testid="sup-reply-send" onClick={props.onSendReply}>send-reply</button>
            <button type="button" data-testid="sup-reset" onClick={props.onResetSession}>reset</button>
            <button type="button" data-testid="sup-close" onClick={props.onClose}>close</button>
        </div>
    ),
}));

import CustomerBillingPage from '@/components/billing/CustomerBillingPanel';
import {AuthModalPopup, openAuthModal} from '@/components/auth/modal/AuthModalPopup';
import {PublicSupportWidget} from '@/components/support/PublicSupportWidget';

describe('CustomerBillingPanel branch coverage', () => {
    beforeEach(() => {
        bm.planParam = 'PRO';
        bm.confirmVal = true;
        bm.toastSuccess.mockReset();
        bm.toastError.mockReset();
        bm.refreshBilling.mockReset();
        bm.quotaQuery = {isLoading: false, error: null, data: null};
        bm.invoicesQuery = {isLoading: false, error: null, data: {content: []}};
        bm.plansQuery = {isLoading: false, isError: false, isSuccess: true, data: [], refetch: vi.fn()};
        bm.transfer = {isPending: false, data: {enabled: true}};
        bm.billingRealtime = {wsConnected: true, lastSettledInvoice: null};
        bm.subscribeState = {isPending: false, variables: null, mutate: vi.fn()};
        bm.downloadState = {isPending: false, variables: undefined, mutate: vi.fn()};
        bm.emailState = {isPending: false, variables: undefined, mutate: vi.fn()};
    });
    afterEach(cleanup);

    it('covers loading, queryError+retry, plans loading/error/empty, high/low usage quota, realtime PAID toast, and mutation callbacks', async () => {
        // 1. Loading
        bm.quotaQuery.isLoading = true;
        const r1 = render(<CustomerBillingPage />);
        expect(screen.getByText('billingPage.loading')).toBeTruthy();
        r1.unmount();

        // 2. Non-Error queryError + plansQuery.isLoading
        bm.quotaQuery.isLoading = false;
        bm.quotaQuery.error = 'raw-fail';
        bm.plansQuery.isLoading = true;
        bm.plansQuery.isSuccess = false;
        const r2 = render(<CustomerBillingPage />);
        expect(screen.getByText('billingPage.unknownError')).toBeTruthy();
        fireEvent.click(screen.getByText('common.retry'));
        expect(bm.refreshBilling).toHaveBeenCalled();
        r2.unmount();

        // 3. Error queryError + plansQuery.isError + retry + transfer.isPending
        bm.quotaQuery.error = new Error('Quota failed');
        bm.plansQuery.isLoading = false;
        bm.plansQuery.isError = true;
        bm.transfer = {isPending: true, data: undefined};
        const r3 = render(<CustomerBillingPage />);
        expect(screen.getByText('Quota failed')).toBeTruthy();
        const retries = screen.getAllByText('common.retry');
        fireEvent.click(retries[retries.length - 1]);
        expect(bm.plansQuery.refetch).toHaveBeenCalled();
        r3.unmount();

        // 4. Quota > 80% with matching plan (allowSarAi=false), empty plans -> noPlans, realtime PAID toast, subscribe/download/email callbacks
        bm.quotaQuery.error = null;
        bm.quotaQuery.data = {
            planCode: 'PRO',
            planName: 'Pro',
            cycleEnd: undefined,
            concurrentUavsUsed: 2,
            concurrentUavsLimit: 5,
            flightHoursUsed: 90,
            flightHoursLimit: 100,
            flightHoursRemaining: 10,
        };
        bm.plansQuery = {
            isLoading: false,
            isError: false,
            isSuccess: true,
            data: [{code: 'PRO', name: 'Pro', price: 1_000_000, allowSarAi: false, maxConcurrentUavs: 5, billingCycle: 'MONTHLY'}],
            refetch: vi.fn(),
        };
        bm.billingRealtime = {wsConnected: true, lastSettledInvoice: {invoiceId: 55, invoiceCode: 'INV-55', status: 'PAID', timestamp: 't1'}};
        bm.subscribeState.isPending = true;
        bm.subscribeState.variables = 'PRO';
        bm.downloadState.isPending = true;
        bm.downloadState.variables = {id: 77, code: 'INV-77'};
        bm.emailState.isPending = true;
        bm.emailState.variables = 77;

        const r4 = render(<CustomerBillingPage />);
        expect(bm.toastSuccess).toHaveBeenCalledWith('payment.paidSuccess');

        // Trigger plan select with confirm=false then confirm=true
        bm.confirmVal = false;
        fireEvent.click(screen.getByTestId('select-PRO'));
        await Promise.resolve();
        bm.confirmVal = true;
        fireEvent.click(screen.getByTestId('select-PRO'));
        await waitFor(() => expect(bm.subscribeState.mutate).toHaveBeenCalledWith('PRO'));

        // Trigger invoice actions
        fireEvent.click(screen.getByTestId('inv-dl'));
        expect(bm.downloadState.mutate).toHaveBeenCalledWith({id: 77, code: 'INV-77'});
        fireEvent.click(screen.getByTestId('inv-mail'));
        expect(bm.emailState.mutate).toHaveBeenCalledWith(77);

        // Exercise subscribe/download/email callbacks directly
        act(() => {
            bm.subscribeOpts?.onSuccess?.(undefined);
            bm.subscribeOpts?.onSuccess?.({id: 88, code: 'INV-88'});
            bm.subscribeOpts?.onError?.(new Error('sub err'));
            bm.subscribeOpts?.onError?.('sub str');
            bm.downloadOpts?.onError?.(new Error('dl err'));
            bm.downloadOpts?.onError?.('dl str');
            bm.emailOpts?.onSuccess?.({invoiceCode: 'INV-77', recipientEmail: 'a@b.vn'});
            bm.emailOpts?.onError?.(new Error('mail err'));
            bm.emailOpts?.onError?.('mail str');
        });
        expect(screen.getByTestId('bank-dialog')).toBeTruthy();
        fireEvent.click(screen.getByTestId('close-bank-dialog'));
        expect(bm.refreshBilling).toHaveBeenCalledTimes(2);
        r4.unmount();

        // 5. Empty plans list + no matching currentPlan + low usage
        bm.planParam = null;
        bm.quotaQuery.data = {planCode: 'UNKNOWN', planName: 'Free', cycleEnd: '2026-12-31', concurrentUavsUsed: 0, concurrentUavsLimit: 1, flightHoursUsed: 10, flightHoursLimit: 100, flightHoursRemaining: 90};
        bm.plansQuery.data = [];
        render(<CustomerBillingPage />);
        fireEvent.click(screen.getByRole('button', {name: 'plans.changePlan'}));
        expect(screen.getByText('billingPage.noPlans')).toBeTruthy();
    });
});

describe('AuthModalPopup branch coverage', () => {
    beforeEach(() => {
        bm.routerPush.mockReset();
        bm.completeAuth.mockReset();
        bm.toastSuccess.mockReset();
        bm.toastInfo.mockReset();
    });
    afterEach(cleanup);

    it('covers all views, backdrop close, runAuthAction field/generic errors, MFA variants, portal routing & select-portal', async () => {
        render(<AuthModalPopup />);

        // Open with booking context & customer next path
        act(() => {
            openAuthModal('login', '/customer/missions', {title: 'Bay khảo sát', unitsSummary: '2 ha', totalFormatted: '2M ₫', escrowDays: 7});
        });
        expect(screen.getByTestId('step-login')).toBeTruthy();

        // Trigger field error & generic error in runAuthAction
        fireEvent.click(screen.getByTestId('btn-fail-field'));
        await waitFor(() => expect(screen.getByTestId('step-login').getAttribute('data-invalid-email')).toBe('true'));
        fireEvent.click(screen.getByTestId('btn-fail-generic'));
        await waitFor(() => expect(screen.getByText('Server down')).toBeTruthy());

        // Open password login + forgot password (non-email then email)
        fireEvent.click(screen.getByTestId('btn-open-pw'));
        fireEvent.click(screen.getByTestId('btn-forgot'));
        expect(screen.getByTestId('step-recovery')).toBeTruthy();
        fireEvent.click(screen.getByTestId('btn-reset-chal'));
        fireEvent.click(screen.getByTestId('btn-reset-done'));
        expect(screen.getByTestId('step-login')).toBeTruthy();

        // Set email with @ then go to forgot password
        fireEvent.change(document.querySelector('input[name="email"]')!, {target: {value: 'u@uav.vn'}});
        fireEvent.click(screen.getByTestId('btn-forgot'));
        fireEvent.click(screen.getByTestId('btn-reset-done'));

        // Trigger all 3 MFA flows + verification step callbacks
        fireEvent.click(screen.getByTestId('btn-mfa-email-verify'));
        expect(screen.getByTestId('step-verify')).toBeTruthy();
        fireEvent.click(screen.getByTestId('btn-pending-approval'));
        expect(screen.getByTestId('step-login')).toBeTruthy();

        fireEvent.click(screen.getByTestId('btn-mfa-totp'));
        fireEvent.click(screen.getByTestId('btn-pending-approval'));
        fireEvent.click(screen.getByTestId('btn-mfa-email'));
        fireEvent.click(screen.getByTestId('btn-verify-back'));
        expect(screen.getByTestId('step-register')).toBeTruthy();

        // Register step callbacks
        fireEvent.click(screen.getByTestId('btn-reg-draft'));
        fireEvent.click(screen.getByTestId('btn-reg-email'));
        fireEvent.click(screen.getByTestId('btn-reg-challenge'));
        expect(screen.getByTestId('step-verify')).toBeTruthy();
        fireEvent.click(screen.getByTestId('btn-pending-approval'));

        // Customer login with bookingContext & allowed /customer/missions next
        fireEvent.click(screen.getByTestId('btn-login-customer'));
        expect(bm.completeAuth).toHaveBeenCalled();

        // Re-open with unauthorized /admin path for customer -> falls back to customer home
        act(() => openAuthModal('login', '/admin/users'));
        fireEvent.click(screen.getByTestId('btn-login-customer'));

        // Re-open with /operations/missions for operator
        act(() => openAuthModal('login', '/operations/missions'));
        fireEvent.click(screen.getByTestId('btn-login-ops'));

        // Re-open with no next for ROLE_ADMIN -> multi-portal select-portal view
        act(() => openAuthModal('login'));
        fireEvent.click(screen.getByTestId('btn-login-admin'));
        expect(screen.getByTestId('step-portal')).toBeTruthy();
        fireEvent.click(screen.getByTestId('btn-pick-portal'));

        // Backdrop mouseDown closes modal
        act(() => openAuthModal('login'));
        const dialog = screen.getByRole('dialog');
        fireEvent.mouseDown(dialog);
        expect(screen.queryByRole('dialog')).toBeNull();
    });
});

describe('PublicSupportWidget branch coverage', () => {
    beforeEach(() => {
        bm.storedSupportToken = null;
        bm.createThreadMutate.mockReset();
        bm.enqueue.mockReset();
        bm.clearScope.mockReset();
        bm.saveToken.mockReset();
        bm.supportSession = {
            data: null,
            wsConnected: true,
            adminTyping: {isTyping: false, senderName: null},
            isPending: false,
            notifyVisitorTyping: vi.fn(),
        };
    });
    afterEach(cleanup);

    it('covers window events, storage sync, Escape key, prefill edits, topic chips, create/error, reply, reset, and launcher toggles', () => {
        render(<PublicSupportWidget mode="portal" />);

        // Launcher toggle & open
        fireEvent.click(screen.getByTestId('sup-toggle'));
        expect(screen.getByTestId('support-panel')).toBeTruthy();
        fireEvent.click(screen.getByTestId('sup-close'));
        expect(screen.queryByTestId('support-panel')).toBeNull();
        fireEvent.click(screen.getByTestId('sup-open'));
        expect(screen.getByTestId('support-panel')).toBeTruthy();

        // Escape closes, non-Escape ignored
        fireEvent.keyDown(window, {key: 'Enter'});
        expect(screen.getByTestId('support-panel')).toBeTruthy();
        fireEvent.keyDown(window, {key: 'Escape'});
        expect(screen.queryByTestId('support-panel')).toBeNull();

        // OPEN_SUPPORT_WIDGET_EVENT without token sets topic/prompt
        act(() => {
            window.dispatchEvent(new CustomEvent('uav:open-support', {detail: {topic: 'PRICING_PLAN', prompt: 'Báo giá'}}));
        });
        expect(screen.getByTestId('sup-msg-val').textContent).toBe('Báo giá');

        // Chip select when custom message exists keeps message; when empty/starter replaces message
        fireEvent.click(screen.getByTestId('sup-chip-0'));
        expect(screen.getByTestId('sup-msg-val').textContent).toBe('Báo giá');
        fireEvent.click(screen.getByTestId('sup-clear-fields'));
        fireEvent.click(screen.getByTestId('sup-chip-0'));
        fireEvent.click(screen.getByTestId('sup-chip-1'));

        // Empty submit ignored
        fireEvent.click(screen.getByTestId('sup-clear-fields'));
        fireEvent.click(screen.getByTestId('sup-submit'));
        expect(bm.createThreadMutate).not.toHaveBeenCalled();

        // Edit fields & submit -> test onError & onSuccess
        fireEvent.click(screen.getByTestId('sup-edit-fields'));
        bm.createThreadMutate.mockImplementationOnce((_payload: unknown, opts: {onError: (e: Error) => void}) => opts.onError(new Error('Create failed')));
        fireEvent.click(screen.getByTestId('sup-submit'));
        expect(screen.getByTestId('sup-error').textContent).toBe('Create failed');

        bm.createThreadMutate.mockImplementationOnce((_payload: unknown, opts: {onSuccess: (s: {visitorToken: string}) => void}) => opts.onSuccess({visitorToken: 'tok-created'}));
        fireEvent.click(screen.getByTestId('sup-submit'));
        expect(bm.saveToken).toHaveBeenCalledWith('tok-created', {open: true});

        // SUPPORT_SESSION_EVENT (null ignored, then valid token)
        act(() => {
            window.dispatchEvent(new CustomEvent('uav:support-session', {detail: null}));
            window.dispatchEvent(new CustomEvent('uav:support-session', {detail: {visitorToken: 'tok-live', open: true}}));
        });

        // OPEN_SUPPORT_WIDGET_EVENT with active token sets replyDraft
        act(() => {
            window.dispatchEvent(new CustomEvent('uav:open-support', {detail: {prompt: 'Follow up'}}));
        });
        expect(screen.getByTestId('sup-reply-val').textContent).toBe('Follow up');

        // Reply change & send & reset
        fireEvent.click(screen.getByTestId('sup-reply-set'));
        fireEvent.click(screen.getByTestId('sup-reply-send'));
        expect(bm.enqueue).toHaveBeenCalled();
        fireEvent.click(screen.getByTestId('sup-reply-send')); // empty reply ignored
        fireEvent.click(screen.getByTestId('sup-reset'));
        expect(bm.clearScope).toHaveBeenCalled();

        // Storage event for token key & unrelated key
        act(() => {
            window.dispatchEvent(new StorageEvent('storage', {key: 'other_key', newValue: 'x'}));
            window.dispatchEvent(new StorageEvent('storage', {key: 'uav_public_support_token', newValue: ' tok-sync '}));
            window.dispatchEvent(new StorageEvent('storage', {key: 'uav_public_support_token', newValue: ''}));
        });
    });
});
