// @vitest-environment jsdom
import {describe, expect, it} from 'vitest';
import {mountUav3dLoader} from '@/utils/uav-3d-loader';
import {buildEnterpriseUav3D, resolveAirframeClass} from '@/utils/uav-3d-model';

describe('uav-3d-model and uav-3d-loader', () => {
    it('classifies airframes from explicit class, model, or serial keywords', () => {
        expect(resolveAirframeClass('M350', 'SN-1', 'VTOL_FIXED_WING')).toBe('VTOL_FIXED_WING');
        expect(resolveAirframeClass('Wingtra VTOL', 'SN-2')).toBe('VTOL_FIXED_WING');
        expect(resolveAirframeClass('M600 Heavy Rescue', 'SN-3')).toBe('HEXACOPTER_SAR');
        expect(resolveAirframeClass('DJI Matrice 30T', 'SN-4')).toBe('QUADCOPTER_RTK');
    });

    it('builds 4-rotor, 6-rotor, and VTOL airframes with working update, wireframe toggle, and dispose', () => {
        const quad = buildEnterpriseUav3D(0xab2523, 'QUADCOPTER_RTK');
        expect(quad.rotors).toHaveLength(4);
        quad.update(1.5, 0.1, true, {pitchDeg: 10, rollDeg: -5, gimbalPitchDeg: -30});
        expect(quad.rotorDiscs.every(d => d.visible)).toBe(true);
        expect(quad.root.rotation.x).not.toBe(0);
        quad.update(2.0, 0.1, false);
        expect(quad.rotorDiscs.every(d => !d.visible)).toBe(true);
        expect(quad.root.position.y).toBe(0);
        quad.setWireframe(true);
        quad.setWireframe(false);
        quad.dispose();

        const hexa = buildEnterpriseUav3D(0x2563eb, 'HEXACOPTER_SAR');
        expect(hexa.rotors).toHaveLength(6);
        hexa.dispose();

        const vtol = buildEnterpriseUav3D(0x0f172a, 'VTOL_FIXED_WING');
        expect(vtol.rotors).toHaveLength(4);
        vtol.dispose();
    });

    it('mountUav3dLoader degrades cleanly to null when WebGL is unavailable in headless environments', () => {
        const host = document.createElement('div');
        expect(mountUav3dLoader(host, 64)).toBeNull();
    });
});
