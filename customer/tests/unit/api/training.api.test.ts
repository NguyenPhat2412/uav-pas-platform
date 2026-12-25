// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {trainingService} from '@/api/training.api';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});

describe('trainingService', () => {
    beforeEach(() => {
        localStorage.clear();
        document.cookie = 'XSRF-TOKEN=csrf-train';
    });

    it('omits ALL category and blank search in getOverview and wires course/lesson/admin endpoints', async () => {
        const calls: Array<{method: string; path: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            const u = new URL(String(input));
            calls.push({
                method: init.method ?? 'GET',
                path: u.pathname + u.search,
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return json({});
        }));

        await trainingService.getOverview({portal: 'CUSTOMER', category: 'ALL', search: '   '});
        await trainingService.getOverview({portal: 'CUSTOMER', category: 'SAFETY', search: ' pin '});
        await trainingService.getByCode('safety-101');
        await trainingService.updateProgress(5, {completed: true, progressPercent: 100});
        await trainingService.createDocument({code: 'D1', title: 'Doc', portalTier: 'CUSTOMER', category: 'SAFETY'});
        await trainingService.updateDocument(5, {code: 'D1', title: 'Doc 2', portalTier: 'CUSTOMER', category: 'SAFETY'});
        await trainingService.listCourses('CUSTOMER');
        await trainingService.getCourse('safety-101');
        await trainingService.getLesson(9);
        await trainingService.updateLessonProgress(9, {completed: true, positionSeconds: 60});
        await trainingService.adminListLessons(5);
        await trainingService.adminCreateLesson({courseId: 5, title: 'L1', type: 'ARTICLE', sortOrder: 1});
        await trainingService.adminUpdateLesson(9, {courseId: 5, title: 'L1b', type: 'ARTICLE', sortOrder: 1});
        await trainingService.adminDeleteLesson(9);
        await trainingService.adminSetCover(5, 88);

        expect(calls.map(c => `${c.method} ${c.path}`)).toEqual([
            'GET /api/v1/training?portal=CUSTOMER',
            'GET /api/v1/training?portal=CUSTOMER&category=SAFETY&search=pin',
            'GET /api/v1/training/safety-101',
            'PUT /api/v1/training/5/progress',
            'POST /api/v1/training',
            'PUT /api/v1/training/5',
            'GET /api/v1/training/courses?portal=CUSTOMER',
            'GET /api/v1/training/courses/safety-101',
            'GET /api/v1/training/lessons/9',
            'PUT /api/v1/training/lessons/9/progress',
            'GET /api/v1/training/admin/courses/5/lessons',
            'POST /api/v1/training/admin/lessons',
            'PUT /api/v1/training/admin/lessons/9',
            'DELETE /api/v1/training/admin/lessons/9',
            'PUT /api/v1/training/admin/courses/5/cover',
        ]);
        expect(calls[14].body).toEqual({assetId: 88});
    });

    it('uploadAsset sends signed PUT via XMLHttpRequest with withCredentials=false, reports progress, and confirms', async () => {
        const fetchCalls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            fetchCalls.push(url);
            if (url.endsWith('/admin/assets')) {
                return json({
                    assetId: 44,
                    method: 'PUT',
                    uploadUrl: 'https://r2.test/train/44',
                    headers: {'Content-Type': 'video/mp4', 'If-None-Match': '*'},
                });
            }
            return json({assetId: 44, status: 'READY'});
        }));

        const xhrLog: {method?: string; url?: string; withCredentials?: boolean; headers: Record<string, string>} = {headers: {}};
        class FakeXHR {
            withCredentials = true;
            status = 200;
            upload: {onprogress: ((e: {lengthComputable: boolean; loaded: number; total: number}) => void) | null} = {onprogress: null};
            onload: (() => void) | null = null;
            onerror: (() => void) | null = null;
            onabort: (() => void) | null = null;
            open(method: string, url: string) {
                xhrLog.method = method;
                xhrLog.url = url;
            }
            setRequestHeader(k: string, v: string) {
                xhrLog.headers[k] = v;
            }
            send() {
                xhrLog.withCredentials = this.withCredentials;
                this.upload.onprogress?.({lengthComputable: true, loaded: 50, total: 100});
                this.onload?.();
            }
            abort() {
                this.onabort?.();
            }
        }
        vi.stubGlobal('XMLHttpRequest', FakeXHR);

        const progress: number[] = [];
        const res = await trainingService.uploadAsset(new File(['abc'], 'lesson.mp4', {type: 'video/mp4'}), p => progress.push(p));

        expect(res).toEqual({assetId: 44, status: 'READY'});
        expect(xhrLog).toEqual({
            method: 'PUT',
            url: 'https://r2.test/train/44',
            withCredentials: false,
            headers: {'Content-Type': 'video/mp4', 'If-None-Match': '*'},
        });
        expect(progress).toEqual([0.5, 1]);
        expect(fetchCalls[1]).toMatch(/\/api\/v1\/training\/admin\/assets\/44\/confirm$/);
    });

    it('uploadAsset surfaces HTTP error, network error, and pre-aborted AbortSignal without confirming', async () => {
        const fetchCalls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            fetchCalls.push(String(input));
            return json({assetId: 45, method: 'PUT', uploadUrl: 'https://r2.test/train/45', headers: {}});
        }));

        let mode: 'http403' | 'network' = 'http403';
        class FailingXHR {
            withCredentials = true;
            status = 403;
            upload = {onprogress: null};
            onload: (() => void) | null = null;
            onerror: (() => void) | null = null;
            onabort: (() => void) | null = null;
            open() {}
            setRequestHeader() {}
            send() {
                if (mode === 'http403') this.onload?.();
                else this.onerror?.();
            }
            abort() {
                this.onabort?.();
            }
        }
        vi.stubGlobal('XMLHttpRequest', FailingXHR);

        await expect(trainingService.uploadAsset(new File(['x'], 'a.pdf', {type: 'application/pdf'}))).rejects.toThrow('Kho lưu trữ chưa nhận được tệp');
        mode = 'network';
        await expect(trainingService.uploadAsset(new File(['x'], 'a.pdf', {type: 'application/pdf'}))).rejects.toThrow(/Không tải được/);

        const ac = new AbortController();
        ac.abort();
        await expect(trainingService.uploadAsset(new File(['x'], 'a.pdf', {type: 'application/pdf'}), undefined, ac.signal)).rejects.toMatchObject({name: 'AbortError'});
        expect(fetchCalls.some(u => u.includes('/confirm'))).toBe(false);
    });
});
