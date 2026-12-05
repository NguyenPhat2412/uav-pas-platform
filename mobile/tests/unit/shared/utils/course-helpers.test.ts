import {describe, expect, test} from 'vitest';
import {
    LESSON_TYPE_LABELS,
    TRAINING_IMAGE_MAX_BYTES,
    TRAINING_OFFICE_MAX_BYTES,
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
} from '@/shared/utils/course-helpers';
import type {TrainingCourseSection} from '@/shared/types/training.types';

const sections: TrainingCourseSection[] = [
    {
        title: 'Intro',
        lessons: [
            {id: 10, title: 'L1', completed: true, durationMinutes: 5} as never,
            {id: 11, title: 'L2', completed: false, durationMinutes: 10} as never,
        ],
    },
    {
        title: 'Safety',
        lessons: [{id: 12, title: 'L3', completed: false, durationMinutes: Number.NaN} as never],
    },
];

describe('shared/utils/course-helpers', () => {
    test('handles slide clamping, video completion/resume/save intervals, and lesson navigation', () => {
        expect(slideIndexAfter(0, 0, 'next')).toBe(0);
        expect(slideIndexAfter(0, 5, 'prev')).toBe(0);
        expect(slideIndexAfter(4, 5, 'next')).toBe(4);
        expect(slideIndexAfter(2, 5, 'first')).toBe(0);
        expect(slideIndexAfter(2, 5, 'last')).toBe(4);
        expect(slideIndexAfter(2, 5, 2.9)).toBe(2);
        expect(slideCounter(2, 5)).toBe('3/5');
        expect(slideCounter(0, 0)).toBe('0/0');
        expect(isLastSlide(4, 5)).toBe(true);
        expect(isLastSlide(3, 5)).toBe(false);

        expect(isVideoWatched(90, 100)).toBe(true);
        expect(isVideoWatched(89, 100)).toBe(false);
        expect(isVideoWatched(10, 0)).toBe(false);
        expect(resumePosition(40, 100)).toBe(40);
        expect(resumePosition(96, 100)).toBe(0);
        expect(resumePosition(-5, 100)).toBe(0);
        expect(isPositionSaveDue(1000, 16_000)).toBe(true);
        expect(isPositionSaveDue(1000, 10_000)).toBe(false);

        expect(flattenLessons(sections)).toHaveLength(3);
        expect(parseLessonParam('12')).toBe(12);
        expect(parseLessonParam('0')).toBeNull();
        expect(parseLessonParam('abc')).toBeNull();
        expect(parseLessonParam(null)).toBeNull();

        expect(pickStartLesson([], null)).toBeNull();
        expect(pickStartLesson(sections, 12)).toBe(12);
        expect(pickStartLesson(sections, 999)).toBe(11); // first unfinished
        expect(pickStartLesson([{title: 'A', lessons: [{id: 1, completed: true} as never]}], null)).toBe(1);

        expect(neighbourLessons(sections, 11)).toEqual({prev: 10, next: 12});
        expect(neighbourLessons(sections, 10)).toEqual({prev: null, next: 11});
        expect(neighbourLessons(sections, 999)).toEqual({prev: null, next: null});
        expect(lessonHref('/training', 'a/b', 10)).toBe('/training/a%2Fb?lesson=10');
        expect(lessonHref('/training', 'safety', null)).toBe('/training/safety');

        expect(courseCallToAction('COMPLETED', 3)).toBe('done');
        expect(courseCallToAction('IN_PROGRESS', 0)).toBe('continue');
        expect(courseCallToAction('NOT_STARTED', 1)).toBe('continue');
        expect(courseCallToAction('NOT_STARTED', 0)).toBe('start');

        expect(matchesCourseSearch({title: 'Đào tạo vận hành', summary: '', code: 'SOP-1'}, 'dao tao')).toBe(true);
        expect(matchesCourseSearch({title: 'Safety', summary: '', code: 'S1'}, '   ')).toBe(true);
        expect(matchesCourseSearch({title: 'Safety', summary: '', code: 'S1'}, 'missing')).toBe(false);
        expect(sumLessonMinutes(flattenLessons(sections))).toBe(15);
        expect(courseLessonProgress(sections)).toEqual({done: 1, total: 3, percent: 33});
        expect(courseLessonProgress([])).toEqual({done: 0, total: 0, percent: 0});
    });

    test('validates upload file types/sizes, classifies resources, and plans bulk lessons', () => {
        expect(trainingFileContentType({type: 'video/mp4'})).toBe('video/mp4');
        expect(trainingFileContentType({type: '', name: 'guide.DOCX'})).toBe(TRAINING_OFFICE_TYPES[0]);
        expect(trainingFileContentType({type: '', name: 'unknown.xyz'})).toBe('');

        expect(trainingAssetMaxBytes('video/mp4', 'video')).toBe(TRAINING_VIDEO_MAX_BYTES);
        expect(trainingAssetMaxBytes('image/png', 'image')).toBe(TRAINING_IMAGE_MAX_BYTES);
        expect(trainingAssetMaxBytes('application/pdf', 'pdf')).toBe(TRAINING_PDF_MAX_BYTES);
        expect(trainingAssetMaxBytes(TRAINING_OFFICE_TYPES[2], 'resource')).toBe(TRAINING_OFFICE_MAX_BYTES);
        expect(trainingAssetMaxBytes('image/webp', 'resource')).toBe(TRAINING_IMAGE_MAX_BYTES);
        expect(trainingAssetMaxBytes('application/pdf', 'resource')).toBe(TRAINING_PDF_MAX_BYTES);
        expect(trainingAssetMaxBytes('text/plain', 'resource')).toBeNull();

        expect(trainingAssetError({type: 'text/plain', size: 10}, 'pdf')).toBe('type');
        expect(trainingAssetError({type: 'application/pdf', size: 0}, 'pdf')).toBe('size');
        expect(trainingAssetError({type: 'application/pdf', size: TRAINING_PDF_MAX_BYTES + 1}, 'pdf')).toBe('size');
        expect(trainingAssetError({type: 'application/pdf', size: 1024}, 'pdf')).toBeNull();

        expect(resourceFileKind('application/pdf')).toBe('pdf');
        expect(resourceFileKind(TRAINING_OFFICE_TYPES[0])).toBe('word');
        expect(resourceFileKind(TRAINING_OFFICE_TYPES[1])).toBe('slides');
        expect(resourceFileKind(TRAINING_OFFICE_TYPES[2])).toBe('sheet');
        expect(resourceFileKind('image/jpeg')).toBe('image');
        expect(resourceFileKind(null)).toBe('file');

        expect(defaultResourceTitle('  SOP-01.pdf  ')).toBe('SOP-01');
        expect(defaultResourceTitle('README')).toBe('README');

        expect(slidesLessonTitle([])).toBe('Slide');
        expect(slidesLessonTitle(['Quy trình 01.png', 'Quy trình 02.png'])).toBe('Quy trình');
        expect(slidesLessonTitle(['alpha.png', 'beta.png'])).toBe('alpha');

        const bulk = planBulkLessons([
            {name: 'intro.mp4', type: 'video/mp4', size: 1000},
            {name: 'Slide 10.png', type: 'image/png', size: 500},
            {name: 'Slide 2.png', type: 'image/png', size: 500},
            {name: 'manual.pdf', type: 'application/pdf', size: 800},
            {name: 'notes.docx', type: '', size: 400},
            {name: 'bad.exe', type: 'application/octet-stream', size: 100},
            {name: 'empty.pdf', type: 'application/pdf', size: 0},
        ]);
        expect(bulk.lessons.map(l => [l.type, l.title])).toEqual([
            ['VIDEO', 'intro'],
            ['SLIDES', 'Slide'],
            ['DOCUMENT', 'manual'],
        ]);
        expect(bulk.lessons[1]?.files.map(f => f.name)).toEqual(['Slide 2.png', 'Slide 10.png']);
        expect(bulk.rejected.map(r => r.reason)).toEqual(['office', 'type', 'size']);
    });

    test('validates YouTube/Vimeo/Google Docs URLs, PDF zoom/spreads, array reorder, and file sizes', () => {
        expect(isSupportedVideoLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(true);
        expect(isSupportedVideoLink('https://m.youtube.com/shorts/dQw4w9WgXcQ')).toBe(true);
        expect(isSupportedVideoLink('https://youtu.be/dQw4w9WgXcQ')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/123456789')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/123456789/abcdef12')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/channels/staff/123456789')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/groups/uav/videos/123456789')).toBe(true);
        expect(isSupportedVideoLink('https://user:pass@youtube.com/watch?v=dQw4w9WgXcQ')).toBe(false);
        expect(isSupportedVideoLink('https://youtube.com:8443/watch?v=dQw4w9WgXcQ')).toBe(false);
        expect(isSupportedVideoLink('https://evil.example/watch?v=dQw4w9WgXcQ')).toBe(false);
        expect(isSupportedVideoLink('not a url')).toBe(false);

        expect(isVideoEmbedUrl('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')).toBe(true);
        expect(isVideoEmbedUrl('https://player.vimeo.com/video/123456')).toBe(true);
        expect(isVideoEmbedUrl('http://player.vimeo.com/video/123456')).toBe(false);

        const docId = 'A'.repeat(24);
        expect(isSupportedDocumentLink(`https://docs.google.com/document/d/${docId}/edit`)).toBe(true);
        expect(isSupportedDocumentLink(`https://drive.google.com/file/d/${docId}/view`)).toBe(true);
        expect(isSupportedDocumentLink('https://docs.google.com/document/d/short/edit')).toBe(false);
        expect(isSupportedDocumentLink('https://example.com/file.pdf')).toBe(false);
        expect(isDocumentEmbedUrl(`https://docs.google.com/presentation/d/${docId}/embed`)).toBe(true);
        expect(isDocumentEmbedUrl('http://docs.google.com/doc')).toBe(false);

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
        expect(pdfPageStep(true, 5)).toBe(2);
        expect(pdfPageStep(false, 5)).toBe(1);
        expect(pdfSpreadLabel([])).toBe('—');
        expect(pdfSpreadLabel([5])).toBe('5');
        expect(pdfSpreadLabel([3, 4])).toBe('3–4');

        const list = ['a', 'b', 'c'];
        expect(moveItem(list, 0, 2)).toEqual(['b', 'c', 'a']);
        expect(moveItem(list, 1, 1)).toBe(list);
        expect(moveItem(list, -1, 1)).toBe(list);
        expect(respacedSortOrders(3)).toEqual([10, 20, 30]);
        expect(LESSON_TYPE_LABELS.ARTICLE).toBe('Bài đọc');

        expect(formatFileSize(null)).toBe('');
        expect(formatFileSize(-1)).toBe('');
        expect(formatFileSize(512)).toBe('512 B');
        expect(formatFileSize(1500)).toBe('2 KB');
        expect(formatFileSize(2_000_000)).toBe('2 MB');
        expect(formatFileSize(1_550_000)).toBe('1.6 MB');
    });
});
