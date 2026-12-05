import {describe, expect, it} from 'vitest';
import type {TrainingCourseSection} from '@/types/training.types';
import {
    TRAINING_IMAGE_MAX_BYTES,
    TRAINING_OFFICE_TYPES,
    TRAINING_PDF_MAX_BYTES,
    TRAINING_VIDEO_MAX_BYTES,
    clampPdfPage,
    courseCallToAction,
    courseLessonProgress,
    defaultResourceTitle,
    flattenLessons,
    formatFileSize,
    isDocumentEmbedUrl,
    isLastSlide,
    isPositionSaveDue,
    isSupportedDocumentLink,
    isSupportedVideoLink,
    isVideoEmbedUrl,
    isVideoWatched,
    lessonHref,
    matchesCourseSearch,
    moveItem,
    neighbourLessons,
    nextPdfZoom,
    parseLessonParam,
    pdfBookSpread,
    pdfPageStep,
    pdfSpreadLabel,
    pickStartLesson,
    planBulkLessons,
    resourceFileKind,
    respacedSortOrders,
    resumePosition,
    slideCounter,
    slideIndexAfter,
    slidesLessonTitle,
    sumLessonMinutes,
    trainingAssetError,
    trainingAssetMaxBytes,
    trainingFileContentType,
} from '@/utils/course-helpers';

const sampleSections: TrainingCourseSection[] = [
    {
        id: 1,
        title: 'Section 1',
        sortOrder: 10,
        lessons: [
            {id: 101, title: 'L1', lessonType: 'VIDEO', durationMinutes: 10, sortOrder: 10, completed: true},
            {id: 102, title: 'L2', lessonType: 'SLIDES', durationMinutes: 15, sortOrder: 20, completed: false},
        ],
    },
    {
        id: 2,
        title: 'Section 2',
        sortOrder: 20,
        lessons: [
            {id: 201, title: 'L3', lessonType: 'DOCUMENT', durationMinutes: 20, sortOrder: 10, completed: false},
        ],
    },
];

describe('utils/course-helpers slides & video progress', () => {
    it('clamps slide navigation without wrap-around and formats counters', () => {
        expect(slideIndexAfter(0, 0, 'next')).toBe(0);
        expect(slideIndexAfter(0, 5, 'prev')).toBe(0);
        expect(slideIndexAfter(4, 5, 'next')).toBe(4);
        expect(slideIndexAfter(2, 5, 'first')).toBe(0);
        expect(slideIndexAfter(2, 5, 'last')).toBe(4);
        expect(slideIndexAfter(0, 5, 2.9)).toBe(2);
        expect(slideCounter(2, 12)).toBe('3/12');
        expect(slideCounter(0, 0)).toBe('0/0');
        expect(isLastSlide(4, 5)).toBe(true);
        expect(isLastSlide(3, 5)).toBe(false);
        expect(isLastSlide(0, 0)).toBe(false);
    });

    it('tracks 90% video completion, 5-second end-of-video resume reset, and save throttling', () => {
        expect(isVideoWatched(90, 100)).toBe(true);
        expect(isVideoWatched(89, 100)).toBe(false);
        expect(isVideoWatched(10, 0)).toBe(false);

        expect(resumePosition(0, 120)).toBe(0);
        expect(resumePosition(-5, 120)).toBe(0);
        expect(resumePosition(116, 120)).toBe(0);
        expect(resumePosition(60, 120)).toBe(60);

        expect(isPositionSaveDue(1000, 15_999)).toBe(false);
        expect(isPositionSaveDue(1000, 16_000)).toBe(true);
    });
});

