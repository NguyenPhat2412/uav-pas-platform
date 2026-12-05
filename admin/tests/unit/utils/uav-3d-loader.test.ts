// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from 'vitest';

const rendererState = vi.hoisted(() => ({
    shouldThrow: false,
    loopCb: null as (() => void) | null,
    setAnimationLoop: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
}));

vi.mock('three', async () => {
    const actual = await vi.importActual<typeof import('three')>('three');
    class MockWebGLRenderer {
        domElement = document.createElement('canvas');
        outputColorSpace = '';
        toneMapping = 0;
        toneMappingExposure = 1;
        constructor() {
            if (rendererState.shouldThrow) throw new Error('WebGL unavailable');
        }
        setPixelRatio = rendererState.setPixelRatio;
        setSize = rendererState.setSize;
        render = rendererState.render;
        dispose = rendererState.dispose;
        setAnimationLoop = (cb: (() => void) | null) => {
            rendererState.loopCb = cb;
            rendererState.setAnimationLoop(cb);
        };
    }
    return {
        ...actual,
        WebGLRenderer: MockWebGLRenderer,
    };
});

import {mountUav3dLoader} from '@/utils/uav-3d-loader';

describe('utils/uav-3d-loader', () => {
    afterEach(() => {
        rendererState.shouldThrow = false;
        rendererState.loopCb = null;
        rendererState.setAnimationLoop.mockClear();
        rendererState.render.mockClear();
        rendererState.dispose.mockClear();
        rendererState.setPixelRatio.mockClear();
        rendererState.setSize.mockClear();
        Object.defineProperty(document, 'hidden', {value: false, configurable: true});
    });

    it('returns null gracefully when WebGLRenderer initialization fails', () => {
        rendererState.shouldThrow = true;
        const host = document.createElement('div');
        expect(mountUav3dLoader(host, 120)).toBeNull();
        expect(host.children).toHaveLength(0);
    });

    it('mounts canvas, renders animation frames, pauses on hidden tab, and disposes cleanly', () => {
        const host = document.createElement('div');
        const scene = mountUav3dLoader(host, 160);
        expect(scene).not.toBeNull();
        expect(host.children).toHaveLength(1);
        expect(rendererState.setSize).toHaveBeenCalledWith(160, 160, false);
        expect(rendererState.loopCb).toBeTypeOf('function');

        // Run a frame
        rendererState.loopCb?.();
        expect(rendererState.render).toHaveBeenCalledTimes(1);

        // Hide document -> pauses animation loop
        Object.defineProperty(document, 'hidden', {value: true, configurable: true});
        document.dispatchEvent(new Event('visibilitychange'));
        expect(rendererState.loopCb).toBeNull();

        // Show document -> resumes animation loop
        Object.defineProperty(document, 'hidden', {value: false, configurable: true});
        document.dispatchEvent(new Event('visibilitychange'));
        expect(rendererState.loopCb).toBeTypeOf('function');

        // Dispose stops loop, disposes renderer, and removes DOM element
        scene!.dispose();
        expect(rendererState.loopCb).toBeNull();
        expect(rendererState.dispose).toHaveBeenCalledTimes(1);
        expect(host.children).toHaveLength(0);
    });
});
