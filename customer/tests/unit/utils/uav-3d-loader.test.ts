// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from 'vitest';
import {mountUav3dLoader} from '@/utils/uav-3d-loader';

let capturedLoop: ((time: number) => void) | null = null;
let shouldThrowWebGL = false;

vi.mock('three', async () => {
    const actual = await vi.importActual<typeof import('three')>('three');
    class MockWebGLRenderer {
        domElement: HTMLCanvasElement;
        outputColorSpace = '';
        toneMapping = 0;
        toneMappingExposure = 1;
        setPixelRatio = vi.fn();
        setSize = vi.fn();
        render = vi.fn();
        dispose = vi.fn();
        setAnimationLoop = vi.fn((cb: ((time: number) => void) | null) => {
            capturedLoop = cb;
        });
        constructor() {
            if (shouldThrowWebGL) throw new Error('WebGL unavailable');
            this.domElement = document.createElement('canvas');
        }
    }
    return {
        ...actual,
        WebGLRenderer: MockWebGLRenderer,
    };
});

describe('uav-3d-loader', () => {
    afterEach(() => {
        shouldThrowWebGL = false;
        capturedLoop = null;
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('mounts 3D UAV loader, runs animation frames, handles visibilitychange, and disposes cleanly', () => {
        const host = document.createElement('div');
        document.body.appendChild(host);

        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            value: vi.fn().mockReturnValue({matches: false}),
        });

        const handle = mountUav3dLoader(host, 96);
        expect(handle).not.toBeNull();
        expect(host.querySelector('canvas')).toBeTruthy();
        expect(capturedLoop).toBeTypeOf('function');

        // Run a couple animation frames
        capturedLoop?.(16);
        capturedLoop?.(32);

        // Visibility hidden -> pauses, visible -> resumes
        Object.defineProperty(document, 'hidden', {configurable: true, value: true});
        document.dispatchEvent(new Event('visibilitychange'));
        expect(capturedLoop).toBeNull();

        Object.defineProperty(document, 'hidden', {configurable: true, value: false});
        document.dispatchEvent(new Event('visibilitychange'));
        expect(capturedLoop).toBeTypeOf('function');

        handle!.dispose();
        expect(host.querySelector('canvas')).toBeNull();
        host.remove();
    });

    it('supports reduced motion and returns null when WebGL throws', () => {
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            value: vi.fn().mockReturnValue({matches: true}),
        });
        const host = document.createElement('div');
        const h1 = mountUav3dLoader(host, 64);
        expect(h1).not.toBeNull();
        capturedLoop?.(16);
        h1!.dispose();

        shouldThrowWebGL = true;
        expect(mountUav3dLoader(host, 64)).toBeNull();
    });
});
