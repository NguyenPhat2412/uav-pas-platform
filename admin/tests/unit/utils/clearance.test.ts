import {describe, expect, it} from 'vitest';
import {CLEARANCE_TONE, compassPoint} from '@/utils/clearance';

describe('utils/clearance', () => {
    it('maps compass degrees including negative angles and 360 wrap-around to 8-point rose', () => {
        expect(compassPoint(0)).toBe('N');
        expect(compassPoint(45)).toBe('NE');
        expect(compassPoint(90)).toBe('E');
        expect(compassPoint(180)).toBe('S');
        expect(compassPoint(270)).toBe('W');
        expect(compassPoint(359)).toBe('N');
        expect(compassPoint(-45)).toBe('NW');
        expect(compassPoint(405)).toBe('NE');
        expect(CLEARANCE_TONE.NO_GO).toContain('text-danger');
    });
});
