// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const h = vi.hoisted(() => ({
    subsQuery: {
        data: {content: [] as Record<string, unknown>[]},
        isLoading: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
    },
    updateSubMutate: vi.fn(async () => ({})),
    cancelSubMutate: vi.fn(async () => ({})),
    downloadReceiptMutate: vi.fn(),
    quotaQuery: {
        isPending: false,
        data: {planCode: 'BASIC', planName: 'Gói Cơ bản', allowSarAi: false} as Record<string, unknown> | undefined,
    },
    user: {role: 'CUSTOMER'} as { role: string } | null,
    openSupport: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    qrShouldFail: false,
    printInvoice: vi.fn(),
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: { href: string; children: ReactNode } & Record<string, unknown>) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('next/image', () => ({
    default: ({alt, src, className}: { alt: string; src: string; className?: string }) => {
        // eslint-disable-next-line @next/next/no-img-element
        return <img alt={alt} src={src} className={className}/>;
    },
}));

vi.mock('leaflet/dist/leaflet.css', () => ({}));

vi.mock('leaflet', () => {
    const chain = () => {
        const obj = {
            addTo: vi.fn(() => obj),
            bindTooltip: vi.fn(() => obj),
            clearLayers: vi.fn(),
            remove: vi.fn(),
        };
        return obj;
    };
    const makeMap = () => {
        const m = {
            setView: vi.fn(() => m),
            fitBounds: vi.fn(() => m),
            invalidateSize: vi.fn(),
            remove: vi.fn(),
        };
        return m;
    };
    return {
        default: {
            map: vi.fn(() => makeMap()),
            layerGroup: vi.fn(() => chain()),
            tileLayer: vi.fn(() => chain()),
            polygon: vi.fn(() => chain()),
            polyline: vi.fn(() => chain()),
            circle: vi.fn(() => chain()),
            circleMarker: vi.fn(() => chain()),
            marker: vi.fn(() => chain()),
            divIcon: vi.fn((o: unknown) => o),
            latLngBounds: vi.fn(() => ({pad: vi.fn(() => ({}))})),
        },
        map: vi.fn(() => makeMap()),
        layerGroup: vi.fn(() => chain()),
        tileLayer: vi.fn(() => chain()),
        polygon: vi.fn(() => chain()),
        polyline: vi.fn(() => chain()),
        circle: vi.fn(() => chain()),
        circleMarker: vi.fn(() => chain()),
        marker: vi.fn(() => chain()),
        divIcon: vi.fn((o: unknown) => o),
        latLngBounds: vi.fn(() => ({pad: vi.fn(() => ({}))})),
    };
});

vi.mock('qrcode', () => ({
    default: {
        toDataURL: vi.fn(async () => {
            if (h.qrShouldFail) throw new Error('QR error');
            return 'data:image/png;base64,MOCKQR';
        }),
    },
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, unknown>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatNumber: (n: number) => String(n),
        formatCurrency: (n: number) => `${n} VND`,
        formatDate: (v: string) => `DATE(${v})`,
    }),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: h.user}),
}));

vi.mock('@/providers/ToastContext', () => ({
    toast: {
        success: (...args: unknown[]) => h.toastSuccess(...args),
        error: (...args: unknown[]) => h.toastError(...args),
    },
}));

vi.mock('@/hooks/useCustomerProjects', () => ({
    useProjectSubscriptions: () => h.subsQuery,
    useProjectActions: () => ({
        updateSubscription: {isPending: false, mutateAsync: h.updateSubMutate},
        cancelSubscription: {isPending: false, mutateAsync: h.cancelSubMutate},
    }),
}));

vi.mock('@/hooks/useCustomerBilling', () => ({
    useDownloadInvoiceReceipt: (opts?: { onError?: (err: unknown) => void }) => ({
        isPending: false,
        mutate: (arg: { id: number; code: string }) => {
            h.downloadReceiptMutate(arg);
            if (arg.id === 999) opts?.onError?.(new Error('PDF failed'));
        },
    }),
    useMyQuota: () => h.quotaQuery,
}));

