import {describe, expect, it} from 'vitest';
import {
    canSubmitTrainingDocument,
    emptyTrainingDocumentDraft,
    lessonDraftFromDetail,
    lessonDraftProblem,
    lessonPayloadFromDetail,
    toUpsertTrainingDocumentPayload,
    toUpsertTrainingLessonPayload,
    trainingDocumentDraftFromDetail,
    trainingDocumentFieldErrors,
    trainingLessonFieldErrors,
} from '@/forms/training-form';
import type {AdminTrainingLesson, TrainingDocument} from '@/types/training.types';

function makeAdminLesson(overrides: Partial<AdminTrainingLesson> = {}): AdminTrainingLesson {
    return {
        id: 1,
        courseId: 10,
        sectionTitle: null as unknown as string,
        title: 'Lesson 1',
        type: 'VIDEO',
        sortOrder: 1,
        durationMinutes: 10,
        active: true,
        videoUrl: null,
        videoAssetId: null,
        videoFileName: null,
        bodyMarkdown: null,
        slides: null as unknown as AdminTrainingLesson['slides'],
        documentAssetId: null,
        documentUrl: null,
        documentFileName: null,
        document: null,
        resources: null as unknown as AdminTrainingLesson['resources'],
        ...overrides,
    } as AdminTrainingLesson;
}

