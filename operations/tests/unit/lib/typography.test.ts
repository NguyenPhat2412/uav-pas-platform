import {describe, expect, it} from 'vitest';
import {keepVietnamesePhrases} from '@/lib/typography';

describe('keepVietnamesePhrases', () => {
    it('joins recognized Vietnamese two-word phrases with non-breaking spaces case-insensitively', () => {
        expect(keepVietnamesePhrases('Bắt đầu nhiệm vụ bảo trì thiết bị')).toBe(
            'Bắt\u00a0đầu nhiệm\u00a0vụ bảo\u00a0trì thiết\u00a0bị',
        );
    });

    it('does not replace partial word matches and leaves unrelated text intact', () => {
        expect(keepVietnamesePhrases('UAV patrol flight 101')).toBe('UAV patrol flight 101');
        expect(keepVietnamesePhrases('')).toBe('');
    });
});