vi.mock('@/hooks/usePublicSupport', () => ({
    openPublicSupportWidget: (...args: unknown[]) => h.openSupport(...args),
}));

vi.mock('@/lib/map-config', async importOriginal => {
    const actual = await importOriginal<typeof import('@/lib/map-config')>();
    return {
        ...actual,
        useMapConfig: () => ({
            config: {defaultCenter: [10.77, 106.66] as [number, number], defaultZoom: 11, showScaleBar: false},
            basemap: actual.MAP_BASEMAP_ORDER[0],
            setBasemap: vi.fn(),
        }),
    };
});

vi.mock('@/utils/invoice-print', async importOriginal => {
    const actual = await importOriginal<typeof import('@/utils/invoice-print')>();
    return {
        ...actual,
        printInvoice: (...args: unknown[]) => h.printInvoice(...args),
    };
});

import {ApiError} from '@/lib/api';
import {ProjectSubscriptionsSection} from '@/components/project/ProjectSubscriptionsSection';
import {ProjectZoneMapPreview} from '@/components/project/ProjectZoneMapPreview';
import {BankTransferBody} from '@/components/billing/BankTransferBody';
import {BankTransferUnconfiguredState} from '@/components/billing/BankTransferUnconfiguredState';
import {PlanUpgradeGate} from '@/components/billing/PlanUpgradeGate';
import {PublicSupportChatPanel} from '@/components/support/PublicSupportChatPanel';
import {SupportMessageStatusRow} from '@/components/support/SupportMessageStatusRow';
import {PublicSupportLauncher} from '@/components/support/PublicSupportLauncher';
import {ZaloBrandIcon} from '@/components/support/ZaloBrandIcon';
import type {BankTransferInstructions} from '@/types/billing.types';

