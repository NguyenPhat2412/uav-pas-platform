import assert from 'node:assert/strict';
import {test, vi} from 'vitest';

const state = vi.hoisted(() => ({
    auth: {},
    permissions: [],
}));

vi.mock('@tanstack/react-query', () => ({
    useQuery: options => options,
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        ...state.auth,
        user: {id: 42, role: 'ROLE_ADMIN'},
        can: permission => {
            state.permissions.push(permission);
            return !!state.auth.allowed;
        },
    }),
}));
vi.mock('@/lib/api/collection', () => ({
    fetchCollection: () => {
        throw new Error('Guard test must not issue network requests');
    },
}));

import {useCollection} from '@/hooks/useCollection';

for (const [search, storedDemo] of [['', null], ['?demo=true', null], ['', 'true'], ['?demo=true', 'true']]) {
    const mode = `query=${search || '(none)'}, storedDemo=${storedDemo}`;
    for (const [enabled, allowed] of [[false, false], [false, true], [true, false], [true, true]]) {
        test(`operations collection honors MEDIA_VIEW and caller enable (${enabled}/${allowed}) with ${mode}`, () => {
            const h = state;
            h.auth = {isAuthenticated: true, permissionsReady: true, allowed};
            h.permissions = [];
            vi.stubGlobal('window', {
                location: {search},
                localStorage: {getItem: key => key === 'isDemo' ? storedDemo : null},
            });
            assert.equal(useCollection('media', enabled).enabled, enabled && allowed);
            if (enabled) assert.ok(h.permissions.includes('MEDIA_VIEW'));
        });
    }
}