describe('utils/course-helpers curriculum navigation & catalogue', () => {
    it('parses lesson URL params, picks start lesson, computes neighbours and progress', () => {
        expect(parseLessonParam('12')).toBe(12);
        expect(parseLessonParam('0')).toBeNull();
        expect(parseLessonParam('-1')).toBeNull();
        expect(parseLessonParam('abc')).toBeNull();
        expect(parseLessonParam(null)).toBeNull();

        expect(flattenLessons(sampleSections).map(l => l.id)).toEqual([101, 102, 201]);
        expect(pickStartLesson([], null)).toBeNull();
        expect(pickStartLesson(sampleSections, 201)).toBe(201);
        expect(pickStartLesson(sampleSections, 999)).toBe(102); // first unfinished
        expect(pickStartLesson([{
            id: 1, title: 'S', sortOrder: 10,
            lessons: [{id: 5, title: 'Done', lessonType: 'ARTICLE', durationMinutes: 5, sortOrder: 10, completed: true}],
        }], null)).toBe(5);

        expect(neighbourLessons(sampleSections, 102)).toEqual({prev: 101, next: 201});
        expect(neighbourLessons(sampleSections, 101)).toEqual({prev: null, next: 102});
        expect(neighbourLessons(sampleSections, 999)).toEqual({prev: null, next: null});
        expect(lessonHref('/operations/training', 'an-toan bay', 102)).toBe('/operations/training/an-toan%20bay?lesson=102');
        expect(lessonHref('/operations/training', 'sop', null)).toBe('/operations/training/sop');

        expect(courseLessonProgress(sampleSections)).toEqual({done: 1, total: 3, percent: 33});
        expect(courseLessonProgress([])).toEqual({done: 0, total: 0, percent: 0});
    });

    it('computes CTA state, accent-insensitive Vietnamese search, and total minutes', () => {
        expect(courseCallToAction('COMPLETED', 3)).toBe('done');
        expect(courseCallToAction('IN_PROGRESS', 0)).toBe('continue');
        expect(courseCallToAction('NOT_STARTED', 1)).toBe('continue');
        expect(courseCallToAction('NOT_STARTED', 0)).toBe('start');

        const course = {title: 'Điều phối UAV khẩn cấp', summary: 'Đào tạo đội bay', code: 'SOP-01'};
        expect(matchesCourseSearch(course, 'dieu phoi')).toBe(true);
        expect(matchesCourseSearch(course, 'doi bay')).toBe(true);
        expect(matchesCourseSearch(course, 'sop-01')).toBe(true);
        expect(matchesCourseSearch(course, '   ')).toBe(true);
        expect(matchesCourseSearch(course, 'không khớp')).toBe(false);

        expect(sumLessonMinutes([{durationMinutes: 10}, {durationMinutes: Number.NaN}, {durationMinutes: 5}])).toBe(15);
    });
});

describe('utils/course-helpers upload validation & bulk lesson planning', () => {
    it('infers MIME types from file extensions and enforces type/size limits', () => {
        expect(trainingFileContentType({type: '', name: 'Checklist.DOCX'})).toBe(TRAINING_OFFICE_TYPES[0]);
        expect(trainingFileContentType({type: 'video/mp4', name: 'x.bin'})).toBe('video/mp4');
        expect(trainingFileContentType({type: '', name: 'unknown.xyz'})).toBe('');

        expect(trainingAssetMaxBytes('video/mp4', 'video')).toBe(TRAINING_VIDEO_MAX_BYTES);
        expect(trainingAssetMaxBytes('image/png', 'image')).toBe(TRAINING_IMAGE_MAX_BYTES);
        expect(trainingAssetMaxBytes('application/pdf', 'pdf')).toBe(TRAINING_PDF_MAX_BYTES);
        expect(trainingAssetMaxBytes(TRAINING_OFFICE_TYPES[2], 'resource')).toBe(TRAINING_PDF_MAX_BYTES);
        expect(trainingAssetMaxBytes('application/zip', 'resource')).toBeNull();

        expect(trainingAssetError({type: 'application/pdf', size: 1000}, 'pdf')).toBeNull();
        expect(trainingAssetError({type: 'application/pdf', size: 0}, 'pdf')).toBe('size');
        expect(trainingAssetError({type: 'application/pdf', size: TRAINING_PDF_MAX_BYTES + 1}, 'pdf')).toBe('size');
        expect(trainingAssetError({type: 'text/plain', size: 10}, 'pdf')).toBe('type');

        expect(resourceFileKind('application/pdf')).toBe('pdf');
        expect(resourceFileKind(TRAINING_OFFICE_TYPES[0])).toBe('word');
        expect(resourceFileKind(TRAINING_OFFICE_TYPES[1])).toBe('slides');
        expect(resourceFileKind(TRAINING_OFFICE_TYPES[2])).toBe('sheet');
        expect(resourceFileKind('image/webp')).toBe('image');
        expect(resourceFileKind('application/octet-stream')).toBe('file');
        expect(defaultResourceTitle('  Quy trình.v1.pdf  ')).toBe('Quy trình.v1');
        expect(defaultResourceTitle('README')).toBe('README');
    });

    it('groups bulk dropped images into one naturally sorted SLIDES lesson and flags office/oversized/unknown rejections', () => {
        expect(slidesLessonTitle(['Quy trình 01.png', 'Quy trình 02.png'])).toBe('Quy trình');
        expect(slidesLessonTitle([])).toBe('Slide');

        const plan = planBulkLessons([
            {name: 'Intro.mp4', type: 'video/mp4', size: 1024},
            {name: 'Slide 10.png', type: 'image/png', size: 500},
            {name: 'Guide.pdf', type: 'application/pdf', size: 500},
            {name: 'Slide 2.png', type: 'image/png', size: 500},
            {name: 'Notes.docx', type: '', size: 500},
            {name: 'Huge.png', type: 'image/png', size: TRAINING_IMAGE_MAX_BYTES + 1},
            {name: 'Archive.zip', type: 'application/zip', size: 100},
        ]);

        expect(plan.lessons.map(l => ({type: l.type, title: l.title, names: l.files.map(f => f.name)}))).toEqual([
            {type: 'VIDEO', title: 'Intro', names: ['Intro.mp4']},
            {type: 'SLIDES', title: 'Slide', names: ['Slide 2.png', 'Slide 10.png']},
            {type: 'DOCUMENT', title: 'Guide', names: ['Guide.pdf']},
        ]);
        expect(plan.rejected.map(r => ({name: r.file.name, reason: r.reason}))).toEqual([
            {name: 'Notes.docx', reason: 'office'},
            {name: 'Huge.png', reason: 'size'},
            {name: 'Archive.zip', reason: 'type'},
        ]);
    });
});

