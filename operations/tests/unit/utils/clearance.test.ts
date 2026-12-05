import {describe, expect, it} from 'vitest';
import {CLEARANCE_TONE, compassPoint} from '@/utils/clearance';

describe('utils/clearance', () => {
    it('maps compass degrees including negative and >360 wrap-around to 8-point cardinal labels', () => {
        expect(compassPoint(0)).toBe('N');
        expect(compassPoint(45)).toBe('NE');
        expect(compassPoint(90)).toBe('E');
        expect(compassPoint(180)).toBe('S');
        expect(compassPoint(270)).toBe('W');
        expect(compassPoint(359)).toBe('N');
        expect(compassPoint(-45)).toBe('NW');
        expect(compassPoint(450)).toBe('E');
    });

    it('uses non-green design-system tones for GO, CAUTION, NO_GO, and UNAVAILABLE', () => {
        expect(CLEARANCE_TONE.GO).not.toContain('green');
        expect(CLEARANCE_TONE.NO_GO).toContain('red');
        expect(CLEARANCE_TONE.CAUTION).toContain('amber');
        expect(CLEARANCE_TONE.UNAVAILABLE).toContain('slate');
    });
});
