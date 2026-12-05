// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from 'vitest';
import {imageAttachment, videoAttachments} from '@/utils/attachments';

describe('attachments', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('encodes an image onto a white canvas with full and thumb sizes and closes the bitmap', async () => {
        const close = vi.fn();
        vi.stubGlobal('createImageBitmap', vi.fn(async () => ({width: 2560, height: 1280, close})));
        const drawImage = vi.fn();
        const fillRect = vi.fn();
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            fillStyle: '',
            fillRect,
            drawImage,
        } as unknown as CanvasRenderingContext2D);
        vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (this: HTMLCanvasElement) {
            return `data:image/jpeg;base64,${this.width}x${this.height}`;
        });

        const att = await imageAttachment(new File(['img'], 'photo.png', {type: 'image/png'}));
        expect(att.kind).toBe('IMAGE');
        expect(att.name).toBe('photo.png');
        expect(att.src).toBe('data:image/jpeg;base64,1280x640');
        expect(att.thumb).toBe('data:image/jpeg;base64,320x160');
        expect(att.data).toBe('1280x640');
        expect(close).toHaveBeenCalledTimes(1);
    });

    it('extracts evenly spaced video frames and revokes the object URL in finally', async () => {
        vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:vid-1');
        const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            fillStyle: '',
            fillRect: vi.fn(),
            drawImage: vi.fn(),
        } as unknown as CanvasRenderingContext2D);
        vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,FRAME');

        const origCreate = document.createElement.bind(document);
        vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
            const el = origCreate(tag);
            if (tag === 'video') {
                Object.defineProperty(el, 'duration', {value: 100, configurable: true});
                Object.defineProperty(el, 'videoWidth', {value: 640, configurable: true});
                Object.defineProperty(el, 'videoHeight', {value: 360, configurable: true});
                Object.defineProperty(el, 'load', {value: vi.fn(), configurable: true});
                let currentTime = 0;
                Object.defineProperty(el, 'currentTime', {
                    get: () => currentTime,
                    set: (v: number) => {
                        currentTime = v;
                        queueMicrotask(() => el.dispatchEvent(new Event('seeked')));
                    },
                    configurable: true,
                });
                queueMicrotask(() => el.dispatchEvent(new Event('loadeddata')));
            }
            return el;
        });

        const frames = await videoAttachments(new File(['v'], 'flight.mp4', {type: 'video/mp4'}), 2);
        expect(frames).toHaveLength(2);
        expect(frames[0].kind).toBe('VIDEO_FRAME');
        expect(frames[0].name).toBe('flight.mp4 · 00:08');
        expect(frames[1].name).toBe('flight.mp4 · 01:32');
        expect(revoke).toHaveBeenCalledWith('blob:vid-1');
    });
});
