import {describe, expect, test} from 'vitest';
import {trainingKeys} from '@/shared/hooks/training-query-keys';

describe('shared/hooks/training-query-keys', () => {
    test('builds prefix and portal/slug-specific training cache keys', () => {
        expect(trainingKeys.overview(6)).toEqual(['session', 6, 'training', 'overview']);
        expect(trainingKeys.overview(6, 'CUSTOMER')).toEqual(['session', 6, 'training', 'overview', 'CUSTOMER']);
        expect(trainingKeys.courses(6)).toEqual(['session', 6, 'training', 'courses']);
        expect(trainingKeys.courses(6, 'OPERATIONS')).toEqual(['session', 6, 'training', 'courses', 'OPERATIONS']);
        expect(trainingKeys.course(6)).toEqual(['session', 6, 'training', 'course']);
        expect(trainingKeys.course(6, 'safety-101')).toEqual(['session', 6, 'training', 'course', 'safety-101']);
        expect(trainingKeys.lesson(6, 15)).toEqual(['session', 6, 'training', 'lesson', 15]);
        expect(trainingKeys.adminLessons(6, 3)).toEqual(['session', 6, 'training', 'admin-lessons', 3]);
    });
});