beforeEach(() => {
    h.subsQuery = {data: {content: []}, isLoading: false, isError: false, error: null, refetch: vi.fn()};
    h.updateSubMutate.mockReset().mockResolvedValue({});
    h.cancelSubMutate.mockReset().mockResolvedValue({});
    h.downloadReceiptMutate.mockReset();
    h.quotaQuery = {isPending: false, data: {planCode: 'BASIC', planName: 'Gói Cơ bản', allowSarAi: false}};
    h.user = {role: 'CUSTOMER'};
    h.openSupport.mockReset();
    h.toastSuccess.mockReset();
    h.toastError.mockReset();
    h.qrShouldFail = false;
    h.printInvoice.mockReset();
    Element.prototype.scrollTo = vi.fn();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('ProjectSubscriptionsSection & ProjectZoneMapPreview', () => {
    it('covers loading, error (404 & generic), empty, populated, pause/resume, reschedule, cancel and action error', async () => {
        h.subsQuery = {data: {content: []}, isLoading: true, isError: false, error: null, refetch: vi.fn()};
        const {rerender} = render(<ProjectSubscriptionsSection projectId={10}/>);
        expect(screen.getByRole('status')).toBeTruthy();

        h.subsQuery = {data: {content: []}, isLoading: false, isError: true, error: new ApiError(404, 'Not Found', 'missing'), refetch: vi.fn()};
        rerender(<ProjectSubscriptionsSection projectId={10}/>);
        expect(screen.getByText('marketplaceShop.bookingApiUnavailable')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'common.retry'}));
        expect(h.subsQuery.refetch).toHaveBeenCalled();

        h.subsQuery = {data: {content: []}, isLoading: false, isError: false, error: null, refetch: vi.fn()};
        rerender(<ProjectSubscriptionsSection projectId={10}/>);
        expect(screen.getByText('marketplaceShop.emptySubscriptions')).toBeTruthy();

        h.subsQuery = {
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
            data: {
                content: [
                    {
                        id: 1,
                        listingId: 100,
                        listingTitle: 'Weekly Thermal Patrol',
                        scheduleType: 'WEEKLY',
                        status: 'ACTIVE',
                        startDate: '2026-06-10T08:00:00Z',
                        estimatedTotalVnd: 15000000,
                    },
                    {
                        id: 2,
                        listingId: 101,
                        listingTitle: 'Monthly Orthomosaic',
                        scheduleType: 'MONTHLY',
                        status: 'PAUSED',
                        startDate: null,
                        estimatedTotalVnd: null,
                    },
                    {
                        id: 3,
                        listingId: 102,
                        listingTitle: null,
                        scheduleType: 'ONCE',
                        status: 'ENDED',
                        startDate: '2026-05-01T08:00:00Z',
                        estimatedTotalVnd: 5000000,
                    },
                ],
            },
        };
        rerender(<ProjectSubscriptionsSection projectId={10}/>);
        expect(screen.getByText('Weekly Thermal Patrol')).toBeTruthy();
        expect(screen.getByText('#102')).toBeTruthy();

        // Pause active sub & resume paused sub
        fireEvent.click(screen.getByRole('button', {name: 'marketplaceShop.pauseAction'}));
        await waitFor(() => expect(h.updateSubMutate).toHaveBeenCalled());

        fireEvent.click(screen.getByRole('button', {name: 'marketplaceShop.resumeAction'}));
        await waitFor(() => expect(h.updateSubMutate).toHaveBeenCalledTimes(2));

        // Reschedule panel open, edit fields, save
        const rescheduleBtns = screen.getAllByRole('button', {name: 'marketplaceShop.rescheduleAction'});
        fireEvent.click(rescheduleBtns[0]);
        fireEvent.change(screen.getByLabelText('marketplaceShop.scheduleType'), {target: {value: 'MONTHLY'}});
        fireEvent.change(screen.getByLabelText('marketplaceShop.startDate'), {target: {value: '2026-07-01'}});
        fireEvent.click(screen.getByRole('button', {name: 'common.save'}));
        await waitFor(() => expect(h.updateSubMutate).toHaveBeenCalledTimes(3));

        // Cancel opens inline confirmation, then confirming triggers 404 error alert
        h.cancelSubMutate.mockRejectedValueOnce(new ApiError(404, 'Not Found', 'nope'));
        fireEvent.click(screen.getAllByRole('button', {name: 'marketplaceShop.cancelSubAction'})[0]);
        const confirmButtons = screen.getAllByRole('button', {name: 'marketplaceShop.cancelSubAction'});
        fireEvent.click(confirmButtons[confirmButtons.length - 1]);
        await waitFor(() => expect(h.cancelSubMutate).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(screen.getByText('marketplaceShop.bookingApiUnavailable')).toBeTruthy());
    });

    it('renders ProjectZoneMapPreview for null, polygon GeoJSON, and point GeoJSON', async () => {
        const {container, rerender} = render(<ProjectZoneMapPreview areaGeoJson={null}/>);
        expect(container.firstChild).toBeNull();

        const polygonGeoJson = JSON.stringify({
            type: 'Polygon',
            coordinates: [[[106.66, 10.77], [106.67, 10.77], [106.67, 10.78], [106.66, 10.77]]],
        });
        rerender(<ProjectZoneMapPreview areaGeoJson={polygonGeoJson}/>);
        expect(screen.getByLabelText('missionMonitor.planTitle')).toBeTruthy();

        const pointGeoJson = JSON.stringify({
            type: 'Point',
            coordinates: [106.66, 10.77],
        });
        await waitFor(() => {
            rerender(<ProjectZoneMapPreview areaGeoJson={pointGeoJson}/>);
        });
    });
});

