// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const h = vi.hoisted(() => ({
    throwWebgl: false,
    loops: [] as Array<(() => void) | null>,
    renderCount: 0,
    disposeCount: 0,
    reducedMotion: false,
}));

vi.mock('next/image', () => ({
    default: ({alt, src, ...rest}: { alt: string; src: string } & Record<string, unknown>) => {
        // eslint-disable-next-line @next/next/no-img-element
        return <img alt={alt} src={src} data-testid="next-image" {...(rest.className ? {className: String(rest.className)} : {})}/>;
    },
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string) => key,
    }),
}));

vi.mock('three', async importOriginal => {
    const actual = await importOriginal<typeof import('three')>();

    class MockWebGLRenderer {
        domElement: HTMLCanvasElement;
        shadowMap = {enabled: false, type: actual.PCFSoftShadowMap};
        toneMapping = actual.ACESFilmicToneMapping;
        toneMappingExposure = 1;
        outputColorSpace = actual.SRGBColorSpace;
        constructor() {
            if (h.throwWebgl) {
                throw new Error('WebGL unavailable');
            }
            this.domElement = document.createElement('canvas');
        }
        setPixelRatio() {}
        setSize() {}
        setAnimationLoop(cb: (() => void) | null) {
            h.loops.push(cb);
        }
        render() {
            h.renderCount += 1;
        }
        dispose() {
            h.disposeCount += 1;
        }
    }

    return {
        ...actual,
        WebGLRenderer: MockWebGLRenderer,
    };
});

vi.mock('three/examples/jsm/controls/OrbitControls.js', async () => {
    const THREE = await import('three');
    class MockOrbitControls {
        target = new THREE.Vector3();
        enableDamping = true;
        dampingFactor = 0.08;
        minDistance = 2;
        maxDistance = 10;
        maxPolarAngle = Math.PI;
        update = vi.fn();
        dispose = vi.fn();
    }
    return {OrbitControls: MockOrbitControls};
});

import {UavModelViewer} from '@/components/visuals/UavModelViewer';
import {mountUav3dLoader} from '@/utils/uav-3d-loader';

