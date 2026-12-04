// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from 'vitest';
import {FRAMES_PER_VIDEO, MAX_ATTACHMENTS, imageAttachment, videoAttachments} from '@/utils/attachments';

function mockCanvas() {
    const drawImage = vi.fn();
    const fillRect = vi.fn();
    const ctx = {fillStyle: '', fillRect, drawImage};
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
        if (tag === 'canvas') {
            return {
                width: 0,
                height: 0,
                getContext: () => ctx,
                toDataURL: () => 'data:image/jpeg;base64,QUJD',
            } as unknown as HTMLCanvasElement;
        }
        return origCreate(tag);
    }) as typeof document.createElement);
    return {drawImage, fillRect};
}

describe('utils/attachments', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('imageAttachment scales down large images, draws onto white canvas, strips base64 prefix, and closes bitmap', async () => {
        expect(MAX_ATTACHMENTS).toBe(8);
        expect(FRAMES_PER_VIDEO).toBe(4);
        const {fillRect, drawImage} = mockCanvas();
        const close = vi.fn();
        vi.stubGlobal(
            'createImageBitmap',
            vi.fn(async () => ({width: 2560, height: 1280, close})),
        );

        const file = new File(['img'], 'aerial.png', {type: 'image/png'});
        const result = await imageAttachment(file);

        expect(result).toMatchObject({
            kind: 'IMAGE',
            name: 'aerial.png',
            src: 'data:image/jpeg;base64,QUJD',
            thumb: 'data:image/jpeg;base64,QUJD',
            data: 'QUJD',
        });
        expect(fillRect).toHaveBeenCalledTimes(2); // full + thumb
        expect(drawImage).toHaveBeenCalledTimes(2);
        expect(close).toHaveBeenCalledTimes(1);
    });

    it('videoAttachments extracts evenly spaced timestamped frames and revokes object URL on cleanup', async () => {
        const fakeCtx = {fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn()};
        const videoEl = new EventTarget() as unknown as HTMLVideoElement & {
            _currentTime: number;
            _src: string;
        };
        Object.defineProperties(videoEl, {
            duration: {value: 100, configurable: true},
            videoWidth: {value: 1920, configurable: true},
            videoHeight: {value: 1080, configurable: true},
            muted: {value: false, writable: true},
            playsInline: {value: false, writable: true},
            preload: {value: '', writable: true},
            src: {
                get() {
                    return this._src ?? '';
                },
                set(v: string) {
                    this._src = v;
                    queueMicrotask(() => videoEl.dispatchEvent(new Event('loadeddata')));
                },
            },
            currentTime: {
                get() {
                    return this._currentTime ?? 0;
                },
                set(t: number) {
                    this._currentTime = t;
                    queueMicrotask(() => videoEl.dispatchEvent(new Event('seeked')));
                },
            },
        });
        videoEl.removeAttribute = vi.fn();
        videoEl.load = vi.fn();

        vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
            if (tag === 'canvas') {
                return {
                    width: 0,
                    height: 0,
                    getContext: () => fakeCtx,
                    toDataURL: () => 'data:image/jpeg;base64,Rk1F',
                } as unknown as HTMLCanvasElement;
            }
            if (tag === 'video') return videoEl;
            throw new Error(`unexpected tag ${tag}`);
        }) as typeof document.createElement);

        const revokeSpy = vi.fn();
        vi.stubGlobal('URL', {
            createObjectURL: vi.fn(() => 'blob:mock-video'),
            revokeObjectURL: revokeSpy,
        });

        const file = new File(['vid'], 'flight.mp4', {type: 'video/mp4'});
        const frames = await videoAttachments(file, 3);

        expect(frames).toHaveLength(3);
        expect(frames.map(f => f.name)).toEqual([
            'flight.mp4 · 00:08',
            'flight.mp4 · 00:50',
            'flight.mp4 · 01:32',
        ]);
        expect(frames.every(f => f.kind === 'VIDEO_FRAME' && f.data === 'Rk1F')).toBe(true);
        expect(revokeSpy).toHaveBeenCalledWith('blob:mock-video');
        expect(videoEl.removeAttribute).toHaveBeenCalledWith('src');
    });
});
