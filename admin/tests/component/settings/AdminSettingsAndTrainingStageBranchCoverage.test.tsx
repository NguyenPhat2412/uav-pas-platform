// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import AdminSettingsPage from '@/components/settings/AdminSettingsPanel';
import {
    TrainingCompletionControl,
    TrainingPlayerNavButton,
    TrainingPlayerStage,
} from '@/components/training/player/TrainingPlayerStage';
import type {TypedSetting} from '@/types/platform-settings.types';
import type {TrainingLessonDetail} from '@/types/training.types';

const state = vi.hoisted(() => ({
    settingsQuery: {
        isPending: false,
        isError: false,
        error: null as unknown,
        refetch: vi.fn(),
        data: [] as TypedSetting[],
    },
    saveMutateAsync: vi.fn(),
    refreshFn: vi.fn(async () => {}),
    historyData: [] as Array<{id: number; changedAt: string; changedBy: string | null; oldValue: string | null; newValue: string | null}>,
    translateLabel: false,
    translateOption: false,
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({user: {id: 1, role: 'ROLE_ADMIN'}, can: () => true, permissionsReady: true}),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) => {
            if (state.translateLabel && key.startsWith('adminPlatform.settings.labels.')) return `LBL:${key}`;
            if (state.translateOption && key.startsWith('adminPlatform.settings.options.')) return `OPT:${key}`;
            if (!params) return key;
            return `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}`;
        },
        formatNumber: (v: number) => String(v),
        formatDate: (v: string) => v,
    }),
}));

vi.mock('@/hooks/useSettings', () => ({
    usePlatformSettings: () => state.settingsQuery,
    useSaveSetting: () => ({save: {mutateAsync: state.saveMutateAsync}, refresh: state.refreshFn}),
    useSettingHistory: () => ({isPending: false, isError: false, error: null, refetch: vi.fn(), data: state.historyData}),
}));

vi.mock('@/hooks/useWorkspaceTabs', () => ({
    useUnsavedChanges: vi.fn(),
}));

vi.mock('@/components/layout/AdminPage', () => ({
    AdminPage: ({children}: {children: ReactNode}) => <div>{children}</div>,
}));
vi.mock('@/components/assistant/console/AssistantSettingsSection', () => ({
    AssistantSettingsSection: () => <div data-testid="assistant-sec"/>,
}));
vi.mock('@/components/billing/reconciliation/PaymentGatewaySettingsSection', () => ({
    PaymentGatewaySettingsSection: () => <div data-testid="pg-sec"/>,
}));
vi.mock('@/components/weather/WeatherProviderSettingsSection', () => ({
    WeatherProviderSettingsSection: () => <div data-testid="weather-sec"/>,
}));

// Stub lesson viewers so TrainingPlayerStage can trigger all onSave/onReachedEnd callbacks deterministically
vi.mock('@/components/training/player/TrainingLessonViewers', () => ({
    STAGE_FRAME: 'stage-frame',
    LessonMediaEmpty: ({title, detail}: {title: string; detail: string}) => <div>{title}|{detail}</div>,
    ExternalVideoLesson: ({title}: {title: string}) => <div>ext-video:{title}</div>,
    VideoFileLesson: ({onSave}: {onSave: (p: {completed: boolean; positionSeconds: number}) => void}) => (
        <button type="button" onClick={() => onSave({completed: true, positionSeconds: 12})}>save-video</button>
    ),
    SlidesLesson: ({onReachedEnd}: {onReachedEnd: () => void}) => (
        <button type="button" onClick={onReachedEnd}>end-slides</button>
    ),
    DocumentLesson: ({onReachedEnd}: {onReachedEnd: () => void}) => (
        <button type="button" onClick={onReachedEnd}>end-doc</button>
    ),
    ArticleLesson: ({markdown}: {markdown?: string | null}) => <div>article:{markdown}</div>,
}));

beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () {
        this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function () {
        this.removeAttribute('open');
    };
});

describe('AdminSettingsPanel branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.translateLabel = false;
        state.translateOption = false;
        state.saveMutateAsync = vi.fn(async () => ({}));
        state.refreshFn = vi.fn(async () => {});
    });
    afterEach(cleanup);

    const makeSetting = (overrides: Partial<TypedSetting>): TypedSetting => ({
        configKey: 'safety.max_alt',
        configValue: '120',
        category: 'SAFETY',
        valueType: 'INTEGER',
        description: 'Max altitude in meters',
        minValue: 10,
        maxValue: 500,
        allowedValues: [],
        emptyAllowed: false,
        isPublic: false,
        valuePattern: null,
        ...overrides,
    } as unknown as TypedSetting);

    it('covers all categories, all input types (BOOLEAN/ENUM/INTEGER/DECIMAL/EMAIL/PHONE/URL/STRING), history drawer, validation block, save error & success', async () => {
        state.settingsQuery.data = [
            makeSetting({configKey: 'safety.max_alt', category: 'SAFETY', valueType: 'INTEGER', configValue: '120', minValue: 10, maxValue: 500}),
            makeSetting({configKey: 'ops.rate', category: 'OPERATIONS', valueType: 'DECIMAL', configValue: '1.5', minValue: null, maxValue: null}),
            makeSetting({configKey: 'map.url', category: 'MAP', valueType: 'URL', configValue: 'https://map.local'}),
            makeSetting({configKey: 'ai.enabled', category: 'AI_EDGE', valueType: 'BOOLEAN', configValue: 'false', description: null as unknown as string}),
            makeSetting({configKey: 'billing.mode', category: 'BILLING', valueType: 'ENUM', configValue: 'CUSTOM_UNLISTED', allowedValues: ['AUTO', 'MANUAL']}),
            makeSetting({configKey: 'contact.email', category: 'CONTACT', valueType: 'EMAIL', configValue: 'ops@uav.vn', emptyAllowed: true}),
            makeSetting({configKey: 'contact.phone', category: 'MARKETPLACE', valueType: 'PHONE', configValue: '0909123456'}),
            makeSetting({configKey: 'account.note', category: 'ACCOUNT', valueType: 'STRING', configValue: 'hello', maxValue: 80}),
            makeSetting({configKey: 'misc.other', category: '', valueType: 'STRING', configValue: 'x', maxValue: null}),
        ];

        const {rerender} = render(<AdminSettingsPage/>);

        // Open and close history drawer
        fireEvent.click(screen.getAllByRole('button', {name: /history/})[0]);
        expect(screen.getByRole('dialog')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'opsShared.state.close'}));

        // Toggle boolean switch, change enum, change integer to empty (triggers invalid error), then fix and save
        const sw = screen.getByRole('switch');
        fireEvent.click(sw); // false -> true
        fireEvent.click(sw); // true -> false
        fireEvent.click(sw); // false -> true (changed!)

        const sel = screen.getByRole('combobox');
        fireEvent.change(sel, {target: {value: 'AUTO'}});

        const intInput = document.getElementById('setting-safety_max_alt')!;
        fireEvent.change(intInput, {target: {value: ''}}); // invalid because emptyAllowed=false

        const saveBtn = screen.getByRole('button', {name: /saveAll/});
        fireEvent.click(saveBtn);
        expect(screen.getByRole('alert').textContent).toContain('fixErrors');

        // Fix integer -> first save fails -> shows partialSave error
        fireEvent.change(intInput, {target: {value: '150'}});
        state.saveMutateAsync.mockRejectedValueOnce(new Error('backend-reject'));
        fireEvent.click(saveBtn);
        await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('partialSave'));

        // Retry save -> succeeds
        state.saveMutateAsync.mockResolvedValue({});
        fireEvent.click(saveBtn);
        await waitFor(() => expect(screen.getByRole('status').textContent).toContain('admin.settings.saved'));
        expect(state.refreshFn).toHaveBeenCalled();

        // Also test translated label + translated option + ENUM with empty current value
        state.translateLabel = true;
        state.translateOption = true;
        state.settingsQuery.data = [
            makeSetting({configKey: 'billing.mode', category: 'BILLING', valueType: 'ENUM', configValue: '', allowedValues: ['AUTO']}),
        ];
        rerender(<AdminSettingsPage/>);
        expect(screen.getByText('OPT:adminPlatform.settings.options.AUTO')).toBeTruthy();
    });
});

