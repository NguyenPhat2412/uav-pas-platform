import {describe, expect, it} from 'vitest';
import {cn} from '@/lib/utils';

describe('lib/utils', () => {
    it('merges conditional class names and resolves conflicting Tailwind utility classes', () => {
        expect(cn('px-2 py-1', false && 'hidden', 'px-4', undefined, ['text-sm', 'font-medium'])).toBe(
            'py-1 px-4 text-sm font-medium',
        );
    });
});
