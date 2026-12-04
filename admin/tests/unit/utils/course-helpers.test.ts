import {describe, expect, it} from 'vitest';
import {
    TRAINING_OFFICE_TYPES,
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
import type {TrainingCourseSection} from '@/types/training.types';

describe('utils/course-helpers', () => {
    it('handles slide deck movement clamping, counter, and video progress/resume thresholds', () => {
        expect(slideIndexAfter(0, 0, 'next')).toBe(0);
        expect(slideIndexAfter(0, 5, 'prev')).toBe(0);
        expect(slideIndexAfter(2, 5, 'next')).toBe(3);
        expect(slideIndexAfter(2, 5, 'first')).toBe(0);
        expect(slideIndexAfter(2, 5, 'last')).toBe(4);
        expect(slideIndexAfter(0, 5, 99)).toBe(4);
        expect(slideCounter(2, 5)).toBe('3/5');
        expect(slideCounter(0, 0)).toBe('0/0');
        expect(isLastSlide(4, 5)).toBe(true);
        expect(isLastSlide(3, 5)).toBe(false);

        expect(isVideoWatched(90, 100)).toBe(true);
        expect(isVideoWatched(89, 100)).toBe(false);
        expect(isVideoWatched(10, 0)).toBe(false);
        expect(resumePosition(0, 100)).toBe(0);
        expect(resumePosition(95, 100)).toBe(0); // within 5s of end
        expect(resumePosition(40, 100)).toBe(40);
        expect(isPositionSaveDue(1000, 16_000)).toBe(true);
        expect(isPositionSaveDue(1000, 15_999)).toBe(false);
    });

    it('navigates course curriculum, picks start lesson, computes CTA/progress, and matches accented Vietnamese search', () => {
        const sections = [
            {
                title: 'S1',
                lessons: [
                    {id: 10, completed: true, durationMinutes: 5},
                    {id: 11, completed: false, durationMinutes: 10},
                ],
            },
            {
                title: 'S2',
                lessons: [{id: 12, completed: false, durationMinutes: 15}],
            },
        ] as unknown as TrainingCourseSection[];

        expect(flattenLessons(sections).map(l => l.id)).toEqual([10, 11, 12]);
        expect(parseLessonParam('12')).toBe(12);
        expect(parseLessonParam('0')).toBeNull();
        expect(parseLessonParam('abc')).toBeNull();

        expect(pickStartLesson([], null)).toBeNull();
        expect(pickStartLesson(sections, 12)).toBe(12);
        expect(pickStartLesson(sections, 999)).toBe(11); // first unfinished
        expect(neighbourLessons(sections, 11)).toEqual({prev: 10, next: 12});
        expect(neighbourLessons(sections, 999)).toEqual({prev: null, next: null});
        expect(lessonHref('/admin/training', 'uav 101', 11)).toBe('/admin/training/uav%20101?lesson=11');
        expect(lessonHref('/admin/training', 'uav 101', null)).toBe('/admin/training/uav%20101');

        expect(courseCallToAction('COMPLETED', 3)).toBe('done');
        expect(courseCallToAction('IN_PROGRESS', 0)).toBe('continue');
        expect(courseCallToAction('NOT_STARTED', 1)).toBe('continue');
        expect(courseCallToAction('NOT_STARTED', 0)).toBe('start');

        expect(courseLessonProgress(sections)).toEqual({done: 1, total: 3, percent: 33});
        expect(sumLessonMinutes([{durationMinutes: 5}, {durationMinutes: Number.NaN}, {durationMinutes: 7}])).toBe(12);

        const course = {title: 'Đào tạo Điều phối', summary: 'Quy trình bay', code: 'TRN-01'};
        expect(matchesCourseSearch(course, 'dao tao dieu phoi')).toBe(true);
        expect(matchesCourseSearch(course, 'trn-01')).toBe(true);
        expect(matchesCourseSearch(course, '')).toBe(true);
        expect(matchesCourseSearch(course, 'missing')).toBe(false);
    });

    it('validates asset MIME/size limits, infers Office MIME from extension, and plans bulk lessons', () => {
        expect(trainingFileContentType({type: '', name: 'report.DOCX'})).toBe(TRAINING_OFFICE_TYPES[0]);
        expect(trainingFileContentType({type: '', name: 'unknown.xyz'})).toBe('');
        expect(trainingAssetMaxBytes('video/mp4', 'video')).toBe(TRAINING_VIDEO_MAX_BYTES);
        expect(trainingAssetMaxBytes('application/pdf', 'video')).toBeNull();
        expect(trainingAssetError({type: 'application/pdf', size: 0}, 'pdf')).toBe('size');
        expect(trainingAssetError({type: 'text/plain', size: 10}, 'resource')).toBe('type');
        expect(trainingAssetError({type: '', name: 'sheet.xlsx', size: 500}, 'resource')).toBeNull();

        expect(resourceFileKind('application/pdf')).toBe('pdf');
        expect(resourceFileKind(TRAINING_OFFICE_TYPES[0])).toBe('word');
        expect(resourceFileKind(TRAINING_OFFICE_TYPES[1])).toBe('slides');
        expect(resourceFileKind(TRAINING_OFFICE_TYPES[2])).toBe('sheet');
        expect(resourceFileKind('image/png')).toBe('image');
        expect(resourceFileKind(null)).toBe('file');
        expect(defaultResourceTitle('  01. Intro.mp4 ')).toBe('01. Intro');
        expect(defaultResourceTitle('README')).toBe('README');

        expect(slidesLessonTitle(['Quy trình 01.png', 'Quy trình 02.png'])).toBe('Quy trình');
        expect(slidesLessonTitle([])).toBe('Slide');

        const plan = planBulkLessons([
            {name: 'intro.mp4', type: 'video/mp4', size: 1024},
            {name: 'Slide 10.png', type: 'image/png', size: 100},
            {name: 'Slide 2.png', type: 'image/png', size: 100},
            {name: 'sop.pdf', type: 'application/pdf', size: 2048},
            {name: 'notes.docx', type: '', size: 500},
            {name: 'empty.pdf', type: 'application/pdf', size: 0},
            {name: 'malware.exe', type: 'application/x-msdownload', size: 100},
        ]);

        expect(plan.lessons.map(l => ({type: l.type, title: l.title, names: l.files.map(f => f.name)}))).toEqual([
            {type: 'VIDEO', title: 'intro', names: ['intro.mp4']},
            {type: 'SLIDES', title: 'Slide', names: ['Slide 2.png', 'Slide 10.png']},
            {type: 'DOCUMENT', title: 'sop', names: ['sop.pdf']},
        ]);
        expect(plan.rejected.map(r => ({name: r.file.name, reason: r.reason}))).toEqual([
            {name: 'notes.docx', reason: 'office'},
            {name: 'empty.pdf', reason: 'size'},
            {name: 'malware.exe', reason: 'type'},
        ]);
    });

    it('validates YouTube/Vimeo video links, embed URLs, and Google Docs/Drive document URLs strictly', () => {
        expect(isSupportedVideoLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(true);
        expect(isSupportedVideoLink('https://youtu.be/dQw4w9WgXcQ')).toBe(true);
        expect(isSupportedVideoLink('https://m.youtube.com/shorts/dQw4w9WgXcQ')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/123456789/abcdef12')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/channels/staff/123456789')).toBe(true);
        expect(isSupportedVideoLink('https://vimeo.com/groups/uav/videos/123456789')).toBe(true);
        // Rejects non-embed hosts, userinfo, non-standard ports, bad IDs
        expect(isSupportedVideoLink('https://user:pass@youtu.be/dQw4w9WgXcQ')).toBe(false);
        expect(isSupportedVideoLink('https://youtu.be:8443/dQw4w9WgXcQ')).toBe(false);
        expect(isSupportedVideoLink('https://evil.com/watch?v=dQw4w9WgXcQ')).toBe(false);

        expect(isVideoEmbedUrl('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')).toBe(true);
        expect(isVideoEmbedUrl('https://player.vimeo.com/video/123456789')).toBe(true);
        expect(isVideoEmbedUrl('http://player.vimeo.com/video/123456789')).toBe(false);

        const gId = 'A'.repeat(24);
        expect(isSupportedDocumentLink(`https://docs.google.com/document/d/${gId}/edit`)).toBe(true);
        expect(isSupportedDocumentLink(`https://drive.google.com/file/d/${gId}/preview`)).toBe(true);
        expect(isSupportedDocumentLink(`http://docs.google.com/document/d/${gId}/edit`)).toBe(false);
        expect(isSupportedDocumentLink('https://docs.google.com/document/d/short/edit')).toBe(false);
        expect(isDocumentEmbedUrl('https://docs.google.com/document/d/abc/preview')).toBe(true);
        expect(isDocumentEmbedUrl('https://example.com/doc.pdf')).toBe(false);
    });

    it('handles PDF zoom steps, page clamping, open-book spread, list reordering, and decimal file sizes', () => {
        expect(nextPdfZoom(1, 'in')).toBe(1.25);
        expect(nextPdfZoom(3, 'in')).toBe(3);
        expect(nextPdfZoom(1, 'out')).toBe(0.75);
        expect(nextPdfZoom(0.5, 'out')).toBe(0.5);

        expect(clampPdfPage(' 3 ', 10)).toBe(3);
        expect(clampPdfPage(99, 10)).toBe(10);
        expect(clampPdfPage(-2, 10)).toBe(1);
        expect(clampPdfPage('', 10)).toBeNull();
        expect(clampPdfPage(1, 0)).toBeNull();

        expect(pdfBookSpread(2, 5, true)).toEqual([1, 2]);
        expect(pdfBookSpread(5, 5, true)).toEqual([5]);
        expect(pdfBookSpread(2, 5, false)).toEqual([2]);
        expect(pdfBookSpread(1, 0, true)).toEqual([]);
        expect(pdfPageStep(true, 5)).toBe(2);
        expect(pdfPageStep(true, 1)).toBe(1);
        expect(pdfSpreadLabel([1, 2])).toBe('1–2');
        expect(pdfSpreadLabel([5])).toBe('5');
        expect(pdfSpreadLabel([])).toBe('—');

        const arr = ['a', 'b', 'c'];
        expect(moveItem(arr, 0, 2)).toEqual(['b', 'c', 'a']);
        expect(moveItem(arr, 1, 1)).toBe(arr);
        expect(moveItem(arr, -1, 1)).toBe(arr);
        expect(respacedSortOrders(3)).toEqual([10, 20, 30]);

        expect(formatFileSize(1_500_000)).toBe('1.5 MB');
        expect(formatFileSize(2_000_000)).toBe('2 MB');
        expect(formatFileSize(820_000)).toBe('820 KB');
        expect(formatFileSize(12)).toBe('12 B');
        expect(formatFileSize(-1)).toBe('');
    });
});
