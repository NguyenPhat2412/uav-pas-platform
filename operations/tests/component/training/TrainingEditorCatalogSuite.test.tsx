// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import React, {type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    useAdminTrainingLessons,
    useRefreshTrainingCourse,
    useSaveTrainingDocument,
    useSaveTrainingLesson,
    useSetTrainingCover,
    useTrainingCourses,
    useTrainingDocumentProgress,
    useTrainingLesson,
    useTrainingOverview,
    useTrainingUploads,
    useUpdateTrainingLessons,
} from '@/hooks/useTraining';
import {confirmDialog} from '@/providers/ConfirmContext';
import {TrainingAssetUpload} from '@/components/training/editor/TrainingAssetUpload';
import {TrainingBulkLessonUpload} from '@/components/training/editor/TrainingBulkLessonUpload';
import {bulkErrorText, readVideoMinutes} from '@/components/training/editor/TrainingBulkLessonQueueList';
import {TrainingLessonEditorModal} from '@/components/training/editor/TrainingLessonEditorModal';
import {TrainingCourseAdminPanel} from '@/components/training/editor/TrainingCourseLessonsPanel';
import {OperationsTrainingWorkspace, TrainingAcademyWorkspace} from '@/components/training/catalog/TrainingAcademyWorkspace';
import {TrainingCourseCatalog} from '@/components/training/catalog/TrainingCourseCatalog';

let mockCanManage = true;

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: { href: string; children: ReactNode; scroll?: boolean } & Record<string, unknown>) => {
        const safe = {...rest};
        delete safe.scroll;
        return <a href={href} {...safe}>{children}</a>;
    },
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({can: (perm: string) => perm === 'USER_PERMISSION_MANAGE' && mockCanManage}),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (key: string) => key}),
}));

vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: vi.fn(),
}));

vi.mock('@/components/training/player/TrainingPlayerStage', () => ({
    isDarkStage: (t?: string) => t === 'VIDEO' || t === 'SLIDES',
    TrainingPlayerStage: ({lessonId}: { lessonId: number | null }) => <div data-testid="stage-preview">Stage {lessonId}</div>,
}));

vi.mock('@/hooks/useTraining', () => ({
    useTrainingUploads: vi.fn(),
    useSaveTrainingLesson: vi.fn(),
    useAdminTrainingLessons: vi.fn(),
    useTrainingCourses: vi.fn(),
    useTrainingLesson: vi.fn(),
    useRefreshTrainingCourse: vi.fn(),
    useUpdateTrainingLessons: vi.fn(),
    useSetTrainingCover: vi.fn(),
    useTrainingOverview: vi.fn(),
    useTrainingDocumentProgress: vi.fn(),
    useSaveTrainingDocument: vi.fn(),
}));

const sampleDoc = {
    id: 1,
    code: 'OPS-SOP-01',
    slug: 'ops-sop-01',
    targetPortal: 'OPERATIONS' as const,
    category: 'FLIGHT_OPS',
    level: 'STANDARD',
    versionTag: 'v1.0',
    estimatedMinutes: 25,
    title: 'Quy trình bay chuẩn',
    summary: 'Tóm tắt SOP bay',
    contentMarkdown: '## Bước 1\nKiểm tra UAV',
    checklistSteps: ['Kiểm tra pin', 'Kiểm tra gió'],
    checkedSteps: [0],
    isMandatory: true,
    active: true,
    progressStatus: 'IN_PROGRESS' as const,
    coverUrl: 'https://cdn.example.com/cover.jpg',
};

