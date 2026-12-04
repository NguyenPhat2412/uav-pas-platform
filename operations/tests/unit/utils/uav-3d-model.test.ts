import {describe, expect, it} from 'vitest';
import {buildEnterpriseUav3D, resolveAirframeClass} from '@/utils/uav-3d-model';

describe('utils/uav-3d-model', () => {
    it('classifies airframes from explicit class, model/serial keywords, and default quadcopter', () => {
        expect(resolveAirframeClass('M350', 'SN-1', 'HEXACOPTER_SAR')).toBe('HEXACOPTER_SAR');
        expect(resolveAirframeClass('Wingtra VTOL', 'SN-2')).toBe('VTOL_FIXED_WING');
        expect(resolveAirframeClass('Surveyor', 'LR-900')).toBe('VTOL_FIXED_WING');
        expect(resolveAirframeClass('Matrice 600 Pro', 'SN-3')).toBe('HEXACOPTER_SAR');
        expect(resolveAirframeClass('Rescue Drone', 'SAR-01')).toBe('HEXACOPTER_SAR');
        expect(resolveAirframeClass('DJI Matrice 350 RTK', 'UAV-01')).toBe('QUADCOPTER_RTK');
    });

    it('builds 4-rotor quadcopter, 6-rotor hexacopter, and 4-lift-rotor VTOL models with working update/wireframe/dispose', () => {
        const quad = buildEnterpriseUav3D(0xab2523, 'QUADCOPTER_RTK');
        const hexa = buildEnterpriseUav3D(0xab2523, 'HEXACOPTER_SAR');
        const vtol = buildEnterpriseUav3D(0x2563eb, 'VTOL_FIXED_WING');

        expect(quad.rotors).toHaveLength(4);
        expect(quad.rotorDiscs).toHaveLength(4);
        expect(hexa.rotors).toHaveLength(6);
        expect(hexa.rotorDiscs).toHaveLength(6);
        expect(vtol.rotors).toHaveLength(4);
        expect(vtol.rotorDiscs).toHaveLength(4);

        // Spinning advances rotor angles and reveals rotor discs; attitude tilts root
        quad.update(1.0, 0.05, true, {pitchDeg: 15, rollDeg: -10, gimbalPitchDeg: -30});
        expect(quad.rotors[0].rotation.y).toBeGreaterThan(0);
        expect(quad.rotors[1].rotation.y).toBeLessThan(0);
        expect(quad.rotorDiscs.every(d => d.visible)).toBe(true);
        expect(quad.root.rotation.x).toBeGreaterThan(0);
        expect(quad.root.rotation.z).toBeLessThan(0);

        // Stopped hides rotor discs and resets hover/gimbal yaw
        quad.update(1.0, 0.05, false);
        expect(quad.rotorDiscs.every(d => !d.visible)).toBe(true);
        expect(quad.root.position.y).toBe(0);
        expect(quad.gimbal.rotation.y).toBe(0);

        quad.setWireframe(true);
        quad.setWireframe(false);
        expect(() => {
            quad.dispose();
            hexa.dispose();
            vtol.dispose();
        }).not.toThrow();
    });
});
