import {afterEach, describe, expect, it, vi} from 'vitest';
import {trainingService} from '@/api/training.api';

class FakeXMLHttpRequest {
    static mode: 'success' | 'http-error' | 'network-error' | 'abort-on-send' = 'success';
    static lastInstance: FakeXMLHttpRequest | null = null;

    method = '';
    url = '';
    withCredentials = true;
    status = 200;
    headers: Record<string, string> = {};
    upload: {onprogress: ((e: {lengthComputable: boolean; loaded: number; total: number}) => void) | null} = {
        onprogress: null,
    };
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    onabort: (() => void) | null = null;
    aborted = false;

    constructor() {
        FakeXMLHttpRequest.lastInstance = this;
    }

    open(method: string, url: string) {
        this.method = method;
        this.url = url;
    }

    setRequestHeader(name: string, value: string) {
        this.headers[name] = value;
    }

    abort() {
        this.aborted = true;
        this.onabort?.();
    }

    send() {
        if (FakeXMLHttpRequest.mode === 'success') {
            this.upload.onprogress?.({lengthComputable: true, loaded: 50, total: 100});
            this.status = 200;
            this.onload?.();
        } else if (FakeXMLHttpRequest.mode === 'http-error') {
            this.status = 403;
            this.onload?.();
        } else if (FakeXMLHttpRequest.mode === 'network-error') {
            this.onerror?.();
        } else if (FakeXMLHttpRequest.mode === 'abort-on-send') {
            // Leave pending until AbortController cancels it
        }
    }
}

describe('api/training.api', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        FakeXMLHttpRequest.mode = 'success';
        FakeXMLHttpRequest.lastInstance = null;
    });

    it('routes training documents, courses, lessons, admin CRUD, and overview query filters', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                return Response.json({id: 1});
            }),
        );

        await trainingService.getOverview({portal: 'ADMIN', category: 'ALL', search: '  '});
        await trainingService.getOverview({portal: 'OPERATIONS', category: 'SAFETY', search: '  preflight '});
        await trainingService.getByCode('sop 01');
        await trainingService.updateProgress(5, {completed: true} as never);
        await trainingService.createDocument({title: 'SOP'} as never);
        await trainingService.updateDocument(5, {title: 'SOP v2'} as never);
        await trainingService.listCourses('ADMIN');
        await trainingService.getCourse('flight 101');
        await trainingService.getLesson(8);
        await trainingService.updateLessonProgress(8, {progressPercent: 100} as never);
        await trainingService.adminListLessons(2);
        await trainingService.adminCreateLesson({courseId: 2, title: 'L1'} as never);
        await trainingService.adminUpdateLesson(8, {title: 'L1b'} as never);
        await trainingService.adminDeleteLesson(8);
        await trainingService.adminSetCover(2, 99);

        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}${new URL(c.url).search}`)).toEqual([
            'GET /api/v1/training?portal=ADMIN',
            'GET /api/v1/training?portal=OPERATIONS&category=SAFETY&search=preflight',
            'GET /api/v1/training/sop%2001',
            'PUT /api/v1/training/5/progress',
            'POST /api/v1/training',
            'PUT /api/v1/training/5',
            'GET /api/v1/training/courses?portal=ADMIN',
            'GET /api/v1/training/courses/flight%20101',
            'GET /api/v1/training/lessons/8',
            'PUT /api/v1/training/lessons/8/progress',
            'GET /api/v1/training/admin/courses/2/lessons',
            'POST /api/v1/training/admin/lessons',
            'PUT /api/v1/training/admin/lessons/8',
            'DELETE /api/v1/training/admin/lessons/8',
            'PUT /api/v1/training/admin/courses/2/cover',
        ]);
        expect(JSON.parse(calls[14].body!)).toEqual({assetId: 99});
    });

    it('uploadAsset registers ticket, PUTs via XHR with signed headers & progress without credentials, and confirms asset', async () => {
        const calls: Array<{url: string; method: string; body?: string}> = [];
        vi.stubGlobal('XMLHttpRequest', FakeXMLHttpRequest);
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit = {}) => {
                calls.push({
                    url,
                    method: init.method ?? 'GET',
                    body: typeof init.body === 'string' ? init.body : undefined,
                });
                if (url.endsWith('/admin/assets')) {
                    return Response.json({
                        assetId: 42,
                        method: 'PUT',
                        uploadUrl: 'https://r2.example.com/training/42?sig=1',
                        headers: {'Content-Type': 'application/pdf', 'If-None-Match': '*'},
                    });
                }
                return Response.json({assetId: 42, status: 'READY'});
            }),
        );

        const progress: number[] = [];
        const file = new File(['pdf'], 'guide.pdf', {type: 'application/pdf'});
        const confirmed = await trainingService.uploadAsset(file, p => progress.push(p));

        expect(confirmed).toEqual({assetId: 42, status: 'READY'});
        expect(progress).toEqual([0.5, 1]);
        expect(FakeXMLHttpRequest.lastInstance?.withCredentials).toBe(false);
        expect(FakeXMLHttpRequest.lastInstance?.headers).toEqual({
            'Content-Type': 'application/pdf',
            'If-None-Match': '*',
        });
        expect(calls.map(c => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
            'POST /api/v1/training/admin/assets',
            'POST /api/v1/training/admin/assets/42/confirm',
        ]);
    });

    it('uploadAsset surfaces storage HTTP 403, network errors, and AbortSignal cancellation', async () => {
        vi.stubGlobal('XMLHttpRequest', FakeXMLHttpRequest);
        vi.stubGlobal(
            'fetch',
            vi.fn(async () =>
                Response.json({
                    assetId: 43,
                    method: 'PUT',
                    uploadUrl: 'https://r2.example.com/training/43',
                    headers: {},
                }),
            ),
        );
        const file = new File(['x'], 'doc.pdf', {type: 'application/pdf'});

        FakeXMLHttpRequest.mode = 'http-error';
        await expect(trainingService.uploadAsset(file)).rejects.toThrow('Kho lưu trữ chưa nhận được tệp');

        FakeXMLHttpRequest.mode = 'network-error';
        await expect(trainingService.uploadAsset(file)).rejects.toThrow('Không tải được tệp');

        FakeXMLHttpRequest.mode = 'abort-on-send';
        const controller = new AbortController();
        const promise = trainingService.uploadAsset(file, undefined, controller.signal);
        await Promise.resolve();
        await Promise.resolve();
        controller.abort();
        await expect(promise).rejects.toMatchObject({name: 'AbortError'});
    });
});
