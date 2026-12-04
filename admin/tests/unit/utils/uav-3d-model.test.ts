import {describe, expect, it} from 'vitest';
import {buildEnterpriseUav3D, resolveAirframeClass} from '@/utils/uav-3d-model';

describe('utils/uav-3d-model', () => {
    it('resolves airframe class from explicit override, model/serial keywords, and default quadcopter', () => {
        expect(resolveAirframeClass('M350', 'SN1', 'HEXACOPTER_SAR')).toBe('HEXACOPTER_SAR');
        expect(resolveAirframeClass('Wingtra VTOL', 'SN2')).toBe('VTOL_FIXED_WING');
        expect(resolveAirframeClass('Survey', 'LR-01')).toBe('VTOL_FIXED_WING');
        expect(resolveAirframeClass('Matrice 600 SAR', 'SN3')).toBe('HEXACOPTER_SAR');
        expect(resolveAirframeClass('Heavy Cargo', 'SN4')).toBe('HEXACOPTER_SAR');
        expect(resolveAirframeClass('M350 RTK', 'SN5')).toBe('QUADCOPTER_RTK');
        expect(resolveAirframeClass()).toBe('QUADCOPTER_RTK');
    });

    it('builds 4-rotor quadcopter, 6-rotor SAR hexacopter, and 4-rotor VTOL fixed-wing models with update/wireframe/dispose', () => {
        const quad = buildEnterpriseUav3D(0xab2523, 'QUADCOPTER_RTK');
        expect(quad.rotors).toHaveLength(4);
        expect(quad.rotorDiscs).toHaveLength(4);

        const initialRotor0 = quad.rotors[0].rotation.y;
        const initialRotor1 = quad.rotors[1].rotation.y;
        quad.update(1.0, 0.05, true, {pitchDeg: 10, rollDeg: -5, gimbalPitchDeg: -30});
        // Counter-rotating rotors spin in opposite directions
        expect(quad.rotors[0].rotation.y).toBeGreaterThan(initialRotor0);
        expect(quad.rotors[1].rotation.y).toBeLessThan(initialRotor1);
        expect(quad.rotorDiscs.every(d => d.visible)).toBe(true);
        expect(quad.root.rotation.x).not.toBe(0);

        // Idle state hides rotor discs and resets hover/gimbal yaw
        quad.update(2.0, 0.05, false);
        expect(quad.rotorDiscs.every(d => !d.visible)).toBe(true);
        expect(quad.root.position.y).toBe(0);
        expect(quad.gimbal.rotation.y).toBe(0);

        quad.setWireframe(true);
        quad.setWireframe(false);
        expect(() => quad.dispose()).not.toThrow();

        const hexa = buildEnterpriseUav3D(0xf97316, 'HEXACOPTER_SAR');
        expect(hexa.rotors).toHaveLength(6);
        hexa.dispose();

        const vtol = buildEnterpriseUav3D(0x0ea5e9, 'VTOL_FIXED_WING');
        expect(vtol.rotors).toHaveLength(4);
        vtol.dispose();
    });
});
