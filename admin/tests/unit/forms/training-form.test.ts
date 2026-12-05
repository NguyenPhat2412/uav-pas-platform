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

describe('forms/training-form', () => {
    it('hydrates lesson drafts (null vs existing) and enforces required content per lesson type', () => {
        const blank = lessonDraftFromDetail(null, 2, 'Chương 1');
        expect(blank).toMatchObject({sectionTitle: 'Chương 1', sortOrder: 2, type: 'VIDEO', videoSource: 'FILE'});
        expect(lessonDraftProblem(blank)).toBe('Nhập tên bài học.');
        expect(lessonDraftProblem({...blank, title: 'Bài 1'})).toBe('Tải tệp video lên trước khi lưu.');
        expect(lessonDraftProblem({...blank, title: 'Bài 1', videoSource: 'LINK', videoUrl: '  '})).toBe('Nhập liên kết video.');
        expect(lessonDraftProblem({...blank, title: 'Bài 1', videoSource: 'LINK', videoUrl: 'https://youtu.be/1'})).toBeNull();

        expect(lessonDraftProblem({...blank, title: 'S1', type: 'SLIDES', slides: []})).toBe('Thêm ít nhất một ảnh slide.');
        expect(lessonDraftProblem({...blank, title: 'A1', type: 'ARTICLE', bodyMarkdown: '  '})).toBe('Nhập nội dung bài đọc.');
        expect(lessonDraftProblem({...blank, title: 'D1', type: 'DOCUMENT', documentSource: 'FILE', documentAssetId: null})).toBe(
            'Tải tệp PDF lên trước khi lưu.',
        );
        expect(lessonDraftProblem({...blank, title: 'D2', type: 'DOCUMENT', documentSource: 'LINK', documentUrl: ''})).toBe(
            'Nhập liên kết tài liệu.',
        );
        expect(
            lessonDraftProblem({
                ...blank,
                title: 'A1',
                type: 'ARTICLE',
                bodyMarkdown: 'Content',
                resources: [{key: 'r1', assetId: 1, title: '  ', contentType: null, size: null}],
            }),
        ).toBe('Đặt tên cho mọi tài liệu đính kèm.');
    });

    it('serializes lesson detail/draft payloads cleanly, stripping unrelated media fields by lesson type', () => {
        const existing = {
            id: 9,
            courseId: 3,
            sectionTitle: 'An toàn',
            title: 'Kiểm tra tiền bay',
            type: 'DOCUMENT',
            sortOrder: 1,
            durationMinutes: 12,
            active: true,
            videoUrl: null,
            videoAssetId: null,
            bodyMarkdown: null,
            slides: [],
            documentAssetId: 44,
            documentUrl: null,
            resources: [{assetId: 55, title: 'Checklist PDF', contentType: 'application/pdf', size: 1024}],
        } as unknown as AdminTrainingLesson;

        const draft = lessonDraftFromDetail(existing, 1, '');
        expect(draft.documentSource).toBe('FILE');
        expect(draft.documentFileName).toBe('Tệp PDF đã tải lên #44');

        expect(lessonPayloadFromDetail(existing, {active: false})).toMatchObject({
            courseId: 3,
            active: false,
            documentAssetId: 44,
            resources: [{assetId: 55, title: 'Checklist PDF'}],
        });

        expect(toUpsertTrainingLessonPayload({...draft, durationMinutes: 12.6, title: '  Tiền bay  '}, 3)).toEqual({
            courseId: 3,
            sectionTitle: 'An toàn',
            title: 'Tiền bay',
            type: 'DOCUMENT',
            sortOrder: 1,
            durationMinutes: 13,
            active: true,
            videoUrl: null,
            videoAssetId: null,
            bodyMarkdown: null,
            slides: [],
            documentAssetId: 44,
            documentUrl: null,
            resources: [{assetId: 55, title: 'Checklist PDF'}],
        });

        expect(trainingLessonFieldErrors({fields: {title: 'Trùng tên'}})).toEqual({title: 'Trùng tên'});
        expect(trainingLessonFieldErrors(null)).toBeNull();
    });

    it('creates, validates, and normalizes training document drafts across portals', () => {
        const cust = emptyTrainingDocumentDraft('CUSTOMER', 'SOP', 3);
        expect(cust.code).toBe('TRN-CUST-03');
        expect(emptyTrainingDocumentDraft('OPERATIONS').code).toBe('TRN-OPS-01');
        expect(emptyTrainingDocumentDraft('ADMIN').code).toBe('TRN-ADM-01');
        expect(canSubmitTrainingDocument(cust)).toBe(false);

        const ready = {...cust, title: '  SOP bay  ', summary: '  Tóm tắt  ', checklistSteps: [' Bước 1 ', '  ']};
        expect(canSubmitTrainingDocument(ready)).toBe(true);
        expect(toUpsertTrainingDocumentPayload({...ready, estimatedMinutes: 15.9, versionTag: '  '})).toMatchObject({
            title: 'SOP bay',
            summary: 'Tóm tắt',
            estimatedMinutes: 15,
            versionTag: undefined,
            checklistSteps: ['Bước 1'],
        });

        const fromDetail = trainingDocumentDraftFromDetail({
            ...ready,
            versionTag: '',
            estimatedMinutes: 0,
            sortOrder: 0,
            checklistSteps: ['S1'],
        } as unknown as TrainingDocument);
        expect(fromDetail).toMatchObject({versionTag: 'SOP-2026.1', estimatedMinutes: 15, sortOrder: 10});
        expect(trainingDocumentFieldErrors({fields: {code: 'Đã tồn tại'}})).toEqual({code: 'Đã tồn tại'});
        expect(trainingDocumentFieldErrors({})).toBeNull();
    });
});
