import {describe, expect, it} from 'vitest';
import type {AdminTrainingLesson, TrainingDocument} from '@/types/training.types';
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

const sampleLesson: AdminTrainingLesson = {
    id: 10,
    courseId: 3,
    sectionTitle: 'Chương 1',
    title: 'An toàn bay',
    type: 'VIDEO',
    sortOrder: 10,
    durationMinutes: 12,
    active: true,
    videoUrl: null,
    videoAssetId: 55,
    videoFileName: null,
    bodyMarkdown: null,
    slides: [],
    documentAssetId: null,
    documentUrl: null,
    resources: [{assetId: 88, title: 'Checklist', contentType: 'application/pdf', size: 1200}],
};

describe('forms/training-form lessons', () => {
    it('hydrates lesson drafts/payloads from detail and validates required content per lesson type', () => {
        expect(lessonPayloadFromDetail(sampleLesson, {sortOrder: 20})).toMatchObject({
            courseId: 3,
            sortOrder: 20,
            videoAssetId: 55,
            resources: [{assetId: 88, title: 'Checklist'}],
        });

        const fresh = lessonDraftFromDetail(null, 10, 'Mở đầu');
        expect(lessonDraftProblem(fresh)).toBe('Nhập tên bài học.');
        expect(lessonDraftProblem({...fresh, title: 'Bài 1'})).toContain('video');
        expect(lessonDraftProblem({...fresh, title: 'Bài 1', videoSource: 'LINK'})).toContain('liên kết video');
        expect(lessonDraftProblem({...fresh, title: 'Bài 1', type: 'SLIDES'})).toContain('slide');
        expect(lessonDraftProblem({...fresh, title: 'Bài 1', type: 'ARTICLE'})).toContain('bài đọc');
        expect(lessonDraftProblem({...fresh, title: 'Bài 1', type: 'DOCUMENT'})).toContain('PDF');
        expect(lessonDraftProblem({...fresh, title: 'Bài 1', type: 'DOCUMENT', documentSource: 'LINK'})).toContain('liên kết tài liệu');
        expect(lessonDraftProblem({
            ...fresh,
            title: 'Bài 1',
            type: 'ARTICLE',
            bodyMarkdown: 'Nội dung',
            resources: [{key: 'r1', assetId: 1, title: '  ', contentType: null, size: null}],
        })).toContain('đính kèm');

        const hydrated = lessonDraftFromDetail(sampleLesson, 10, 'Chương 1');
        expect(hydrated.videoFileName).toBe('Tệp đã tải lên #55');
        expect(lessonDraftProblem(hydrated)).toBeNull();

        expect(toUpsertTrainingLessonPayload({
            ...hydrated,
            title: '  An toàn bay  ',
            durationMinutes: 12.6,
            videoUrl: 'https://ignored-in-file-mode',
        }, 3)).toMatchObject({
            courseId: 3,
            title: 'An toàn bay',
            durationMinutes: 13,
            videoAssetId: 55,
            videoUrl: null,
        });

        expect(trainingLessonFieldErrors(null)).toBeNull();
        expect(trainingLessonFieldErrors({fields: {title: 'Required'}})).toEqual({title: 'Required'});
    });
});

describe('forms/training-form documents', () => {
    it('creates portal-prefixed document drafts, validates required fields, and normalizes payloads', () => {
        expect(emptyTrainingDocumentDraft('CUSTOMER', 'SITE_PREP', 2).code).toBe('TRN-CUST-02');
        expect(emptyTrainingDocumentDraft('OPERATIONS', 'FLIGHT_SOP', 3).code).toBe('TRN-OPS-03');
        expect(emptyTrainingDocumentDraft('ADMIN', 'RBAC_SECURITY', 4).code).toBe('TRN-ADM-04');

        const empty = emptyTrainingDocumentDraft('OPERATIONS');
        expect(canSubmitTrainingDocument(empty)).toBe(false);

        const doc: TrainingDocument = {
            id: 1,
            code: 'TRN-OPS-01',
            targetPortal: 'OPERATIONS',
            category: 'FLIGHT_SOP',
            level: 'STANDARD',
            versionTag: 'SOP-2026.2',
            estimatedMinutes: 20,
            isMandatory: true,
            sortOrder: 10,
            active: true,
            title: 'SOP Tiền bay',
            summary: 'Tóm tắt',
            contentMarkdown: '# Nội dung',
            checklistSteps: [' Bước 1 ', '   ', 'Bước 2'],
        } as TrainingDocument;

        const draft = trainingDocumentDraftFromDetail(doc);
        expect(canSubmitTrainingDocument(draft)).toBe(true);
        expect(toUpsertTrainingDocumentPayload({...draft, code: ' TRN-OPS-01 ', estimatedMinutes: 19.9})).toMatchObject({
            code: 'TRN-OPS-01',
            estimatedMinutes: 19,
            checklistSteps: ['Bước 1', 'Bước 2'],
        });
        expect(trainingDocumentFieldErrors({fields: {code: 'Duplicate'}})).toEqual({code: 'Duplicate'});
    });
});