describe('BankTransferBody, BankTransferUnconfiguredState & PlanUpgradeGate', () => {
    const baseTransfer: BankTransferInstructions = {
        invoiceId: 77,
        invoiceCode: 'INV-2026-077',
        status: 'PENDING',
        bankBin: '970415',
        bankName: 'VietinBank',
        accountNumber: '113002888999',
        accountName: 'CONG TY UAV PAS',
        transferContent: 'UAVPAS INV2026077',
        qrPayload: '000201010212',
        itemName: 'Pro Plan',
        flightHours: 12.5,
        subtotal: 5000000,
        vatRate: 0.1,
        vat: 500000,
        total: 5500000,
        issuedAt: '2026-06-01T00:00:00Z',
        dueDate: '2026-06-15T00:00:00Z',
    };

    it('renders BankTransferBody in PENDING (ws/polling) and PAID states, copies fields, downloads receipt, prints and contacts admin', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText}});
        const onCheckNow = vi.fn().mockResolvedValue(undefined);
        const onClose = vi.fn();

        const {rerender} = render(
            <BankTransferBody
                data={baseTransfer}
                wsConnected
                isChecking={false}
                onCheckNow={onCheckNow}
                onClose={onClose}
            />,
        );

        await waitFor(() => {
            expect(screen.getByAltText(/payment\.qrAlt/)).toBeTruthy();
        });

        // Copy buttons (account, amount, content)
        const copyBtns = screen.getAllByRole('button', {name: /payment\.copy/});
        for (const btn of copyBtns) {
            fireEvent.click(btn);
        }
        await waitFor(() => expect(h.toastSuccess).toHaveBeenCalled());

        // Copy failure branch
        writeText.mockRejectedValueOnce(new Error('denied'));
        fireEvent.click(copyBtns[0]);
        await waitFor(() => expect(h.toastError).toHaveBeenCalled());

        // Check now, Contact admin, Download receipt, Print
        fireEvent.click(screen.getByRole('button', {name: 'payment.checkNow'}));
        expect(onCheckNow).toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', {name: 'payment.contactAdminReconcile'}));
        expect(onClose).toHaveBeenCalled();
        expect(h.openSupport).toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', {name: 'payment.downloadPdf'}));
        expect(h.downloadReceiptMutate).toHaveBeenCalledWith({id: 77, code: 'INV-2026-077'});

        fireEvent.click(screen.getByRole('button', {name: 'payment.print'}));
        expect(h.printInvoice).toHaveBeenCalled();

        // Polling + QR error
        h.qrShouldFail = true;
        rerender(
            <BankTransferBody
                data={{...baseTransfer, invoiceId: 999, qrPayload: 'BAD'}}
                wsConnected={false}
                isChecking
                onCheckNow={onCheckNow}
                onClose={onClose}
            />,
        );
        fireEvent.click(screen.getByRole('button', {name: 'payment.downloadPdf'}));
        await waitFor(() => expect(h.toastError).toHaveBeenCalledWith('PDF failed'));

        // PAID state
        rerender(
            <BankTransferBody
                data={{...baseTransfer, status: 'PAID', bankName: '', itemName: null, flightHours: null}}
                wsConnected
                isChecking={false}
                onCheckNow={onCheckNow}
                onClose={onClose}
            />,
        );
        expect(screen.getByText('payment.alreadyPaid')).toBeTruthy();
    });

    it('renders BankTransferUnconfiguredState and invokes support widget + close', () => {
        const onClose = vi.fn();
        render(
            <BankTransferUnconfiguredState
                invoiceId={55}
                invoice={{id: 55, code: 'INV-055', amount: 2500000} as never}
                onClose={onClose}
            />,
        );
        expect(screen.getByText('INV-055')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'payment.contactAdminReconcile'}));
        expect(h.openSupport).toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', {name: 'payment.close'}));
        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it('renders PlanUpgradeGate for pending, allowed, and locked PRO/ENTERPRISE tiers', () => {
        h.quotaQuery = {isPending: true, data: undefined};
        const {rerender} = render(
            <PlanUpgradeGate requiredPlan="PRO" featureKey="featureAnalytics">
                <span>SECRET_CONTENT</span>
            </PlanUpgradeGate>,
        );
        expect(screen.getByText('SECRET_CONTENT')).toBeTruthy();

        h.quotaQuery = {isPending: false, data: {planCode: 'PRO', planName: 'Gói Pro', allowSarAi: true}};
        rerender(
            <PlanUpgradeGate requiredPlan="PRO" featureKey="featureAnalytics">
                <span>SECRET_CONTENT</span>
            </PlanUpgradeGate>,
        );
        expect(screen.getByText('SECRET_CONTENT')).toBeTruthy();

        h.quotaQuery = {isPending: false, data: {planCode: 'BASIC', planName: 'Gói Cơ bản', allowSarAi: false}};
        rerender(
            <PlanUpgradeGate requiredPlan="ENTERPRISE" featureKey="featureSarCockpit" requiresSarAi>
                <span>SECRET_CONTENT</span>
            </PlanUpgradeGate>,
        );
        expect(screen.queryByText('SECRET_CONTENT')).toBeNull();
        expect(screen.getByText(/planGate\.lockedTitle/)).toBeTruthy();
    });
});