const sampleLessons = [
    {
        id: 11,
        courseId: 1,
        sectionTitle: 'Chương 1',
        title: 'Bài PDF SOP',
        type: 'DOCUMENT' as const,
        sortOrder: 10,
        durationMinutes: 10,
        active: true,
        document: {kind: 'FILE', assetId: 50, fileName: 'sop.pdf', url: 'https://cdn.example.com/sop.pdf'},
        resources: [],
    },
    {
        id: 12,
        courseId: 1,
        sectionTitle: 'Chương 1',
        title: 'Bài Video',
        type: 'VIDEO' as const,
        sortOrder: 20,
        durationMinutes: 15,
        active: false,
        video: {kind: 'EXTERNAL', url: 'https://youtu.be/dQw4w9WgXcQ'},
        resources: [{assetId: 60, title: 'Checklist', contentType: 'application/pdf', size: 1024}],
    },
];

describe('TrainingEditorCatalogSuite', () => {
    const uploadAssetMock = vi.fn();
    const createLessonMock = vi.fn();
    const saveLessonMutate = vi.fn();
    const updateLessonsMutate = vi.fn();
    const setCoverMutate = vi.fn();
    const progressMutate = vi.fn();
    const saveDocMutate = vi.fn();
    const saveDocReset = vi.fn();

    beforeEach(() => {
        mockCanManage = true;
        vi.clearAllMocks();
        URL.createObjectURL = vi.fn(() => 'blob:preview-1');
        URL.revokeObjectURL = vi.fn();

        uploadAssetMock.mockImplementation(async (_file, onProgress) => {
            onProgress?.(0.5);
            return {assetId: 99, contentType: 'application/pdf', size: 2048};
        });
        createLessonMock.mockResolvedValue({id: 200});
        vi.mocked(confirmDialog).mockResolvedValue(true);

        vi.mocked(useTrainingUploads).mockReturnValue({
            uploadAsset: uploadAssetMock,
            createLesson: createLessonMock,
        } as never);
        vi.mocked(useSaveTrainingLesson).mockReturnValue({
            mutate: saveLessonMutate,
            isPending: false,
            error: null,
        } as never);
        vi.mocked(useAdminTrainingLessons).mockReturnValue({
            data: sampleLessons,
            isPending: false,
            error: null,
        } as never);
        vi.mocked(useTrainingCourses).mockReturnValue({
            data: [
                {
                    id: 1,
                    slug: 'ops-sop-01',
                    title: 'Quy trình bay chuẩn',
                    summary: 'SOP bay',
                    category: 'FLIGHT_OPS',
                    lessonCount: 2,
                    completedLessons: 1,
                    progressPercent: 50,
                    estimatedMinutes: 25,
                    documentCount: 1,
                    status: 'IN_PROGRESS',
                    isMandatory: true,
                    coverUrl: 'https://cdn.example.com/cover.jpg',
                },
                {
                    id: 2,
                    slug: 'empty-course',
                    title: 'Khóa mới',
                    summary: '',
                    category: 'SAFETY',
                    lessonCount: 0,
                    completedLessons: 0,
                    progressPercent: 0,
                    estimatedMinutes: 0,
                    status: 'NOT_STARTED',
                    isMandatory: false,
                    coverUrl: null,
                },
                {
                    id: 3,
                    slug: 'done-course',
                    title: 'Khóa hoàn thành',
                    summary: 'Xong',
                    category: 'SAFETY',
                    lessonCount: 1,
                    completedLessons: 1,
                    progressPercent: 100,
                    estimatedMinutes: 10,
                    status: 'COMPLETED',
                    isMandatory: false,
                    coverUrl: null,
                },
            ],
            isPending: false,
            isFetching: false,
            error: null,
            refetch: vi.fn(),
        } as never);
        vi.mocked(useTrainingLesson).mockReturnValue({
            data: {id: 11, title: 'Bài PDF SOP', type: 'DOCUMENT'},
            error: null,
        } as never);
        vi.mocked(useRefreshTrainingCourse).mockReturnValue(vi.fn() as never);
        vi.mocked(useUpdateTrainingLessons).mockReturnValue({
            mutate: updateLessonsMutate,
            isPending: false,
            error: null,
        } as never);
        vi.mocked(useSetTrainingCover).mockReturnValue({
            mutate: setCoverMutate,
            isPending: false,
            error: null,
        } as never);
        vi.mocked(useTrainingOverview).mockReturnValue({
            data: {
                documents: [
                    sampleDoc,
                    {...sampleDoc, id: 2, code: 'OPS-SOP-02', title: 'Bảo trì UAV', category: 'MAINTENANCE', isMandatory: false, progressStatus: 'COMPLETED'},
                ],
                totalDocuments: 2,
                completedDocuments: 1,
                mandatoryDocuments: 1,
                mandatoryCompleted: 1,
                totalEstimatedMinutes: 50,
                completedMinutes: 25,
            },
            isLoading: false,
            isFetching: false,
            refetch: vi.fn(),
        } as never);
        vi.mocked(useTrainingDocumentProgress).mockReturnValue({
            mutate: progressMutate,
            isPending: false,
        } as never);
        vi.mocked(useSaveTrainingDocument).mockReturnValue({
            mutate: saveDocMutate,
            reset: saveDocReset,
            isPending: false,
            error: null,
        } as never);
    });

    afterEach(cleanup);

    it('exercises TrainingAssetUpload validation, progress, success, and error states', async () => {
        const onUploaded = vi.fn();
        const onBusyChange = vi.fn();
        const {container} = render(
            <TrainingAssetUpload kind="pdf" label="Chọn PDF" onUploaded={onUploaded} onBusyChange={onBusyChange}/>,
        );
        const input = container.querySelector('input[type="file"]') as HTMLInputElement;

        // Invalid type -> alert
        const badFile = new File(['hello'], 'notes.txt', {type: 'text/plain'});
        fireEvent.change(input, {target: {files: [badFile]}});
        expect(await screen.findByRole('alert')).toBeTruthy();

        // Valid PDF -> upload succeeds
        const pdfFile = new File(['%PDF-1.4'], 'manual.pdf', {type: 'application/pdf'});
        fireEvent.change(input, {target: {files: [pdfFile]}});
        await waitFor(() => expect(onUploaded).toHaveBeenCalledWith(expect.objectContaining({assetId: 99}), pdfFile));

        // Upload error branch
        uploadAssetMock.mockRejectedValueOnce(new Error('Storage full'));
        fireEvent.change(input, {target: {files: [pdfFile]}});
        expect(await screen.findByText(/Storage full/)).toBeTruthy();
    });

    it('exercises TrainingBulkLessonUpload & TrainingBulkLessonQueueList (drop, rename, run, errors, readVideoMinutes)', async () => {
        const onCreated = vi.fn();
        const {container} = render(
            <TrainingBulkLessonUpload courseId={1} nextSortOrder={30} lastSection="Chương 2" onCreated={onCreated}/>,
        );

        const pdfFile = new File(['%PDF-1.4'], 'sop-guide.pdf', {type: 'application/pdf'});
        const img1 = new File(['png1'], '01-intro.png', {type: 'image/png'});
        const img2 = new File(['png2'], '02-flight.png', {type: 'image/png'});
        const docx = new File(['doc'], 'extra.docx', {type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});

        const dropZone = screen.getByText(/Kéo thả video/i).parentElement!;
        fireEvent.dragOver(dropZone);
        fireEvent.dragLeave(dropZone);
        fireEvent.drop(dropZone, {dataTransfer: {files: [pdfFile, img1, img2, docx]}});

        // Rejected office file alert
        expect(screen.getByRole('alert').textContent).toContain('extra.docx');

        // Rename first lesson
        const titleInputs = screen.getAllByLabelText('Tên bài');
        fireEvent.change(titleInputs[0], {target: {value: 'Tài liệu bay chuẩn'}});

        // Run upload & create
        fireEvent.click(screen.getByRole('button', {name: /Tải lên và tạo 2 bài/i}));
        await waitFor(() => expect(createLessonMock).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));

        // Reset via "Xong"
        fireEvent.click(screen.getByRole('button', {name: 'Xong'}));

        // Re-add via file input and test upload failure + remove
        const input = container.querySelector('input[type="file"]') as HTMLInputElement;
        fireEvent.change(input, {target: {files: [pdfFile]}});
        uploadAssetMock.mockRejectedValueOnce(new Error('Upload boom'));
        fireEvent.click(screen.getByRole('button', {name: /Tải lên và tạo 1 bài/i}));
        expect(await screen.findByText('Upload boom')).toBeTruthy();
        fireEvent.click(screen.getByLabelText('Bỏ khỏi danh sách'));

        // Helper unit checks
        expect(bulkErrorText(new Error('Err'))).toBe('Err');
        expect(bulkErrorText('raw')).toBe('Không thành công. Thử lại.');

        const vid = new File(['mp4'], 'clip.mp4', {type: 'video/mp4'});
        const origCreate = document.createElement.bind(document);
        const spy = vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
            const el = origCreate(tag);
            if (tag === 'video') {
                setTimeout(() => (el as HTMLVideoElement).onerror?.(new Event('error')), 0);
            }
            return el;
        });
        expect(await readVideoMinutes(vid)).toBe(5);
        spy.mockRestore();
    });

    it('exercises TrainingLessonEditorModal across VIDEO, SLIDES, ARTICLE, DOCUMENT and attachments', async () => {
        const onClose = vi.fn();
        const onSaved = vi.fn();
        const {container} = render(
            <TrainingLessonEditorModal
                courseId={1}
                lesson={null}
                nextSortOrder={10}
                lastSection="Chương 1"
                onClose={onClose}
                onSaved={onSaved}
            />,
        );

        // Attempt empty submit -> shows validation message
        fireEvent.click(screen.getByRole('button', {name: 'Thêm bài'}));

        // Fill title
        const titleInput = container.querySelector('input[aria-required="true"]') as HTMLInputElement;
        fireEvent.change(titleInput, {target: {value: 'Bài học kiểm thử'}});

        // VIDEO -> LINK mode
        fireEvent.click(screen.getByRole('button', {name: 'Dán liên kết'}));
        fireEvent.change(screen.getByPlaceholderText('https://youtu.be/…'), {target: {value: 'https://youtu.be/dQw4w9WgXcQ'}});

        // Switch to SLIDES -> upload 2 images, caption, reorder, delete
        fireEvent.click(screen.getByRole('button', {name: 'Slide'}));
        const fileInputs = () => Array.from(container.querySelectorAll('input[type="file"]')) as HTMLInputElement[];
        const img1 = new File(['a'], 's1.png', {type: 'image/png'});
        const img2 = new File(['b'], 's2.png', {type: 'image/png'});
        uploadAssetMock
            .mockResolvedValueOnce({assetId: 201, contentType: 'image/png', size: 100})
            .mockResolvedValueOnce({assetId: 202, contentType: 'image/png', size: 100});
        fireEvent.change(fileInputs()[0], {target: {files: [img1, img2]}});
        await waitFor(() => expect(screen.getByLabelText('Chú thích slide 1')).toBeTruthy());
        fireEvent.change(screen.getByLabelText('Chú thích slide 1'), {target: {value: 'Intro'}});
        fireEvent.click(screen.getAllByLabelText('Xuống dưới')[0]);
        fireEvent.click(screen.getAllByLabelText('Lên trên')[1]);
        fireEvent.click(screen.getAllByLabelText('Bỏ slide')[0]);

        // Upload 2 attachments, rename, reorder, delete
        const att1 = new File(['p1'], 'a1.pdf', {type: 'application/pdf'});
        const att2 = new File(['p2'], 'a2.pdf', {type: 'application/pdf'});
        uploadAssetMock
            .mockResolvedValueOnce({assetId: 301, contentType: 'application/pdf', size: 512})
            .mockResolvedValueOnce({assetId: 302, contentType: 'application/pdf', size: 1024});
        fireEvent.change(fileInputs()[1], {target: {files: [att1, att2]}});
        await waitFor(() => expect(screen.getByLabelText('Tên tài liệu 1')).toBeTruthy());
        fireEvent.change(screen.getByLabelText('Tên tài liệu 1'), {target: {value: 'Tài liệu A'}});
        fireEvent.click(screen.getAllByLabelText('Bỏ tài liệu')[1]);

        // Switch to DOCUMENT -> LINK mode
        fireEvent.click(screen.getByRole('button', {name: 'Tài liệu'}));
        fireEvent.click(screen.getByRole('button', {name: 'Dán liên kết Google'}));
        fireEvent.change(screen.getByPlaceholderText(/docs\.google\.com/), {
            target: {value: 'https://docs.google.com/document/d/12345678901234567890/edit'},
        });

        // Switch to ARTICLE -> write markdown, toggle preview, submit
        fireEvent.click(screen.getByRole('button', {name: 'Bài đọc'}));
        fireEvent.change(screen.getByLabelText('Nội dung bài đọc'), {target: {value: '## SOP\n- Item 1'}});
        fireEvent.click(screen.getByRole('button', {name: 'Xem trước'}));
        expect(screen.getByText('SOP')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Sửa'}));

        fireEvent.click(screen.getByRole('button', {name: 'Thêm bài'}));
        expect(saveLessonMutate).toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', {name: 'Huỷ'}));
        expect(onClose).toHaveBeenCalled();
    });

    it('exercises TrainingCourseAdminPanel cover removal, reorder, hide/show, preview, and modal open', async () => {
        render(<TrainingCourseAdminPanel document={sampleDoc as never} portal="OPERATIONS" learnerBasePath="/operations/training"/>);
        expect(screen.getByText('Bài PDF SOP')).toBeTruthy();
        expect(screen.getByTestId('stage-preview').textContent).toBe('Stage 11');

        // Remove cover
        fireEvent.click(screen.getByRole('button', {name: /Gỡ ảnh bìa/i}));
        expect(setCoverMutate).toHaveBeenCalledWith(null);

        // Reorder down first lesson
        fireEvent.click(screen.getAllByLabelText('Xuống dưới')[0]);
        expect(updateLessonsMutate).toHaveBeenCalled();

        // Hide active lesson (confirms via confirmDialog)
        fireEvent.click(screen.getByLabelText('common.hideLesson'));
        await waitFor(() => expect(confirmDialog).toHaveBeenCalled());

        // Show hidden lesson
        fireEvent.click(screen.getByLabelText('common.showLesson'));

        // Switch preview to lesson 12
        fireEvent.click(screen.getByText('Bài Video'));
        expect(screen.getByTestId('stage-preview').textContent).toBe('Stage 12');

        // Open add lesson modal
        fireEvent.click(screen.getByRole('button', {name: /Thêm bài học/i}));
        expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('says the documents could not be loaded instead of blaming the filters', () => {
        const refetch = vi.fn();
        vi.mocked(useTrainingOverview).mockReturnValue({data: undefined, isLoading: false, error: new Error('Mất kết nối'), refetch} as never);
        render(<OperationsTrainingWorkspace/>);
        expect(screen.queryByText('Không có bài học phù hợp')).toBeNull();
        fireEvent.click(screen.getByRole('button', {name: 'Thử lại'}));
        expect(refetch).toHaveBeenCalled();
    });

    it('exercises OperationsTrainingWorkspace, TrainingAcademyWorkspace (manage + learner), TrainingCourseFormModal, and TrainingCourseCatalog', async () => {
        // 1. Without permission -> learner TrainingCourseCatalog
        mockCanManage = false;
        const {rerender} = render(<OperationsTrainingWorkspace/>);
        expect(screen.getByText('Quy trình bay chuẩn')).toBeTruthy();
        expect(screen.getByText('Đã hoàn thành')).toBeTruthy();
        // A course without lesson files still opens: its text is the lesson.
        expect(screen.getByText('Bài đọc · 0 phút')).toBeTruthy();
        expect(screen.queryByText('Chưa có bài học')).toBeNull();

        const catSearch = screen.getByLabelText('Tìm khóa học');
        fireEvent.change(catSearch, {target: {value: 'không tồn tại'}});
        expect(screen.getByText('Không có khóa học phù hợp')).toBeTruthy();
        fireEvent.click(screen.getByLabelText('Xóa từ khóa'));
        expect(screen.queryByLabelText('Làm mới')).toBeNull();

        // 2. With permission -> TrainingAcademyWorkspace (manage=true)
        mockCanManage = true;
        rerender(<OperationsTrainingWorkspace/>);
        expect(screen.getByRole('button', {name: /Thêm tài liệu/i})).toBeTruthy();

        // Filter search & category & mandatory
        fireEvent.change(screen.getByLabelText('Tìm bài học'), {target: {value: 'Quy trình'}});
        fireEvent.click(screen.getByLabelText('Xóa từ khóa'));
        fireEvent.click(screen.getByRole('button', {name: 'Chỉ bài bắt buộc'}));
        fireEvent.click(screen.getByRole('button', {name: 'Chỉ bài bắt buộc'}));

        // Open create modal, fill form, submit
        fireEvent.click(screen.getByRole('button', {name: /Thêm tài liệu/i}));
        expect(screen.getByRole('dialog')).toBeTruthy();
        fireEvent.change(screen.getByDisplayValue(/SOP-/), {target: {value: 'OPS-NEW-99'}});
        const inputs = screen.getByRole('dialog').querySelectorAll('input[type="text"], textarea');
        inputs.forEach(el => {
            if ((el as HTMLInputElement).value === '') {
                fireEvent.change(el, {target: {value: 'Nội dung đào tạo chuẩn'}});
            }
        });
        fireEvent.click(screen.getByRole('button', {name: /Tạo tài liệu SOP/i}));
        expect(saveDocMutate).toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', {name: 'Hủy bỏ'}));

        // Open edit modal
        fireEvent.click(screen.getByRole('button', {name: /Sửa tài liệu/i}));
        expect(screen.getByText(/Sửa tài liệu OPS-SOP-01/)).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Hủy bỏ'}));

        // Toggle learner preview inside manage workspace
        fireEvent.click(screen.getByRole('button', {name: /Xem như học viên/i}));
        expect(screen.getByText(/Danh mục khóa học như/)).toBeTruthy();

        // 3. Learner mode TrainingAcademyWorkspace (manage=false)
        rerender(<TrainingAcademyWorkspace defaultPortal="OPERATIONS" manage={false}/>);
        const checkboxes = screen.getAllByRole('checkbox');
        fireEvent.click(checkboxes[1]);
        expect(progressMutate).toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', {name: /Đánh dấu đã học/i}));
        fireEvent.click(screen.getByText('Bảo trì UAV'));
        fireEvent.click(screen.getByRole('button', {name: 'Học lại'}));
        expect(progressMutate).toHaveBeenCalledTimes(3);

        // Loading & error states of TrainingCourseCatalog
        vi.mocked(useTrainingCourses).mockReturnValueOnce({data: undefined, isPending: true, isFetching: false, error: null, refetch: vi.fn()} as never);
        rerender(<TrainingCourseCatalog portal="OPERATIONS" courseHref={s => `/operations/training/${s}`}/>);
        expect(screen.getByRole('status', {name: 'Đang tải khóa học'})).toBeTruthy();

        vi.mocked(useTrainingCourses).mockReturnValueOnce({data: undefined, isPending: false, isFetching: false, error: new Error('Catalog fail'), refetch: vi.fn()} as never);
        rerender(<TrainingCourseCatalog portal="OPERATIONS" courseHref={s => `/operations/training/${s}`}/>);
        expect(screen.getByText('Catalog fail')).toBeTruthy();
    });
});
