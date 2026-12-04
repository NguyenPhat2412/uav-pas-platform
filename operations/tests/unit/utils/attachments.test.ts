// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    FRAMES_PER_VIDEO,
    MAX_ATTACHMENTS,
    imageAttachment,
    videoAttachments,
} from '@/utils/attachments';

describe('utils/attachments', () => {
    const fillRect = vi.fn();
    const drawImage = vi.fn();
    const toDataURL = vi.fn((type?: string, quality?: number) => `data:${type};base64,ENC_${quality}`);

    beforeEach(() => {
        fillRect.mockReset();
        drawImage.mockReset();
        toDataURL.mockClear();

        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            fillStyle: '',
            fillRect,
            drawImage,
        } as unknown as CanvasRenderingContext2D);
        vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(toDataURL);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('encodes images onto a white canvas scaled down to 1280px/320px and closes ImageBitmap', async () => {
        expect(MAX_ATTACHMENTS).toBe(8);
        expect(FRAMES_PER_VIDEO).toBe(4);

        const close = vi.fn();
        vi.stubGlobal('createImageBitmap', vi.fn(async () => ({
            width: 2560,
            height: 1280,
            close,
        })));

        const file = new File([new Uint8Array(10)], 'site.png', {type: 'image/png'});
        const result = await imageAttachment(file);

        expect(result.kind).toBe('IMAGE');
        expect(result.name).toBe('site.png');
        expect(result.src).toBe('data:image/jpeg;base64,ENC_0.82');
        expect(result.thumb).toBe('data:image/jpeg;base64,ENC_0.7');
        expect(result.data).toBe('ENC_0.82');
        expect(close).toHaveBeenCalledTimes(1);
        // Full edge 1280 -> 1280x640, thumb edge 320 -> 320x160
        expect(drawImage).toHaveBeenNthCalledWith(1, expect.anything(), 0, 0, 1280, 640);
        expect(drawImage).toHaveBeenNthCalledWith(2, expect.anything(), 0, 0, 320, 160);
    });

    it('extracts evenly spaced video frames with mm:ss timestamps and revokes object URL', async () => {
        const revokeObjectURL = vi.fn();
        vi.stubGlobal('URL', Object.assign(URL, {
            createObjectURL: vi.fn(() => 'blob:fake-video'),
            revokeObjectURL,
        }));

        const origCreate = document.createElement.bind(document);
        vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
            const el = origCreate(tag);
            if (tag === 'video') {
                const video = el as HTMLVideoElement;
                Object.defineProperty(video, 'duration', {value: 100, configurable: true});
                Object.defineProperty(video, 'videoWidth', {value: 1920, configurable: true});
                Object.defineProperty(video, 'videoHeight', {value: 1080, configurable: true});
                video.load = vi.fn();
                Object.defineProperty(video, 'currentTime', {
                    set() {
                        queueMicrotask(() => video.dispatchEvent(new Event('seeked')));
                    },
                    get() {
                        return 0;
                    },
                    configurable: true,
                });
                queueMicrotask(() => video.dispatchEvent(new Event('loadeddata')));
            }
            return el;
        }) as typeof document.createElement);

        const file = new File([new Uint8Array(10)], 'flight.mp4', {type: 'video/mp4'});
        const frames = await videoAttachments(file, 3);

        expect(frames).toHaveLength(3);
        expect(frames.map(f => f.kind)).toEqual(['VIDEO_FRAME', 'VIDEO_FRAME', 'VIDEO_FRAME']);
        // duration=100, times: 8s (00:08), 50s (00:50), 92s (01:32)
        expect(frames.map(f => f.name)).toEqual([
            'flight.mp4 · 00:08',
            'flight.mp4 · 00:50',
            'flight.mp4 · 01:32',
        ]);
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:fake-video');
    });

    it('rejects and still revokes object URL when video emits an error event', async () => {
        const revokeObjectURL = vi.fn();
        vi.stubGlobal('URL', Object.assign(URL, {
            createObjectURL: vi.fn(() => 'blob:bad-video'),
            revokeObjectURL,
        }));

        const origCreate = document.createElement.bind(document);
        vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
            const el = origCreate(tag);
            if (tag === 'video') {
                const video = el as HTMLVideoElement;
                video.load = vi.fn();
                queueMicrotask(() => video.dispatchEvent(new Event('error')));
            }
            return el;
        }) as typeof document.createElement);

        const file = new File([new Uint8Array(10)], 'broken.mp4', {type: 'video/mp4'});
        await expect(videoAttachments(file, 2)).rejects.toThrow('video');
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:bad-video');
    });
});
