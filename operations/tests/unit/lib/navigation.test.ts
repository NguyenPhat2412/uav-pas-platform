import {describe, expect, it} from 'vitest';
import {activeDestination} from '@/lib/navigation';

describe('activeDestination', () => {
    const items = [
        {href: '/', label: 'Home'},
        {href: '/missions', label: 'Missions'},
        {href: '/missions/dispatch', label: 'Dispatch'},
        {href: '/maintenance', label: 'Maintenance'},
    ];

    it('picks the most specific complete URL segment and ignores trailing slashes', () => {
        expect(activeDestination(items, '/missions/dispatch/42/')?.label).toBe('Dispatch');
        expect(activeDestination(items, '/missions/42')?.label).toBe('Missions');
        expect(activeDestination(items, '/')?.label).toBe('Home');
    });

    it('does not falsely match prefix collisions like /missions-archive against /missions', () => {
        expect(activeDestination(items, '/missions-archive')).toBeUndefined();
    });

    it('falls back to matching by resource name when pathname does not match directly', () => {
        expect(activeDestination(items, '/custom/page', 'maintenance')?.label).toBe('Maintenance');
        expect(activeDestination(items, '/custom/page', 'unknown')).toBeUndefined();
    });
});
