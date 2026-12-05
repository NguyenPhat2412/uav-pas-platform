import {describe, expect, it} from 'vitest';
import {
    LEVEL_LABELS,
    TRAINING_CATEGORY_ICONS,
    adminTrainingHome,
    adminTrainingPreviewHref,
    trainingCategoryLabel,
} from '@/utils/training-meta';

describe('utils/training-meta', () => {
    it('resolves category labels across portals with fallback to raw key', () => {
        expect(trainingCategoryLabel('ADMIN', 'RBAC_SECURITY')).toBe('Bảo mật RBAC & 2FA');
        // Cross-portal fallback
        expect(trainingCategoryLabel('ADMIN', 'SITE_PREP')).toBe('Khảo sát & Chuẩn bị Bãi đáp');
        expect(trainingCategoryLabel('CUSTOMER', 'UNKNOWN_CAT')).toBe('UNKNOWN_CAT');
        expect(LEVEL_LABELS.MANDATORY.label).toBe('Trọng yếu');
        expect(TRAINING_CATEGORY_ICONS.RBAC_SECURITY).toBeTruthy();
    });

    it('builds admin training home and learner preview URLs with encoded slugs and optional lessonId', () => {
        expect(adminTrainingHome('ADMIN')).toBe('/admin/training/admin');
        expect(adminTrainingHome('OPERATIONS')).toBe('/admin/training/operations');

        expect(adminTrainingPreviewHref('uav 101', 'ADMIN')).toBe('/admin/training/learn/uav%20101?portal=ADMIN');
        expect(adminTrainingPreviewHref('uav 101', 'ADMIN', 7)).toBe(
            '/admin/training/learn/uav%20101?portal=ADMIN&lesson=7',
        );
        expect(adminTrainingPreviewHref('uav 101', 'OPERATIONS', 7, '/operations/training/')).toBe(
            '/operations/training/uav%20101?lesson=7',
        );
        expect(adminTrainingPreviewHref('uav 101', 'OPERATIONS', null, '/operations/training')).toBe(
            '/operations/training/uav%20101',
        );
    });
});
