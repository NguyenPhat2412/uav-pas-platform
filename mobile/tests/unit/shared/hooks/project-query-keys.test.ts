import {describe, expect, test} from 'vitest';
import {projectKeys} from '@/shared/hooks/project-query-keys';

describe('shared/hooks/project-query-keys', () => {
    test('builds project, subscription, and order tracking/group keys with defaults', () => {
        expect(projectKeys.all(5)).toEqual(['session', 5, 'projects']);
        expect(projectKeys.list(5)).toEqual(['session', 5, 'projects', 'list', {page: 0, search: ''}]);
        expect(projectKeys.list(5, 2, 'solar')).toEqual(['session', 5, 'projects', 'list', {page: 2, search: 'solar'}]);
        expect(projectKeys.detail(5, 11)).toEqual(['session', 5, 'projects', 'detail', 11]);
        expect(projectKeys.subscriptions(5, 11)).toEqual(['session', 5, 'projects', 'subscriptions', 11, {page: 0}]);
        expect(projectKeys.orderSummary(5)).toEqual(['session', 5, 'orders', 'summary']);
        expect(projectKeys.orderTracking(5, 42)).toEqual(['session', 5, 'orders', 'tracking', 42]);
        expect(projectKeys.orderGroup(5, '')).toEqual(['session', 5, 'orders', 'group', 'ALL']);
        expect(projectKeys.orderGroup(5, 'IN_FLIGHT')).toEqual(['session', 5, 'orders', 'group', 'IN_FLIGHT']);
    });
});
