// @vitest-environment jsdom
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {OperationsTrainingWorkspace, TrainingAcademyWorkspace} from '@/components/training/catalog/TrainingAcademyWorkspace';
import {TrainingCourseCatalog} from '@/components/training/catalog/TrainingCourseCatalog';
import {AdminTrainingCoursePreview} from '@/components/training/catalog/AdminTrainingCoursePreview';
import {TrainingBulkLessonUpload} from '@/components/training/editor/TrainingBulkLessonUpload';
import {TrainingAssetUpload} from '@/components/training/editor/TrainingAssetUpload';
import {TrainingLessonEditorModal} from '@/components/training/editor/TrainingLessonEditorModal';

const authState = vi.hoisted(() => ({canManage: true}));
const confirmMock = vi.hoisted(() => vi.fn(async () => true));
const uploadAssetMock = vi.hoisted(() => vi.fn(async (file: File, onProgress?: (f: number) => void) => {
    onProgress?.(0.5);
    return {assetId: 500, fileName: file.name, contentType: file.type, size: file.size, url: 'https://cdn.example/a'};
}));
const createLessonMock = vi.hoisted(() => vi.fn(async () => ({id: 901})));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({replace: vi.fn(), push: vi.fn()}),
    usePathname: () => '/admin/training/learn',
    useSearchParams: () => new URLSearchParams('portal=OPERATIONS'),
}));
vi.mock('@/components/layout/AdminPage', () => ({
    AdminPage: ({children}: {children: ReactNode}) => <div data-testid="admin-page">{children}</div>,
}));
vi.mock('@/components/training/player/TrainingCoursePlayer', () => ({
    TrainingCoursePlayer: ({slug}: {slug: string}) => <div data-testid={`player-${slug}`} />,
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, role: 'ROLE_ADMIN'},
        isAuthenticated: true,
        permissionsReady: true,
        can: (code: string) => (code === 'USER_PERMISSION_MANAGE' ? authState.canManage : true),
    }),
}));
vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({locale: 'vi', t: (k: string) => k}),
}));
vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: (...a: unknown[]) => confirmMock(...a),
}));
vi.mock('@/hooks/useTraining', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/hooks/useTraining')>();
    return {
        ...actual,
        useTrainingUploads: () => ({
            uploadAsset: (...a: Parameters<typeof uploadAssetMock>) => uploadAssetMock(...a),
            createLesson: (...a: Parameters<typeof createLessonMock>) => createLessonMock(...a),
        }),
    };
});

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

const SAMPLE_DOC = {
    id: 10,
    code: 'SOP-001',
    slug: 'sop-001',
    targetPortal: 'OPERATIONS',
    category: 'SAFETY',
    level: 'SOP_CRITICAL',
    title: 'Drone Safety Operations',
    summary: 'Critical safety procedures',
    contentMarkdown: '## Safety\nAlways check propellers.',
    checklistSteps: ['Inspect frame', 'Check battery'],
    checkedSteps: [0],
    estimatedMinutes: 25,
    isMandatory: true,
    active: true,
    versionTag: 'v1.0',
    progressStatus: 'IN_PROGRESS',
    coverUrl: 'https://cdn.example/cover.png',
};

const SAMPLE_LESSONS = [
    {
        id: 101,
        courseId: 10,
        title: 'Lesson One',
        sectionTitle: 'Part 1',
        type: 'ARTICLE',
        sortOrder: 10,
        durationMinutes: 10,
        active: true,
        bodyMarkdown: '## Hello',
        resources: [],
    },
    {
        id: 102,
        courseId: 10,
        title: 'Lesson Two',
        sectionTitle: 'Part 1',
        type: 'VIDEO',
        sortOrder: 20,
        durationMinutes: 15,
        active: false,
        videoUrl: 'https://www.youtube.com/embed/abc',
        resources: [],
    },
];