beforeEach(() => {
    h.throwWebgl = false;
    h.loops = [];
    h.renderCount = 0;
    h.disposeCount = 0;
    h.reducedMotion = false;

    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {configurable: true, value: 480});
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {configurable: true, value: 260});

    vi.stubGlobal(
        'ResizeObserver',
        class {
            cb: ResizeObserverCallback;
            constructor(cb: ResizeObserverCallback) {
                this.cb = cb;
            }
            observe() {
                this.cb([], this as unknown as ResizeObserver);
            }
            disconnect() {}
            unobserve() {}
        },
    );

    vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({
            matches: h.reducedMotion,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        })),
    );
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('UavModelViewer', () => {
    it('renders 3D scene, runs animation frames, switches presets, airframes, tabs, zoom, wireframe, spin, keyboard orbit, reset and expand modal', async () => {
        const {unmount} = render(
            <UavModelViewer
                serial="UAV-M350-01"
                model="Matrice 350 RTK"
                status="ACTIVE"
                altitudeM={75.4}
                speedMps={9.2}
                batteryPct={20}
                attitude={{pitchDeg: 3.5, rollDeg: -2.0, headingDeg: 145, gimbalPitchDeg: -45}}
            />,
        );

        expect(screen.getByText('UAV-M350-01')).toBeTruthy();
        expect(screen.getByText('ALT 75.4m')).toBeTruthy();
        expect(screen.getByText('SPD 9.2m/s')).toBeTruthy();
        expect(screen.getByText('BAT 20%')).toBeTruthy();

        // Run animation frames so camera lerp & UAV update converge
        const latestLoop = () => [...h.loops].reverse().find(fn => typeof fn === 'function') ?? null;
        for (let i = 0; i < 60; i++) {
            latestLoop()?.();
        }
        expect(h.renderCount).toBeGreaterThan(0);

        // Keyboard orbit (ArrowLeft, ArrowRight, ArrowUp, ArrowDown with Shift, plus ignored key)
        const stage = screen.getByRole('img', {name: /UAV-M350-01/});
        fireEvent.keyDown(stage, {key: 'ArrowLeft'});
        fireEvent.keyDown(stage, {key: 'ArrowRight', shiftKey: true});
        fireEvent.keyDown(stage, {key: 'ArrowUp'});
        fireEvent.keyDown(stage, {key: 'ArrowDown'});
        fireEvent.keyDown(stage, {key: 'Enter'});
        latestLoop()?.();

        // Toolbar toggles: spin, wireframe, zoom out, zoom in, reset
        fireEvent.click(screen.getByRole('button', {name: 'Rotor Spin'}));
        fireEvent.click(screen.getByRole('button', {name: 'Wireframe Mesh'}));
        fireEvent.click(screen.getByRole('button', {name: 'console.viewer.zoomOut'}));
        fireEvent.click(screen.getByRole('button', {name: 'console.viewer.zoomIn'}));

        // Camera presets
        fireEvent.click(screen.getByRole('button', {name: 'Top'}));
        fireEvent.click(screen.getByRole('button', {name: 'Front'}));
        fireEvent.click(screen.getByRole('button', {name: 'Side'}));
        fireEvent.click(screen.getByRole('button', {name: /3D \(3\/4\)/}));
        latestLoop()?.();

        // Airframes
        fireEvent.click(screen.getByRole('button', {name: '6-Rotor SAR'}));
        fireEvent.click(screen.getByRole('button', {name: 'VTOL Wing'}));
        fireEvent.click(screen.getByRole('button', {name: '4-Rotor GNSS'}));

        // Reset
        fireEvent.click(screen.getByRole('button', {name: 'console.viewer.reset'}));

        // 2D CAD Blueprint and 2D Sheet tabs
        fireEvent.click(screen.getByRole('button', {name: /2D CAD/}));
        expect(screen.getByAltText('2D CAD Blueprint UAV-M350-01')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: '2D Sheet'}));
        expect(screen.getByAltText('2D Turnaround UAV-M350-01')).toBeTruthy();

        // Expand dialog + close via backdrop + reopen + close via close button
        fireEvent.click(screen.getByRole('button', {name: 'console.viewer.expand'}));
        const dialog = screen.getByRole('dialog');
        expect(dialog).toBeTruthy();
        fireEvent.click(dialog);
        expect(screen.queryByRole('dialog')).toBeNull();

        fireEvent.click(screen.getByRole('button', {name: 'console.viewer.expand'}));
        fireEvent.click(screen.getByRole('button', {name: 'console.viewer.close'}));
        expect(screen.queryByRole('dialog')).toBeNull();

        unmount();
        expect(h.disposeCount).toBeGreaterThan(0);
    });

    it('falls back to isometric image when WebGLRenderer throws and supports compact mode', async () => {
        h.throwWebgl = true;
        render(<UavModelViewer compact status="IDLE" batteryPct={85}/>);
        await waitFor(() => {
            expect(screen.getByTestId('next-image')).toBeTruthy();
        });
        expect(screen.queryByRole('button', {name: 'console.viewer.expand'})).toBeNull();
    });
});

describe('mountUav3dLoader', () => {
    it('mounts 3D loader scene, animates frames, handles visibilitychange, reduced motion, and disposes cleanly', () => {
        const host = document.createElement('div');
        document.body.appendChild(host);

        const scene = mountUav3dLoader(host, 64);
        expect(scene).not.toBeNull();

        // Execute renderFrame several times
        const frameFn = h.loops.find(fn => typeof fn === 'function');
        expect(frameFn).toBeTypeOf('function');
        act(() => {
            frameFn?.();
            frameFn?.();
        });
        expect(h.renderCount).toBeGreaterThanOrEqual(2);

        // Toggle document.hidden true -> false
        Object.defineProperty(document, 'hidden', {configurable: true, value: true});
        document.dispatchEvent(new Event('visibilitychange'));
        Object.defineProperty(document, 'hidden', {configurable: true, value: false});
        document.dispatchEvent(new Event('visibilitychange'));

        scene?.dispose();
        expect(h.disposeCount).toBeGreaterThanOrEqual(1);

        // Reduced motion mode
        h.reducedMotion = true;
        const reducedScene = mountUav3dLoader(host, 48);
        const reducedFn = [...h.loops].reverse().find(fn => typeof fn === 'function');
        reducedFn?.();
        reducedScene?.dispose();

        // WebGL failure returns null
        h.throwWebgl = true;
        expect(mountUav3dLoader(host, 48)).toBeNull();

        host.remove();
    });
});
