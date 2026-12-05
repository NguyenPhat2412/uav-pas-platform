import {describe, expect, it} from 'vitest';
import {
    adminTrainingHome,
    adminTrainingPreviewHref,
    trainingCategoryLabel,
} from '@/utils/training-meta';

describe('utils/training-meta', () => {
    it('resolves category labels from requested portal, cross-portal fallback, or raw key', () => {
        expect(trainingCategoryLabel('OPERATIONS', 'FLIGHT_SOP')).toBe('Quy trình Bay & BVLOS');
        // Cross-portal fallback (ADMIN category requested under OPERATIONS)
        expect(trainingCategoryLabel('OPERATIONS', 'RBAC_SECURITY')).toBe('Bảo mật RBAC & 2FA');
        expect(trainingCategoryLabel('OPERATIONS', 'UNKNOWN_CATEGORY')).toBe('UNKNOWN_CATEGORY');
    });

    it('builds admin training management and preview links with URL-encoded slugs', () => {
        expect(adminTrainingHome('OPERATIONS')).toBe('/admin/training/operations');
        expect(adminTrainingHome('ADMIN')).toBe('/admin/training/admin');

        expect(adminTrainingPreviewHref('sop bay', 'OPERATIONS')).toBe(
            '/admin/training/learn/sop%20bay?portal=OPERATIONS',
        );
        expect(adminTrainingPreviewHref('sop bay', 'OPERATIONS', 42)).toBe(
            '/admin/training/learn/sop%20bay?portal=OPERATIONS&lesson=42',
        );
        expect(adminTrainingPreviewHref('sop bay', 'OPERATIONS', 42, '/operations/training/')).toBe(
            '/operations/training/sop%20bay?lesson=42',
        );
        expect(adminTrainingPreviewHref('sop bay', 'OPERATIONS', null, '/operations/training')).toBe(
            '/operations/training/sop%20bay',
        );
    });
});