describe('forms/training-form branch coverage', () => {
    it('covers lessonPayloadFromDetail with nullish fields and populated slides/resources', () => {
        const sparse = lessonPayloadFromDetail(makeAdminLesson());
        expect(sparse.sectionTitle).toBe('');
        expect(sparse.slides).toEqual([]);
        expect(sparse.resources).toBeUndefined();

        const full = lessonPayloadFromDetail(
            makeAdminLesson({
                sectionTitle: 'Sec 1',
                slides: [{assetId: 5, caption: null as unknown as string, url: 'https://x'} as never],
                documentAssetId: 8,
                documentUrl: 'https://doc',
                resources: [{assetId: 9, title: 'Handout'} as never],
            }),
            {active: false},
        );
        expect(full.slides).toEqual([{assetId: 5, caption: ''}]);
        expect(full.resources).toEqual([{assetId: 9, title: 'Handout'}]);
        expect(full.active).toBe(false);
    });

    it('covers lessonDraftFromDetail across null lesson, LINK/FILE video/doc, fallback filenames, slides, and resources', () => {
        const empty = lessonDraftFromDetail(null, 2, 'Intro');
        expect(empty.sectionTitle).toBe('Intro');
        expect(empty.sortOrder).toBe(2);

        const linkLesson = lessonDraftFromDetail(
            makeAdminLesson({
                sectionTitle: null as unknown as string,
                videoUrl: 'https://youtu.be/1',
                videoAssetId: 7,
                videoFileName: null,
                documentUrl: 'https://drive.google.com/1',
                documentAssetId: 11,
                documentFileName: null,
                document: {kind: 'EMBED', fileName: 'ignored.pdf'} as never,
                slides: [{assetId: 3, caption: null, url: null} as never],
                resources: [{assetId: 4, title: null, contentType: null, size: null} as never],
            }),
            1,
            '',
        );
        expect(linkLesson.videoSource).toBe('LINK');
        expect(linkLesson.videoFileName).toBe('Tệp đã tải lên #7');
        expect(linkLesson.documentSource).toBe('LINK');
        expect(linkLesson.documentFileName).toBe('Tệp PDF đã tải lên #11');
        expect(linkLesson.slides[0]).toMatchObject({caption: '', previewUrl: null});
        expect(linkLesson.resources[0]).toMatchObject({title: '', contentType: null, size: null});

        const fileLesson = lessonDraftFromDetail(
            makeAdminLesson({
                videoUrl: null,
                videoAssetId: null,
                videoFileName: 'clip.mp4',
                documentUrl: null,
                documentAssetId: null,
                documentFileName: null,
                document: {kind: 'FILE', fileName: 'sop.pdf'} as never,
                slides: [{assetId: 3, caption: 'Cap', url: 'https://s'} as never],
                resources: [{assetId: 4, title: 'Res', contentType: 'application/pdf', size: 120} as never],
            }),
            1,
            '',
        );
        expect(fileLesson.videoSource).toBe('FILE');
        expect(fileLesson.videoFileName).toBe('clip.mp4');
        expect(fileLesson.documentSource).toBe('FILE');
        expect(fileLesson.documentFileName).toBe('sop.pdf');

        const noDocName = lessonDraftFromDetail(makeAdminLesson({document: null, documentAssetId: null}), 1, '');
        expect(noDocName.documentFileName).toBeNull();
    });

    it('covers lessonDraftProblem and toUpsertTrainingLessonPayload across VIDEO, SLIDES, ARTICLE, DOCUMENT and non-finite duration', () => {
        const base = lessonDraftFromDetail(null, 1, 'S');
        expect(lessonDraftProblem(base)).toBe('Nhập tên bài học.');
        expect(lessonDraftProblem({...base, title: 'T', type: 'VIDEO', videoSource: 'LINK', videoUrl: ''})).toBe('Nhập liên kết video.');
        expect(lessonDraftProblem({...base, title: 'T', type: 'VIDEO', videoSource: 'FILE', videoAssetId: null})).toBe('Tải tệp video lên trước khi lưu.');
        expect(lessonDraftProblem({...base, title: 'T', type: 'SLIDES', slides: []})).toBe('Thêm ít nhất một ảnh slide.');
        expect(lessonDraftProblem({...base, title: 'T', type: 'ARTICLE', bodyMarkdown: '  '})).toBe('Nhập nội dung bài đọc.');
        expect(lessonDraftProblem({...base, title: 'T', type: 'DOCUMENT', documentSource: 'FILE', documentAssetId: null})).toBe('Tải tệp PDF lên trước khi lưu.');
        expect(lessonDraftProblem({...base, title: 'T', type: 'DOCUMENT', documentSource: 'LINK', documentUrl: ''})).toBe('Nhập liên kết tài liệu.');
        expect(lessonDraftProblem({...base, title: 'T', type: 'ARTICLE', bodyMarkdown: 'ok', resources: [{key: '1', assetId: 1, title: ' ', contentType: null, size: null}]})).toBe('Đặt tên cho mọi tài liệu đính kèm.');
        expect(lessonDraftProblem({...base, title: 'T', type: 'ARTICLE', bodyMarkdown: 'ok'})).toBeNull();

        const pVideo = toUpsertTrainingLessonPayload({
            ...base, title: ' V ', type: 'VIDEO', videoSource: 'LINK', videoUrl: ' https://v ', durationMinutes: Number.NaN, bodyMarkdown: '  ',
        }, 99);
        expect(pVideo.durationMinutes).toBe(0);
        expect(pVideo.videoUrl).toBe('https://v');
        expect(pVideo.videoAssetId).toBeNull();
        expect(pVideo.bodyMarkdown).toBeNull();

        const pSlides = toUpsertTrainingLessonPayload({
            ...base, title: 'S', type: 'SLIDES', slides: [{key: '1', assetId: 2, caption: ' Cap ', previewUrl: null}], bodyMarkdown: 'note',
        }, 99);
        expect(pSlides.slides).toEqual([{assetId: 2, caption: 'Cap'}]);
        expect(pSlides.bodyMarkdown).toBe('note');

        const pDocLink = toUpsertTrainingLessonPayload({
            ...base, title: 'D', type: 'DOCUMENT', documentSource: 'LINK', documentUrl: ' https://d ', documentAssetId: 5,
        }, 99);
        expect(pDocLink.documentUrl).toBe('https://d');
        expect(pDocLink.documentAssetId).toBeNull();

        const pDocFile = toUpsertTrainingLessonPayload({
            ...base, title: 'D', type: 'DOCUMENT', documentSource: 'FILE', documentAssetId: 5, documentUrl: 'https://d',
        }, 99);
        expect(pDocFile.documentAssetId).toBe(5);
        expect(pDocFile.documentUrl).toBeNull();

        const pArticle = toUpsertTrainingLessonPayload({
            ...base, title: 'A', type: 'ARTICLE', bodyMarkdown: '  raw  ',
        }, 99);
        expect(pArticle.bodyMarkdown).toBe('  raw  ');
    });

    it('covers training document draft helpers, error extractors, and non-finite/empty fallbacks', () => {
        expect(emptyTrainingDocumentDraft('CUSTOMER').code).toBe('TRN-CUST-01');
        expect(emptyTrainingDocumentDraft('OPERATIONS', 'CAT', 2).code).toBe('TRN-OPS-02');
        expect(emptyTrainingDocumentDraft('ADMIN').code).toBe('TRN-ADM-01');

        const doc = {
            code: 'C1', targetPortal: 'OPERATIONS', category: 'SOP', level: 'BASIC',
            versionTag: '', estimatedMinutes: 0, isMandatory: false, sortOrder: 0,
            active: true, title: 'T', summary: 'S', contentMarkdown: 'M', checklistSteps: [],
        } as unknown as TrainingDocument;
        const fromEmpty = trainingDocumentDraftFromDetail(doc);
        expect(fromEmpty.versionTag).toBe('SOP-2026.1');
        expect(fromEmpty.estimatedMinutes).toBe(15);
        expect(fromEmpty.sortOrder).toBe(10);
        expect(fromEmpty.checklistSteps).toEqual([]);

        const fromPopulated = trainingDocumentDraftFromDetail({
            ...doc, versionTag: 'v2', estimatedMinutes: 25, sortOrder: 30, checklistSteps: ['Step 1'],
        });
        expect(fromPopulated.versionTag).toBe('v2');
        expect(fromPopulated.checklistSteps).toEqual(['Step 1']);

        expect(canSubmitTrainingDocument({...fromEmpty, title: ''})).toBe(false);
        expect(canSubmitTrainingDocument(fromEmpty)).toBe(true);

        const payload = toUpsertTrainingDocumentPayload({
            ...fromEmpty,
            versionTag: '   ',
            estimatedMinutes: Number.NaN,
            sortOrder: Number.NaN,
            checklistSteps: undefined as unknown as string[],
        });
        expect(payload.versionTag).toBeUndefined();
        expect(payload.estimatedMinutes).toBe(0);
        expect(payload.sortOrder).toBe(10);
        expect(payload.checklistSteps).toEqual([]);

        expect(trainingLessonFieldErrors(null)).toBeNull();
        expect(trainingLessonFieldErrors({fields: {}})).toBeNull();
        expect(trainingLessonFieldErrors({fields: {title: 'req'}})).toEqual({title: 'req'});
        expect(trainingDocumentFieldErrors(null)).toBeNull();
        expect(trainingDocumentFieldErrors({fields: {code: 'dup'}})).toEqual({code: 'dup'});
    });
});
