import {describe, expect, it, vi} from 'vitest';
import {trainingService} from '@/api/training.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

class FakeXHR {
    static nextBehavior: 'ok' | 'http403' | 'error' | 'abort' = 'ok';
    static lastInstance: FakeXHR | null = null;

    method = '';
    url = '';
    withCredentials = true;
    headers: Record<string, string> = {};
    status = 200;
    upload: {onprogress: ((e: {lengthComputable: boolean; loaded: number; total: number}) => void) | null} = {onprogress: null};
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    onabort: (() => void) | null = null;

    constructor() {
        FakeXHR.lastInstance = this;
    }

    open(method: string, url: string) {
        this.method = method;
        this.url = url;
    }

    setRequestHeader(name: string, value: string) {
        this.headers[name] = value;
    }

    abort() {
        this.onabort?.();
    }

    send() {
        queueMicrotask(() => {
            if (FakeXHR.nextBehavior === 'ok') {
                this.upload.onprogress?.({lengthComputable: true, loaded: 50, total: 100});
                this.status = 200;
                this.onload?.();
            } else if (FakeXHR.nextBehavior === 'http403') {
                this.status = 403;
                this.onload?.();
            } else if (FakeXHR.nextBehavior === 'error') {
                this.onerror?.();
            } else if (FakeXHR.nextBehavior === 'abort') {
                this.onabort?.();
            }
        });
    }
}

describe('api/training.api', () => {
    it('routes overview (omitting ALL category), documents, courses, lessons, and admin lesson endpoints', async () => {
        const calls: Array<{url: string; method: string; body?: unknown}> = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
            calls.push({
                url: String(input),
                method: init.method ?? 'GET',
                body: init.body ? JSON.parse(String(init.body)) : undefined,
            });
            return init.method === 'DELETE' ? new Response(null, {status: 204}) : json({ok: true});
        }));

        await trainingService.getOverview({portal: 'OPERATIONS', category: 'ALL', search: '  pin  '});
        await trainingService.getOverview({portal: 'OPERATIONS', category: 'FLIGHT_SOP'});
        await trainingService.getByCode('TRN-OPS/01');
        await trainingService.updateProgress(5, {completed: true} as never);
        await trainingService.createDocument({code: 'TRN-1'} as never);
        await trainingService.updateDocument(5, {code: 'TRN-1'} as never);
        await trainingService.listCourses('OPERATIONS');
        await trainingService.getCourse('sop bay');
        await trainingService.getLesson(9);
        await trainingService.updateLessonProgress(9, {completed: true} as never);
        await trainingService.adminListLessons(3);
        await trainingService.adminCreateLesson({title: 'L1'} as never);
        await trainingService.adminUpdateLesson(9, {title: 'L1b'} as never);
        await trainingService.adminDeleteLesson(9);
        await trainingService.adminSetCover(3, 77);

        expect(calls[0].url).toBe('http://localhost:8080/api/v1/training?portal=OPERATIONS&search=pin');
        expect(calls[1].url).toBe('http://localhost:8080/api/v1/training?portal=OPERATIONS&category=FLIGHT_SOP');
        expect(calls[2].url).toBe('http://localhost:8080/api/v1/training/TRN-OPS%2F01');
        expect(calls[6].url).toBe('http://localhost:8080/api/v1/training/courses?portal=OPERATIONS');
        expect(calls[7].url).toBe('http://localhost:8080/api/v1/training/courses/sop%20bay');
        expect(calls[13]).toEqual({url: 'http://localhost:8080/api/v1/training/admin/lessons/9', method: 'DELETE', body: undefined});
        expect(calls[14]).toEqual({url: 'http://localhost:8080/api/v1/training/admin/courses/3/cover', method: 'PUT', body: {assetId: 77}});
    });

    it('uploads training asset via XHR with withCredentials=false, signed headers, progress reporting, and confirm', async () => {
        vi.stubGlobal('XMLHttpRequest', FakeXHR);
        FakeXHR.nextBehavior = 'ok';

        const fetchCalls: string[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            fetchCalls.push(url);
            if (url.endsWith('/admin/assets')) {
                return json({
                    assetId: 88,
                    method: 'PUT',
                    uploadUrl: 'https://r2.test/training/88?sig=1',
                    headers: {'Content-Type': 'application/pdf', 'If-None-Match': '*'},
                });
            }
            return json({assetId: 88, status: 'READY'});
        }));

        const progress: number[] = [];
        const file = new File([new Uint8Array(100)], 'guide.pdf', {type: 'application/pdf'});
        const confirmed = await trainingService.uploadAsset(file, f => progress.push(f));

        expect(confirmed).toEqual({assetId: 88, status: 'READY'});
        expect(progress).toEqual([0.5, 1]);
        expect(FakeXHR.lastInstance?.withCredentials).toBe(false);
        expect(FakeXHR.lastInstance?.headers).toEqual({'Content-Type': 'application/pdf', 'If-None-Match': '*'});
        expect(fetchCalls).toEqual([
            'http://localhost:8080/api/v1/training/admin/assets',
            'http://localhost:8080/api/v1/training/admin/assets/88/confirm',
        ]);
    });

    it('does not confirm when XHR storage upload fails (HTTP 403, network error, or pre-aborted signal)', async () => {
        vi.stubGlobal('XMLHttpRequest', FakeXHR);
        const fetchMock = vi.fn(async () => json({assetId: 90, method: 'PUT', uploadUrl: 'https://r2.test/90', headers: {}}));
        vi.stubGlobal('fetch', fetchMock);

        const file = new File(['x'], 'a.pdf', {type: 'application/pdf'});

        FakeXHR.nextBehavior = 'http403';
        await expect(trainingService.uploadAsset(file)).rejects.toThrow('Kho lưu trữ chưa nhận được tệp');

        FakeXHR.nextBehavior = 'error';
        await expect(trainingService.uploadAsset(file)).rejects.toThrow('kho lưu trữ');

        FakeXHR.nextBehavior = 'abort';
        await expect(trainingService.uploadAsset(file)).rejects.toMatchObject({name: 'AbortError'});

        // None of the failed uploads should have called confirm
        expect(fetchMock.mock.calls.some(c => String(c[0]).includes('/confirm'))).toBe(false);
    });
});
