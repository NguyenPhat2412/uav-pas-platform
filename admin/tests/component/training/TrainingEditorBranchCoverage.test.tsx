// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {TrainingBulkLessonUpload} from '@/components/training/editor/TrainingBulkLessonUpload';
import {
    bulkErrorText,
    readVideoMinutes,
    TrainingBulkLessonQueueList,
    type BulkLesson,
} from '@/components/training/editor/TrainingBulkLessonQueueList';
import {TrainingLessonMediaFields} from '@/components/training/editor/TrainingLessonMediaFields';
import {TrainingCourseAdminPanel} from '@/components/training/editor/TrainingCourseLessonsPanel';
import {lessonDraftFromDetail, type TrainingLessonDraft} from '@/forms/training-form';
import type {AdminTrainingLesson, TrainingDocument, TrainingLessonDetail} from '@/types/training.types';

const state = vi.hoisted(() => ({
    uploadAsset: vi.fn(),
    createLesson: vi.fn(),
    lessonsQuery: {
        data: undefined as AdminTrainingLesson[] | undefined,
        isPending: false,
        error: null as Error | null,
    },
    coursesQuery: {
        data: undefined as Array<{id: number; coverUrl?: string | null}> | undefined,
    },
    previewLessonQuery: {
        data: undefined as TrainingLessonDetail | undefined,
        error: null as Error | null,
    },
    refreshFn: vi.fn(),
    reorderMutate: vi.fn(),
    toggleMutate: vi.fn(),
    coverMutate: vi.fn(),
    coverOptions: null as {onSuccess?: (saved: {coverUrl?: string | null} | null, assetId: number | null) => void} | null,
    updateCallIndex: 0,
    confirmResult: true,
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...props}: {href: string; children: ReactNode}) => <a href={href} {...props}>{children}</a>,
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',')}` : key,
    }),
}));

vi.mock('@/providers/ConfirmContext', () => ({
    confirmDialog: vi.fn(async () => state.confirmResult),
}));

vi.mock('@/hooks/useTraining', () => ({
    useTrainingUploads: () => ({uploadAsset: state.uploadAsset, createLesson: state.createLesson}),
    useAdminTrainingLessons: () => state.lessonsQuery,
    useTrainingCourses: () => state.coursesQuery,
    useTrainingLesson: () => state.previewLessonQuery,
    useRefreshTrainingCourse: () => state.refreshFn,
    useUpdateTrainingLessons: () => {
        state.updateCallIndex += 1;
        const isReorder = state.updateCallIndex % 2 === 1;
        return {mutate: isReorder ? state.reorderMutate : state.toggleMutate, isPending: false, error: null};
    },
    useSetTrainingCover: (_id: number, _portal: string, opts?: {onSuccess?: (saved: {coverUrl?: string | null} | null, assetId: number | null) => void}) => {
        state.coverOptions = opts ?? null;
        return {mutate: state.coverMutate, isPending: false, error: null};
    },
}));

vi.mock('@/components/training/editor/TrainingAssetUpload', () => ({
    TrainingAssetUpload: ({label, onUploaded}: {label: string; onUploaded: (asset: {assetId: number}, file: File) => void}) => (
        <button
            type="button"
            onClick={() => onUploaded({assetId: 777}, new File(['abc'], 'uploaded.bin', {type: 'application/octet-stream'}))}
        >
            upload:{label}
        </button>
    ),
}));

vi.mock('@/components/training/editor/TrainingLessonAttachmentsEditor', () => ({
    TrainingLessonAttachmentsEditor: ({
        onPatchResources,
        onAppendResource,
    }: {
        onPatchResources: (r: TrainingLessonDraft['resources']) => void;
        onAppendResource: (e: TrainingLessonDraft['resources'][number]) => void;
    }) => (
        <div>
            <button type="button" onClick={() => onPatchResources([])}>patch-res</button>
            <button type="button" onClick={() => onAppendResource({key: 'r1', assetId: 1, title: 'Doc', contentType: null, size: null})}>append-res</button>
        </div>
    ),
}));

vi.mock('@/components/training/editor/TrainingLessonEditorModal', () => ({
    TRAINING_LESSON_TYPE_ICONS: {},
    TrainingLessonEditorModal: ({onClose, onSaved}: {onClose: () => void; onSaved: () => void}) => (
        <div role="dialog">
            <button type="button" onClick={onClose}>modal-close</button>
            <button type="button" onClick={onSaved}>modal-save</button>
        </div>
    ),
}));

describe('TrainingBulkLessonUpload & TrainingBulkLessonQueueList branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        URL.createObjectURL = vi.fn(() => 'blob:mock-url');
        URL.revokeObjectURL = vi.fn();
    });
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('covers bulkErrorText, readVideoMinutes (loadedmetadata valid, NaN, onerror, timeout), and QueueList all statuses', async () => {
        expect(bulkErrorText(new Error('fail msg'))).toBe('fail msg');
        expect(bulkErrorText('raw')).toBe('Không thành công. Thử lại.');

        // readVideoMinutes: loadedmetadata with duration=120 -> 2
        const origCreate = document.createElement.bind(document);
        let mockVideo: HTMLVideoElement;
        vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
            const el = origCreate(tag);
            if (tag === 'video') mockVideo = el as HTMLVideoElement;
            return el;
        });

        const p1 = readVideoMinutes(new File(['v'], 'a.mp4', {type: 'video/mp4'}));
        Object.defineProperty(mockVideo!, 'duration', {value: 120, configurable: true});
        mockVideo!.onloadedmetadata?.(new Event('loadedmetadata'));
        expect(await p1).toBe(2);

        // loadedmetadata with duration=0 -> 5
        const p2 = readVideoMinutes(new File(['v'], 'b.mp4', {type: 'video/mp4'}));
        Object.defineProperty(mockVideo!, 'duration', {value: 0, configurable: true});
        mockVideo!.onloadedmetadata?.(new Event('loadedmetadata'));
        expect(await p2).toBe(5);

        // onerror -> 5
        const p3 = readVideoMinutes(new File(['v'], 'c.mp4', {type: 'video/mp4'}));
        mockVideo!.onerror?.(new Event('error'));
        expect(await p3).toBe(5);

        // QueueList across all 5 BulkStatus values + rename/remove
        const onRename = vi.fn();
        const onRemove = vi.fn();
        const items: BulkLesson[] = [
            {key: '1', type: 'VIDEO', title: 'V1', status: 'waiting', error: null, files: [{key: 'f1', file: new File(['x'], 'v.mp4'), fraction: 0.5, assetId: null, error: 'file err'}]},
            {key: '2', type: 'SLIDES', title: 'S1', status: 'uploading', error: null, files: [{key: 'f2', file: new File(['x'], 's.png'), fraction: 1, assetId: 10, error: null}]},
            {key: '3', type: 'DOCUMENT', title: 'D1', status: 'saving', error: null, files: []},
            {key: '4', type: 'DOCUMENT', title: 'D2', status: 'done', error: null, files: []},
            {key: '5', type: 'DOCUMENT', title: '', status: 'error', error: 'item err', files: []},
        ];
        render(<TrainingBulkLessonQueueList items={items} running={false} onRenameItem={onRename} onRemoveItem={onRemove}/>);
        fireEvent.change(screen.getAllByLabelText('Tên bài')[0], {target: {value: 'Renamed'}});
        expect(onRename).toHaveBeenCalledWith('1', 'Renamed');
        fireEvent.click(screen.getAllByLabelText('Bỏ khỏi danh sách')[0]);
        expect(onRemove).toHaveBeenCalledWith('1');
    });

    it('covers TrainingBulkLessonUpload drag/drop, rejected files, empty title error, upload error, createLesson error, retry with cached assetId, and success', async () => {
        const origCreate = document.createElement.bind(document);
        vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
            const el = origCreate(tag);
            if (tag === 'video') {
                setTimeout(() => (el as HTMLVideoElement).onerror?.(new Event('error')), 0);
            }
            return el;
        });

        const onCreated = vi.fn();
        render(<TrainingBulkLessonUpload courseId={3} nextSortOrder={10} lastSection="Sec 1" onCreated={onCreated}/>);

        const dropZone = screen.getByText(/Kéo thả video/).parentElement!;
        fireEvent.dragOver(dropZone);
        fireEvent.dragLeave(dropZone);

        const pdf = new File(['pdf-content'], 'guide.pdf', {type: 'application/pdf'});
        const img1 = new File(['img1'], 'slide1.png', {type: 'image/png'});
        const badDoc = new File(['doc'], 'notes.docx', {type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});

        // Drop PDF + image + rejected docx
        fireEvent.drop(dropZone, {dataTransfer: {files: [pdf, img1, badDoc]}});
        expect(screen.getByRole('alert')).toBeTruthy();

        // Change section title and clear title of first item to hit empty-title branch
        const sectionInput = screen.getByPlaceholderText('Nội dung');
        fireEvent.change(sectionInput, {target: {value: 'Chapter 2'}});
        const titleInputs = screen.getAllByLabelText('Tên bài');
        fireEvent.change(titleInputs[0], {target: {value: '   '}});

        // First run: item 0 fails empty title; item 1 upload fails
        state.uploadAsset.mockRejectedValueOnce(new Error('upload-net-err'));
        fireEvent.click(screen.getByRole('button', {name: /Tải lên và tạo/}));
        await waitFor(() => expect(screen.getByText('Nhập tên bài.')).toBeTruthy());
        expect(screen.getByText('Có tệp chưa tải lên được.')).toBeTruthy();

        // Fix title, second run: upload succeeds for both (with progress cb), first createLesson fails, second succeeds
        fireEvent.change(screen.getAllByLabelText('Tên bài')[0], {target: {value: 'PDF Lesson'}});
        state.uploadAsset.mockImplementation(async (_f: File, onProg: (n: number) => void) => {
            onProg(0.5);
            return {assetId: 501};
        });
        state.createLesson
            .mockRejectedValueOnce(new Error('create-err'))
            .mockResolvedValueOnce({id: 99});

        fireEvent.click(screen.getByRole('button', {name: /Tải lên và tạo/}));
        await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));

        // Third run: retries the failed item reusing already uploaded assetId (line 98!)
        state.createLesson.mockResolvedValueOnce({id: 100});
        fireEvent.click(screen.getByRole('button', {name: /Tải lên và tạo/}));
        await waitFor(() => expect(screen.getByRole('button', {name: 'Xong'})).toBeTruthy());

        // Click Xong to clear list, and test file input change with a video file
        fireEvent.click(screen.getByRole('button', {name: 'Xong'}));
        const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
        const vid = new File(['mp4'], 'clip.mp4', {type: 'video/mp4'});
        fireEvent.change(fileInput, {target: {files: [vid]}});
        state.createLesson.mockResolvedValueOnce({id: 101});
        fireEvent.click(screen.getByRole('button', {name: /Tải lên và tạo/}));
        await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(3));
    });
});

describe('TrainingLessonMediaFields branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        URL.createObjectURL = vi.fn(() => 'blob:slide-preview');
    });
    afterEach(cleanup);

    it('covers VIDEO (FILE+LINK), SLIDES (empty, add, caption, reorder up/down, delete), ARTICLE (edit+preview), DOCUMENT (FILE+LINK+error), and attachments', () => {
        const onPatch = vi.fn();
        const onUpdateDraft = vi.fn((fn: (d: TrainingLessonDraft) => TrainingLessonDraft) => fn(draft));
        const onUploadBusy = vi.fn();
        const objectUrlsRef = {current: [] as string[]};
        let draft = lessonDraftFromDetail(null, 1, 'S1');

        // 1. VIDEO FILE (without assetId, then with assetId & null filename)
        const {rerender} = render(
            <TrainingLessonMediaFields draft={draft} onPatch={onPatch} onUpdateDraft={onUpdateDraft} attempted={false} uploading={false} onUploadBusy={onUploadBusy} objectUrlsRef={objectUrlsRef}/>,
        );
        fireEvent.click(screen.getByText('upload:Chọn tệp video'));
        expect(onPatch).toHaveBeenCalledWith({videoAssetId: 777, videoFileName: 'uploaded.bin'});
        fireEvent.click(screen.getByRole('button', {name: /Dán liên kết/}));
        expect(onPatch).toHaveBeenCalledWith({videoSource: 'LINK'});

        draft = {...draft, videoAssetId: 42, videoFileName: null};
        rerender(<TrainingLessonMediaFields draft={draft} onPatch={onPatch} onUpdateDraft={onUpdateDraft} attempted={false} uploading={false} onUploadBusy={onUploadBusy} objectUrlsRef={objectUrlsRef}/>);
        expect(screen.getByText(/Tệp #42/)).toBeTruthy();

        // VIDEO LINK
        draft = {...draft, videoSource: 'LINK', videoUrl: 'https://youtu.be/1'};
        rerender(<TrainingLessonMediaFields draft={draft} onPatch={onPatch} onUpdateDraft={onUpdateDraft} fieldErrors={{videoUrl: 'Bad URL'}} attempted uploading={false} onUploadBusy={onUploadBusy} objectUrlsRef={objectUrlsRef}/>);
        fireEvent.change(screen.getByPlaceholderText('https://youtu.be/…'), {target: {value: 'https://youtu.be/2'}});

        // 2. SLIDES empty -> populated (with & without previewUrl) -> caption, up, down, delete
        draft = {...draft, type: 'SLIDES', slides: []};
        rerender(<TrainingLessonMediaFields draft={draft} onPatch={onPatch} onUpdateDraft={onUpdateDraft} attempted={false} uploading={false} onUploadBusy={onUploadBusy} objectUrlsRef={objectUrlsRef}/>);
        fireEvent.click(screen.getByText('upload:Thêm ảnh slide'));
        expect(objectUrlsRef.current).toContain('blob:slide-preview');

        draft = {
            ...draft,
            type: 'SLIDES',
            slides: [
                {key: 's1', assetId: 1, caption: 'First', previewUrl: 'blob:1'},
                {key: 's2', assetId: 2, caption: 'Second', previewUrl: null},
            ],
        };
        rerender(<TrainingLessonMediaFields draft={draft} onPatch={onPatch} onUpdateDraft={onUpdateDraft} attempted={false} uploading={false} onUploadBusy={onUploadBusy} objectUrlsRef={objectUrlsRef}/>);
        fireEvent.change(screen.getByLabelText('Chú thích slide 1'), {target: {value: 'First edited'}});
        fireEvent.click(screen.getAllByLabelText('Xuống dưới')[0]);
        fireEvent.click(screen.getAllByLabelText('Lên trên')[1]);
        fireEvent.click(screen.getAllByLabelText('Bỏ slide')[0]);

        // 3. ARTICLE edit + preview toggle
        draft = {...draft, type: 'ARTICLE', bodyMarkdown: '### Heading'};
        rerender(<TrainingLessonMediaFields draft={draft} onPatch={onPatch} onUpdateDraft={onUpdateDraft} attempted={false} uploading={false} onUploadBusy={onUploadBusy} objectUrlsRef={objectUrlsRef}/>);
        fireEvent.change(screen.getByLabelText('Nội dung bài đọc'), {target: {value: '### Updated'}});
        fireEvent.click(screen.getByRole('button', {name: 'Xem trước'}));
        expect(screen.getByRole('button', {name: 'Sửa'})).toBeTruthy();

        // 4. DOCUMENT FILE (with assetId & null fileName) + LINK (with and without error) + attachment callbacks
        draft = {...draft, type: 'DOCUMENT', documentSource: 'FILE', documentAssetId: 88, documentFileName: null};
        rerender(<TrainingLessonMediaFields draft={draft} onPatch={onPatch} onUpdateDraft={onUpdateDraft} attempted={false} uploading={false} onUploadBusy={onUploadBusy} objectUrlsRef={objectUrlsRef}/>);
        fireEvent.click(screen.getByText('upload:Thay tệp PDF'));
        fireEvent.click(screen.getByRole('button', {name: /Dán liên kết Google/}));

        draft = {...draft, type: 'DOCUMENT', documentSource: 'LINK', documentUrl: ''};
        rerender(<TrainingLessonMediaFields draft={draft} onPatch={onPatch} onUpdateDraft={onUpdateDraft} fieldErrors={{documentUrl: 'Invalid'}} attempted uploading={false} onUploadBusy={onUploadBusy} objectUrlsRef={objectUrlsRef}/>);
        fireEvent.change(screen.getByPlaceholderText('https://docs.google.com/document/d/…'), {target: {value: 'https://docs.google.com/d/1'}});
        fireEvent.click(screen.getByText('patch-res'));
        fireEvent.click(screen.getByText('append-res'));
    });
});

describe('TrainingCourseAdminPanel branch coverage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.updateCallIndex = 0;
        state.confirmResult = true;
        state.lessonsQuery = {data: [], isPending: false, error: null};
        state.coursesQuery = {data: []};
        state.previewLessonQuery = {data: undefined, error: null};
    });
    afterEach(cleanup);

    const baseDoc = {
        id: 10,
        code: 'TRN-01',
        slug: '',
        active: false,
        coverUrl: undefined,
        title: 'Course 1',
    } as unknown as TrainingDocument;

    it('covers hidden course cover states, cover upload/remove, lessons loading/error/empty/populated, reorder, hide/show confirm, preview, and modal', async () => {
        // 1. Loading lessons + hidden course without coverUrl
        state.lessonsQuery = {data: undefined, isPending: true, error: null};
        const {rerender} = render(<TrainingCourseAdminPanel document={baseDoc} portal="ADMIN"/>);
        expect(screen.getByText(/Khóa học đang ẩn/)).toBeTruthy();

        // 2. Error lessons + summary coverUrl fallback
        state.lessonsQuery = {data: undefined, isPending: false, error: new Error('lessons boom')};
        state.coursesQuery = {data: [{id: 10, coverUrl: 'https://cdn/cover.jpg'}]};
        rerender(<TrainingCourseAdminPanel document={baseDoc} portal="ADMIN"/>);
        expect(screen.getByAltText('Ảnh bìa khóa học')).toBeTruthy();

        // Upload & remove cover + invoke onSuccess branches
        fireEvent.click(screen.getByText('upload:Đổi ảnh bìa'));
        expect(state.coverMutate).toHaveBeenCalledWith(777);
        fireEvent.click(screen.getByRole('button', {name: /Gỡ ảnh bìa/}));
        expect(state.coverMutate).toHaveBeenCalledWith(null);
        act(() => {
            state.coverOptions?.onSuccess?.({coverUrl: 'https://cdn/new.jpg'}, 777);
            state.coverOptions?.onSuccess?.(null, null);
            state.coverOptions?.onSuccess?.(null, 55);
        });

        // 3. Populated lessons (active with resources + hidden without sectionTitle)
        const l1 = {id: 1, courseId: 10, title: 'L1', type: 'VIDEO', sortOrder: 10, durationMinutes: 5, active: true, sectionTitle: 'S1', resources: [{assetId: 1, title: 'R1'}]} as unknown as AdminTrainingLesson;
        const l2 = {id: 2, courseId: 10, title: 'L2', type: 'ARTICLE', sortOrder: 20, durationMinutes: 3, active: false, sectionTitle: '', resources: []} as unknown as AdminTrainingLesson;
        state.lessonsQuery = {data: [l1, l2], isPending: false, error: null};
        state.previewLessonQuery = {data: {id: 1, type: 'VIDEO', title: 'L1', completed: false} as unknown as TrainingLessonDetail, error: null};
        rerender(<TrainingCourseAdminPanel document={{...baseDoc, active: true, coverUrl: null}} portal="ADMIN"/>);

        // Select second lesson for preview (switches stage to light ARTICLE background)
        fireEvent.click(screen.getAllByRole('button', {name: /Xem bài/})[1]);
        fireEvent.click(screen.getByText('L1'));

        // Reorder down/up
        fireEvent.click(screen.getAllByLabelText('Xuống dưới')[0]);
        expect(state.reorderMutate).toHaveBeenCalled();
        fireEvent.click(screen.getAllByLabelText('Lên trên')[1]);

        // Hide active lesson (confirm true) and show hidden lesson (no confirm needed)
        fireEvent.click(screen.getByLabelText('common.hideLesson'));
        await waitFor(() => expect(state.toggleMutate).toHaveBeenCalledTimes(1));
        fireEvent.click(screen.getByLabelText('common.showLesson'));
        await waitFor(() => expect(state.toggleMutate).toHaveBeenCalledTimes(2));

        // Open modal via "Thêm bài học" -> close; open via "Sửa bài" -> save
        fireEvent.click(screen.getByRole('button', {name: /Thêm bài học/}));
        fireEvent.click(screen.getByText('modal-close'));
        fireEvent.click(screen.getAllByLabelText('Sửa bài')[0]);
        fireEvent.click(screen.getByText('modal-save'));
        expect(state.refreshFn).toHaveBeenCalled();
    });
});