describe('PublicSupportChatPanel, StartForm, StatusRow, Launcher & ZaloBrandIcon', () => {
    const quickTopics = [
        {topic: 'BOOKING', chipLabel: 'Đặt lịch bay', selectLabel: 'Đặt lịch bay UAV', template: 'Tôi cần đặt bay'},
        {topic: 'PRICING_PLAN', chipLabel: 'Gói cước', selectLabel: 'Gói cước & Hóa đơn', template: 'Tư vấn gói Pro'},
    ] as never;

    it('renders start form flow when no session exists and covers all fields, chips and submit', () => {
        const onStartDraftChange = vi.fn();
        const onSelectTopicChip = vi.fn();
        const onCreateSubmit = vi.fn(e => e.preventDefault());

        render(
            <PublicSupportChatPanel
                mode="public"
                hasSession={false}
                session={null}
                wsConnected
                adminTyping={{isTyping: false, actorName: null}}
                isSessionLoading={false}
                isCreating={false}
                errorText="Lỗi kết nối"
                quickTopics={quickTopics}
                followUpChips={['Hỏi tiến độ']}
                startDraft={{fullName: 'An', contactInfo: '0901234567', organization: '', topic: 'BOOKING', message: 'Cần hỗ trợ'}}
                replyDraft=""
                zaloPhone="0901234567"
                onStartDraftChange={onStartDraftChange}
                onSelectTopicChip={onSelectTopicChip}
                onCreateSubmit={onCreateSubmit}
                onReplyDraftChange={vi.fn()}
                onSendReply={vi.fn()}
                onResetSession={vi.fn()}
                onClose={vi.fn()}
            />,
        );

        fireEvent.click(screen.getByRole('button', {name: 'Gói cước'}));
        expect(onSelectTopicChip).toHaveBeenCalled();

        // Prefilled user sees compact identity summary -> click edit icon to reveal inputs
        fireEvent.click(screen.getByRole('button', {name: 'Sửa thông tin liên hệ'}));
        fireEvent.change(screen.getByLabelText(/Họ và tên/), {target: {value: 'Bình'}});
        fireEvent.change(screen.getByLabelText(/Email \/ SĐT/), {target: {value: 'b@x.vn'}});
        fireEvent.change(screen.getByLabelText(/Tin nhắn hỗ trợ/), {target: {value: 'Xin báo giá'}});
        expect(onStartDraftChange).toHaveBeenCalledTimes(3);

        fireEvent.submit(screen.getByLabelText(/Họ và tên/).closest('form')!);
        expect(onCreateSubmit).toHaveBeenCalled();
    });

    it('renders active chat session with messages, admin typing, follow-up chips, reply Enter key, reset and launcher', () => {
        const onReplyDraftChange = vi.fn();
        const onSendReply = vi.fn();
        const onResetSession = vi.fn();
        const onClose = vi.fn();
        const onRetry = vi.fn();

        render(
            <PublicSupportChatPanel
                mode="portal"
                hasSession
                session={{
                    code: 'SUP-101',
                    topic: 'BOOKING',
                    status: 'OPEN',
                    messages: [
                        {id: 1, senderRole: 'VISITOR', senderName: 'An', content: 'Xin chào', createdAt: '2026-06-01T08:00:00Z', deliveryStatus: 'SEEN', seenAt: '2026-06-01T08:01:00Z'},
                        {id: 2, senderRole: 'ADMIN', senderName: 'Admin Dispatch', content: 'Chào bạn!', createdAt: '2026-06-01T08:01:30Z'},
                        {id: -1, clientKey: 'tmp-1', senderRole: 'VISITOR', senderName: 'An', content: 'Lỗi gửi', createdAt: 'bad-date', localStatus: 'failed'},
                    ],
                } as never}
                wsConnected={false}
                adminTyping={{isTyping: true, actorName: 'Admin'}}
                isSessionLoading={false}
                isCreating={false}
                errorText={null}
                quickTopics={quickTopics}
                followUpChips={['Gửi lịch bay']}
                startDraft={{fullName: '', contactInfo: '', organization: '', topic: 'BOOKING', message: ''}}
                replyDraft="OK cảm ơn"
                zaloPhone="0901234567"
                onStartDraftChange={vi.fn()}
                onSelectTopicChip={vi.fn()}
                onCreateSubmit={vi.fn()}
                onReplyDraftChange={onReplyDraftChange}
                onSendReply={onSendReply}
                onRetryMessage={onRetry}
                onResetSession={onResetSession}
                onClose={onClose}
            />,
        );

        expect(screen.getByText('SUP-101')).toBeTruthy();
        expect(screen.getByText('Chào bạn!')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'Gửi lịch bay'}));
        expect(onReplyDraftChange).toHaveBeenCalledWith('Gửi lịch bay');

        const replyInput = screen.getByPlaceholderText(/Nhập tin nhắn/i);
        fireEvent.change(replyInput, {target: {value: 'Tiếp tục'}});
        fireEvent.keyDown(replyInput, {key: 'Enter'});
        expect(onSendReply).toHaveBeenCalled();

        fireEvent.click(screen.getByTitle('Tạo yêu cầu mới'));
        expect(onResetSession).toHaveBeenCalled();
        fireEvent.click(screen.getByLabelText('Đóng khung hỗ trợ trực tuyến'));
        expect(onClose).toHaveBeenCalled();
    });

    it('renders all SupportMessageStatusRow states, PublicSupportLauncher and ZaloBrandIcon', () => {
        const onRetry = vi.fn();
        const onToggle = vi.fn();
        render(
            <div>
                <SupportMessageStatusRow receipt={null}/>
                <SupportMessageStatusRow receipt={{status: 'sending', label: 'Đang gửi'}}/>
                <SupportMessageStatusRow receipt={{status: 'failed', label: 'Thử lại'}} onRetry={onRetry}/>
                <SupportMessageStatusRow receipt={{status: 'sent', label: 'Đã gửi'}}/>
                <SupportMessageStatusRow receipt={{status: 'delivered', label: 'Đã nhận', detail: 'Nhận lúc 08:00'}}/>
                <SupportMessageStatusRow receipt={{status: 'seen', label: 'Đã xem', detail: 'Xem lúc 08:01', viewerInitials: 'AD'}}/>
                <PublicSupportLauncher open={false} unreadCount={12} threadCode="SUP-1" onToggle={onToggle} onOpen={vi.fn()}/>
                <PublicSupportLauncher open unreadCount={0} onToggle={onToggle} onOpen={vi.fn()}/>
                <ZaloBrandIcon/>
            </div>,
        );

        fireEvent.click(screen.getByRole('button', {name: 'Thử lại'}));
        expect(onRetry).toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', {name: 'Đã nhận'}));
        expect(screen.getByText('Nhận lúc 08:00')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: /Đã xem/}));
        expect(screen.getByText('Xem lúc 08:01')).toBeTruthy();

        expect(screen.getByText('9+')).toBeTruthy();
        fireEvent.click(screen.getByLabelText('Mở khung hỗ trợ trực tuyến UAV PAS'));
        expect(onToggle).toHaveBeenCalled();
    });
});
