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
    type AdminTrainingLesson,
    type TrainingDocument,
} from '@/forms/training-form';

function makeLesson(overrides: Partial<AdminTrainingLesson> = {}): AdminTrainingLesson {
    return {
        id: 1,
        courseId: 10,
        sectionTitle: 'Sec 1',
        title: 'Lesson 1',
        type: 'VIDEO',
        sortOrder: 1,
        durationMinutes: 10,
        active: true,
        videoUrl: null,
        videoAssetId: null,
        videoFileName: null,
        bodyMarkdown: null,
        slides: [],
        documentAssetId: null,
        documentFileName: null,
        documentUrl: null,
        document: null,
        resources: [],
        ...overrides,
    };
}

describe('training-form branch coverage', () => {
    it('covers lessonPayloadFromDetail with nullish sectionTitle, slides with null caption, and undefined vs populated resources', () => {
        const payload1 = lessonPayloadFromDetail(
            makeLesson({
                sectionTitle: undefined as unknown as string,
                slides: [{assetId: 5, caption: undefined as unknown as string, url: null}],
                documentAssetId: undefined,
                documentUrl: undefined,
                resources: undefined,
            }),
        );
        expect(payload1.sectionTitle).toBe('');
        expect(payload1.slides).toEqual([{assetId: 5, caption: ''}]);
        expect(payload1.resources).toBeUndefined();

        const payload2 = lessonPayloadFromDetail(
            makeLesson({
                slides: undefined as unknown as AdminTrainingLesson['slides'],
                resources: [{assetId: 9, title: 'Guide', contentType: 'application/pdf', size: 100}],
            }),
            {active: false},
        );
        expect(payload2.slides).toEqual([]);
        expect(payload2.resources).toEqual([{assetId: 9, title: 'Guide'}]);
        expect(payload2.active).toBe(false);
    });

    it('covers lessonDraftFromDetail across all nullable fallbacks (video, slides, document EMBED vs FILE, resources)', () => {
        const blank = lessonDraftFromDetail(null, 2, 'Intro');
        expect(blank.sortOrder).toBe(2);

        const withLinkAndFallbacks = lessonDraftFromDetail(
            makeLesson({
                sectionTitle: undefined as unknown as string,
                videoUrl: 'https://youtu.be/abc',
                videoAssetId: 77,
                videoFileName: null,
                bodyMarkdown: undefined,
                slides: [
                    {assetId: 1, caption: null as unknown as string, url: undefined as unknown as string},
                    {assetId: 2, caption: 'Cap', url: 'https://cdn/2.png'},
                ],
                documentUrl: 'https://docs.google.com/doc',
                documentAssetId: 88,
                documentFileName: null,
                document: {kind: 'EMBED', url: 'https://docs.google.com/doc'} as AdminTrainingLesson['document'],
                resources: [
                    {assetId: 3, title: undefined as unknown as string, contentType: undefined, size: undefined},
                    {assetId: 4, title: 'Checklist', contentType: 'application/pdf', size: 4096},
                ],
            }),
            1,
            '',
        );
        expect(withLinkAndFallbacks.sectionTitle).toBe('');
        expect(withLinkAndFallbacks.videoSource).toBe('LINK');
        expect(withLinkAndFallbacks.videoFileName).toBe('Tệp đã tải lên #77');
        expect(withLinkAndFallbacks.slides[0]).toMatchObject({caption: '', previewUrl: null});
        expect(withLinkAndFallbacks.documentSource).toBe('LINK');
        expect(withLinkAndFallbacks.documentFileName).toBe('Tệp PDF đã tải lên #88');
        expect(withLinkAndFallbacks.resources[0]).toMatchObject({title: '', contentType: null, size: null});

        const withFileDocAndNullLists = lessonDraftFromDetail(
            makeLesson({
                videoUrl: null,
                videoAssetId: null,
                videoFileName: null,
                slides: undefined as unknown as AdminTrainingLesson['slides'],
                documentUrl: null,
                documentAssetId: null,
                documentFileName: null,
                document: {kind: 'FILE', fileName: 'manual.pdf', url: 'https://cdn/m.pdf'} as AdminTrainingLesson['document'],
                resources: undefined,
            }),
            1,
            '',
        );
        expect(withFileDocAndNullLists.videoSource).toBe('FILE');
        expect(withFileDocAndNullLists.videoFileName).toBeNull();
        expect(withFileDocAndNullLists.documentSource).toBe('FILE');
        expect(withFileDocAndNullLists.documentFileName).toBe('manual.pdf');
        expect(withFileDocAndNullLists.slides).toEqual([]);
        expect(withFileDocAndNullLists.resources).toEqual([]);

        const withNoDocAtAll = lessonDraftFromDetail(
            makeLesson({
                documentAssetId: null,
                documentFileName: null,
                document: null,
            }),
            1,
            '',
        );
        expect(withNoDocAtAll.documentFileName).toBeNull();
    });

    it('covers lessonDraftProblem and toUpsertTrainingLessonPayload for all lesson types and edge values', () => {
        const base = lessonDraftFromDetail(null, 1, 'S1');
        base.title = 'T';

        // DOCUMENT LINK missing url vs valid
        const docLink = {...base, type: 'DOCUMENT' as const, documentSource: 'LINK' as const, documentUrl: '  '};
        expect(lessonDraftProblem(docLink)).toBe('Nhập liên kết tài liệu.');
        docLink.documentUrl = ' https://docs.example/a ';
        expect(lessonDraftProblem(docLink)).toBeNull();
        const docLinkPayload = toUpsertTrainingLessonPayload({...docLink, durationMinutes: Number.NaN}, 9);
        expect(docLinkPayload.durationMinutes).toBe(0);
        expect(docLinkPayload.documentUrl).toBe('https://docs.example/a');
        expect(docLinkPayload.documentAssetId).toBeNull();

        // VIDEO FILE valid + SLIDES valid + ARTICLE
        const videoFile = {...base, type: 'VIDEO' as const, videoSource: 'FILE' as const, videoAssetId: 55, bodyMarkdown: '  notes  '};
        expect(toUpsertTrainingLessonPayload(videoFile, 9)).toMatchObject({
            videoAssetId: 55,
            videoUrl: null,
            bodyMarkdown: 'notes',
            slides: [],
        });

        const slidesDraft = {
            ...base,
            type: 'SLIDES' as const,
            slides: [{key: 'k1', assetId: 12, caption: '  cap  ', previewUrl: null}],
        };
        expect(toUpsertTrainingLessonPayload(slidesDraft, 9).slides).toEqual([{assetId: 12, caption: 'cap'}]);
    });

    it('covers trainingDocument helpers across empty/NaN/nullish branches', () => {
        expect(emptyTrainingDocumentDraft('CUSTOMER').code).toBe('TRN-CUST-01');
        expect(emptyTrainingDocumentDraft('OPERATIONS').code).toBe('TRN-OPS-01');
        expect(emptyTrainingDocumentDraft('ADMIN').code).toBe('TRN-ADM-01');

        const doc = {
            id: 1,
            code: 'C1',
            targetPortal: 'ADMIN',
            category: 'SOP',
            level: 'STANDARD',
            versionTag: '',
            estimatedMinutes: 0,
            isMandatory: false,
            sortOrder: 0,
            active: true,
            title: 'Title',
            summary: 'Sum',
            contentMarkdown: 'Body',
            checklistSteps: [],
        } as unknown as TrainingDocument;
        const draft = trainingDocumentDraftFromDetail(doc);
        expect(draft.versionTag).toBe('SOP-2026.1');
        expect(draft.estimatedMinutes).toBe(15);
        expect(draft.sortOrder).toBe(10);
        expect(draft.checklistSteps).toEqual([]);
        expect(canSubmitTrainingDocument(draft)).toBe(true);

        const payload = toUpsertTrainingDocumentPayload({
            ...draft,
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
        expect(trainingLessonFieldErrors({fields: {title: 'Required'}})).toEqual({title: 'Required'});
        expect(trainingDocumentFieldErrors(null)).toBeNull();
        expect(trainingDocumentFieldErrors({fields: {code: 'Dup'}})).toEqual({code: 'Dup'});
    });
});