const SAMPLE_COURSES = [
    {
        id: 10,
        slug: 'sop-001',
        title: 'Drone Safety Operations',
        summary: 'Critical safety procedures',
        targetPortal: 'OPERATIONS',
        category: 'SAFETY',
        level: 'SOP_CRITICAL',
        isMandatory: true,
        estimatedMinutes: 25,
        lessonCount: 2,
        completedLessons: 1,
        progressPercent: 50,
        status: 'IN_PROGRESS',
        coverUrl: 'https://cdn.example/cover.png',
    },
    {
        id: 11,
        slug: 'empty-course',
        title: 'Empty Course',
        summary: 'No lessons yet',
        targetPortal: 'OPERATIONS',
        category: 'GENERAL',
        level: 'FOUNDATION',
        isMandatory: false,
        estimatedMinutes: 10,
        lessonCount: 0,
        completedLessons: 0,
        progressPercent: 0,
        status: 'NOT_STARTED',
        coverUrl: null,
    },
];

describe('Training Editor & Catalog Components Suite', () => {
    let qc: QueryClient;
    const renderQ = (ui: ReactNode) => render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);

    beforeEach(() => {
        qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
        document.cookie = 'XSRF-TOKEN=csrf-tedit';
        authState.canManage = true;
        confirmMock.mockReset().mockResolvedValue(true);
        uploadAssetMock.mockClear();
        createLessonMock.mockClear();
        URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
        URL.revokeObjectURL = vi.fn();

        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const path = new URL(String(input)).pathname;
            const method = init.method ?? 'GET';
            if (path.endsWith('/training') && method === 'GET') {
                return json({
                    documents: [SAMPLE_DOC],
                    totalDocuments: 1,
                    completedDocuments: 0,
                    mandatoryDocuments: 1,
                    mandatoryCompleted: 0,
                    totalEstimatedMinutes: 25,
                    completedMinutes: 10,
                });
            }
            if (path.includes('/lessons') && method === 'GET') {
                if (path.match(/\/lessons\/\d+$/)) {
                    return json({...SAMPLE_LESSONS[0], completed: false, positionSeconds: 0});
                }
                return json(SAMPLE_LESSONS);
            }
            if (path.includes('/courses/sop-001')) return json({id: 10, slug: 'sop-001', targetPortal: 'OPERATIONS', title: 'Drone Safety Operations', sections: []});
            if (path.includes('/courses') && method === 'GET') return json(SAMPLE_COURSES);
            if (path.includes('/cover')) return json({...SAMPLE_COURSES[0], coverUrl: null});
            if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
                return json(SAMPLE_DOC);
            }
            return json({});
        }));
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('TrainingAcademyWorkspace (manage mode) filters, opens create/edit course modal, manages lessons, toggles learner preview', async () => {
        renderQ(<TrainingAcademyWorkspace defaultPortal="OPERATIONS" manage />);

        await waitFor(() => expect(screen.getAllByText('Drone Safety Operations').length).toBeGreaterThan(0));
        await waitFor(() => expect(screen.getByText('Lesson One')).toBeTruthy());

        // Reorder & hide lesson & remove cover
        fireEvent.click(screen.getAllByRole('button', {name: 'Xuống dưới'})[0]);
        fireEvent.click(screen.getAllByRole('button', {name: 'common.hideLesson'})[0]);
        await waitFor(() => expect(confirmMock).toHaveBeenCalled());
        fireEvent.click(screen.getByRole('button', {name: /Gỡ ảnh bìa/}));

        // Open Edit course modal -> update -> submit
        fireEvent.click(screen.getByRole('button', {name: /Sửa tài liệu/}));
        const dlg = await screen.findByRole('dialog');
        fireEvent.click(within(dlg).getByRole('button', {name: 'Cập nhật SOP'}));
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

        // Open Create course modal -> close
        fireEvent.click(screen.getByRole('button', {name: /Thêm tài liệu/}));
        const createDlg = await screen.findByRole('dialog');
        fireEvent.click(within(createDlg).getByRole('button', {name: 'Hủy bỏ'}));

        // Toggle learner preview (renders embedded TrainingCourseCatalog)
        fireEvent.click(screen.getByRole('button', {name: /Xem như học viên/}));
        await waitFor(() => expect(screen.getByText('Empty Course')).toBeTruthy());
        fireEvent.click(screen.getByRole('button', {name: /Quản lý đào tạo/}));
    });

    it('TrainingAcademyWorkspace (learner mode), OperationsTrainingWorkspace, TrainingCourseCatalog, AdminTrainingCoursePreview', async () => {
        renderQ(<TrainingAcademyWorkspace defaultPortal="OPERATIONS" manage={false} />);
        await waitFor(() => expect(screen.getAllByText('Drone Safety Operations').length).toBeGreaterThan(0));

        // Toggle checklist step & mark all completed
        const checks = screen.getAllByRole('checkbox');
        if (checks.length > 0) fireEvent.click(checks[checks.length - 1]);
        fireEvent.click(screen.getByRole('button', {name: /Đánh dấu đã học/}));

        cleanup();
        authState.canManage = false;
        renderQ(
            <div>
                <OperationsTrainingWorkspace />
                <TrainingCourseCatalog portal="OPERATIONS" courseHref={s => `/c/${s}`} />
                <AdminTrainingCoursePreview slug="sop-001" />
            </div>,
        );
        await waitFor(() => expect(screen.getAllByText('Drone Safety Operations').length).toBeGreaterThan(0));
        expect(screen.getByTestId('player-sop-001')).toBeTruthy();

        const searchInput = screen.getAllByLabelText('Tìm khóa học')[0];
        fireEvent.change(searchInput, {target: {value: 'nomatch'}});
        expect(screen.getByText('Không có khóa học phù hợp')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Xóa từ khóa'}));
    });

    it('TrainingBulkLessonUpload, TrainingAssetUpload, and TrainingLessonEditorModal handle uploads and all 4 lesson types', async () => {
        const onCreated = vi.fn();
        const onUploaded = vi.fn();
        const onSaved = vi.fn();

        renderQ(
            <div>
                <TrainingBulkLessonUpload courseId={10} nextSortOrder={10} lastSection="Intro" onCreated={onCreated} />
                <TrainingAssetUpload kind="pdf" label="Upload PDF" onUploaded={onUploaded} />
                <TrainingLessonEditorModal courseId={10} lesson={null} nextSortOrder={10} lastSection="Intro" onClose={vi.fn()} onSaved={onSaved} />
            </div>,
        );

        // 1. Bulk upload: add PDF + PNG + invalid .txt file
        const bulkInput = document.querySelector('input[type="file"][multiple]') as HTMLInputElement;
        const pdfFile = new File(['%PDF-1.4'], 'guide.pdf', {type: 'application/pdf'});
        const imgFile = new File(['png'], 'slide1.png', {type: 'image/png'});
        const badFile = new File(['bad'], 'notes.txt', {type: 'text/plain'});
        fireEvent.change(bulkInput, {target: {files: [pdfFile, imgFile, badFile]}});

        expect(screen.getByRole('alert')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: /Tải lên và tạo 2 bài/}));
        await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));

        // 2. TrainingAssetUpload: bad type -> error, valid PDF -> uploaded
        const pdfInputs = Array.from(document.querySelectorAll('input[type="file"]')) as HTMLInputElement[];
        const assetInput = pdfInputs.find(el => el.accept === 'application/pdf')!;
        fireEvent.change(assetInput, {target: {files: [badFile]}});
        fireEvent.change(assetInput, {target: {files: [pdfFile]}});
        await waitFor(() => expect(onUploaded).toHaveBeenCalledTimes(1));

        // 3. TrainingLessonEditorModal: cycle all 4 lesson types (VIDEO, SLIDES, DOCUMENT, ARTICLE) & save
        const dlg = screen.getByRole('dialog');
        const typeButtons = within(dlg.querySelector('fieldset')!).getAllByRole('button');
        fireEvent.click(typeButtons[1]); // SLIDES
        fireEvent.click(typeButtons[3]); // DOCUMENT
        fireEvent.click(typeButtons[2]); // ARTICLE

        const textInputs = within(dlg).getAllByRole('textbox');
        fireEvent.change(textInputs[0], {target: {value: 'New SOP Article'}});
        const textarea = dlg.querySelector('textarea');
        if (textarea) fireEvent.change(textarea, {target: {value: '## New SOP content'}});

        fireEvent.click(within(dlg).getByRole('button', {name: 'Thêm bài'}));
        await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    });
});