describe('utils/course-helpers external links, PDF reader, and ordering', () => {
    it('validates YouTube/Vimeo and Google Docs/Drive links and rejects credentialed or non-https embeds', () => {
        expect(isSupportedVideoLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(true);
        expect(isSupportedVideoLink('https://youtu.be/dQw4w9WgXcQ')).toBe(true);
        expect(isSupportedVideoLink('https://m.youtube.com/shorts/dQw4w9WgXcQ')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/123456789/abcdef12')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/channels/staffpicks/123456')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/groups/uav/videos/123456')).toBe(true);
        expect(isSupportedVideoLink('https://user:pass@youtu.be/dQw4w9WgXcQ')).toBe(false);
        expect(isSupportedVideoLink('https://example.com/video.mp4')).toBe(false);

        expect(isVideoEmbedUrl('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')).toBe(true);
        expect(isVideoEmbedUrl('https://player.vimeo.com/video/123456789')).toBe(true);
        expect(isVideoEmbedUrl('http://player.vimeo.com/video/123456789')).toBe(false);

        const docId = '1AbCdEfGhIjKlMnOpQrStUvWxYz';
        expect(isSupportedDocumentLink(`https://docs.google.com/document/d/${docId}/edit`)).toBe(true);
        expect(isSupportedDocumentLink(`https://drive.google.com/file/d/${docId}/view`)).toBe(true);
        expect(isSupportedDocumentLink(`http://docs.google.com/document/d/${docId}/edit`)).toBe(false);
        expect(isSupportedDocumentLink('https://evil.example.com/file/d/short')).toBe(false);

        expect(isDocumentEmbedUrl(`https://docs.google.com/presentation/d/${docId}/preview`)).toBe(true);
        expect(isDocumentEmbedUrl('https://attacker.com/iframe')).toBe(false);
    });

    it('handles PDF zoom steps, 2-page book spreads, array reordering, sort orders, and file sizes', () => {
        expect(nextPdfZoom(1, 'in')).toBe(1.25);
        expect(nextPdfZoom(3, 'in')).toBe(3);
        expect(nextPdfZoom(1, 'out')).toBe(0.75);
        expect(nextPdfZoom(0.5, 'out')).toBe(0.5);

        expect(clampPdfPage(' 3 ', 5)).toBe(3);
        expect(clampPdfPage(99, 5)).toBe(5);
        expect(clampPdfPage('', 5)).toBeNull();
        expect(clampPdfPage(1, 0)).toBeNull();

        expect(pdfBookSpread(2, 5, true)).toEqual([1, 2]);
        expect(pdfBookSpread(5, 5, true)).toEqual([5]);
        expect(pdfBookSpread(2, 5, false)).toEqual([2]);
        expect(pdfBookSpread(1, 0, true)).toEqual([]);
        expect(pdfPageStep(true, 4)).toBe(2);
        expect(pdfPageStep(true, 1)).toBe(1);
        expect(pdfSpreadLabel([])).toBe('—');
        expect(pdfSpreadLabel([5])).toBe('5');
        expect(pdfSpreadLabel([3, 4])).toBe('3–4');

        const list = ['a', 'b', 'c'];
        expect(moveItem(list, 0, 2)).toEqual(['b', 'c', 'a']);
        expect(moveItem(list, 1, 1)).toBe(list);
        expect(moveItem(list, -1, 1)).toBe(list);
        expect(respacedSortOrders(3)).toEqual([10, 20, 30]);

        expect(formatFileSize(1_500_000)).toBe('1.5 MB');
        expect(formatFileSize(2_000_000)).toBe('2 MB');
        expect(formatFileSize(820_000)).toBe('820 KB');
        expect(formatFileSize(12)).toBe('12 B');
        expect(formatFileSize(-1)).toBe('');
        expect(formatFileSize(null)).toBe('');
    });
});