describe('TrainingPlayerStage, TrainingCompletionControl, TrainingPlayerNavButton full branch coverage', () => {
    afterEach(cleanup);

    const baseLesson: TrainingLessonDetail = {
        id: 10,
        courseId: 1,
        title: 'Flight Safety',
        type: 'VIDEO',
        completed: false,
        positionSeconds: null,
        video: null,
        slides: [],
        document: null,
        bodyMarkdown: 'Read this',
    } as unknown as TrainingLessonDetail;

    it('covers every stage state (null, error, loading dark/light, VIDEO missing/FILE/EXTERNAL, SLIDES, DOCUMENT, ARTICLE)', () => {
        const onSave = vi.fn();

        // 1. lessonId null (default hint + custom hint)
        const {rerender} = render(
            <TrainingPlayerStage lessonId={null} expectedType="VIDEO" lesson={undefined} error={null} onSave={onSave}/>,
        );
        expect(screen.getByText(/Chưa có bài học/)).toBeTruthy();

        rerender(
            <TrainingPlayerStage lessonId={null} expectedType="ARTICLE" lesson={undefined} error={null} emptyHint="Custom empty" onSave={onSave}/>,
        );
        expect(screen.getByText(/Custom empty/)).toBeTruthy();

        // 2. Error
        rerender(
            <TrainingPlayerStage lessonId={10} expectedType="VIDEO" lesson={undefined} error={new Error('load fail')} onSave={onSave}/>,
        );

        // 3. Loading dark (VIDEO) vs light (ARTICLE)
        rerender(
            <TrainingPlayerStage lessonId={10} expectedType="VIDEO" lesson={undefined} error={null} onSave={onSave}/>,
        );
        expect(screen.getByRole('status').className).toContain('bg-[#1c1d1f]');
        rerender(
            <TrainingPlayerStage lessonId={10} expectedType="ARTICLE" lesson={undefined} error={null} onSave={onSave}/>,
        );
        expect(screen.getByRole('status').className).toContain('bg-slate-100');

        // 4. VIDEO missing url (null video, and FILE video without url)
        rerender(
            <TrainingPlayerStage lessonId={10} expectedType="VIDEO" lesson={{...baseLesson, type: 'VIDEO', video: null}} error={null} onSave={onSave}/>,
        );
        expect(screen.getByText(/Bài học này chưa có video/)).toBeTruthy();

        rerender(
            <TrainingPlayerStage lessonId={10} expectedType="VIDEO" lesson={{...baseLesson, type: 'VIDEO', video: {kind: 'FILE', url: ''}} as TrainingLessonDetail} error={null} onSave={onSave}/>,
        );
        expect(screen.getByText(/Kho lưu trữ tệp chưa được cấu hình/)).toBeTruthy();

        // 5. VIDEO EXTERNAL
        rerender(
            <TrainingPlayerStage lessonId={10} expectedType="VIDEO" lesson={{...baseLesson, type: 'VIDEO', video: {kind: 'EXTERNAL', url: 'https://youtu.be/1'}} as TrainingLessonDetail} error={null} onSave={onSave}/>,
        );
        expect(screen.getByText('ext-video:Flight Safety')).toBeTruthy();

        // 6. VIDEO FILE -> triggers onSave
        rerender(
            <TrainingPlayerStage lessonId={10} expectedType="VIDEO" lesson={{...baseLesson, type: 'VIDEO', video: {kind: 'FILE', url: 'https://cdn/v.mp4', contentType: 'video/mp4'}} as TrainingLessonDetail} error={null} onSave={onSave}/>,
        );
        fireEvent.click(screen.getByText('save-video'));
        expect(onSave).toHaveBeenCalledWith(10, {completed: true, positionSeconds: 12}, false);

        // 7. SLIDES (with null slides fallback) -> triggers onReachedEnd
        rerender(
            <TrainingPlayerStage lessonId={10} expectedType="SLIDES" lesson={{...baseLesson, type: 'SLIDES', slides: undefined as unknown as TrainingLessonDetail['slides']}} error={null} onSave={onSave}/>,
        );
        fireEvent.click(screen.getByText('end-slides'));
        expect(onSave).toHaveBeenCalledTimes(2);

        // 8. DOCUMENT -> triggers onReachedEnd
        rerender(
            <TrainingPlayerStage lessonId={10} expectedType="DOCUMENT" lesson={{...baseLesson, type: 'DOCUMENT'}} error={null} onSave={onSave}/>,
        );
        fireEvent.click(screen.getByText('end-doc'));
        expect(onSave).toHaveBeenCalledTimes(3);

        // 9. ARTICLE
        rerender(
            <TrainingPlayerStage lessonId={10} expectedType="ARTICLE" lesson={{...baseLesson, type: 'ARTICLE', bodyMarkdown: '# Hello'}} error={null} onSave={onSave}/>,
        );
        expect(screen.getByText('article:# Hello')).toBeTruthy();
    });

    it('covers TrainingCompletionControl and TrainingPlayerNavButton all branches', () => {
        const onComplete = vi.fn();
        const {rerender} = render(<TrainingCompletionControl lesson={{...baseLesson, completed: true}} saving={false} onComplete={onComplete}/>);
        expect(screen.getByLabelText('Đã hoàn thành')).toBeTruthy();

        rerender(<TrainingCompletionControl lesson={{...baseLesson, type: 'SLIDES', completed: false}} saving={false} onComplete={onComplete}/>);
        expect(screen.getByText(/slide cuối/)).toBeTruthy();

        rerender(<TrainingCompletionControl lesson={{...baseLesson, type: 'VIDEO', video: {kind: 'FILE', url: 'x'}, completed: false} as TrainingLessonDetail} saving={false} onComplete={onComplete}/>);
        expect(screen.getByText(/90% video/)).toBeTruthy();

        rerender(<TrainingCompletionControl lesson={{...baseLesson, type: 'VIDEO', video: {kind: 'EXTERNAL', url: 'x'}, completed: false} as TrainingLessonDetail} saving={false} onComplete={onComplete}/>);
        fireEvent.click(screen.getByRole('button', {name: /Đánh dấu đã xem/}));
        expect(onComplete).toHaveBeenCalledTimes(1);

        rerender(<TrainingCompletionControl lesson={{...baseLesson, type: 'DOCUMENT', completed: false}} saving={true} onComplete={onComplete}/>);
        expect(screen.getByRole('button')).toBeTruthy();

        rerender(<TrainingCompletionControl lesson={{...baseLesson, type: 'ARTICLE', completed: false}} saving={false} onComplete={onComplete}/>);
        expect(screen.getByRole('button', {name: 'Đánh dấu hoàn thành'})).toBeTruthy();

        // Nav buttons: prev/next with null href and with valid href
        rerender(
            <div>
                <TrainingPlayerNavButton href={null} direction="prev"/>
                <TrainingPlayerNavButton href="/p1" direction="prev"/>
                <TrainingPlayerNavButton href={null} direction="next"/>
                <TrainingPlayerNavButton href="/p2" direction="next"/>
            </div>,
        );
        expect(screen.getAllByRole('link').length).toBe(2);
    });
});
