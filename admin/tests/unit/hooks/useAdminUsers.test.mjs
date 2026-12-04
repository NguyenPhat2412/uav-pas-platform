import assert from 'node:assert/strict';
import {test, vi} from 'vitest';

const state = vi.hoisted(() => ({
    auth: {},
}));

vi.mock('@tanstack/react-query', () => ({
    keepPreviousData: v => v,
    useQuery: options => options,
}));
vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        ...state.auth,
        user: {id: 42, role: 'ROLE_ADMIN'},
        can: () => !!state.auth.allowed,
    }),
}));
vi.mock('@/api/users.api', () => ({usersService: {}}));
vi.mock('@/api/access.api', () => ({accessService: {}}));

import {useAdminUsers} from '@/hooks/useAdminUsers';

for (const [search, storedDemo] of [['', null], ['?demo=true', null], ['', 'true'], ['?demo=true', 'true']]) {
    const mode = `query=${search || '(none)'}, storedDemo=${storedDemo}`;
    for (const [ready, allowed] of [[false, false], [false, true], [true, false], [true, true]]) {
        test(`admin user query requires ready USER_VIEW (${ready}/${allowed}) with ${mode}`, () => {
            state.auth = {isAuthenticated: true, permissionsReady: ready, allowed};
            vi.stubGlobal('window', {
                location: {search},
                localStorage: {getItem: key => key === 'isDemo' ? storedDemo : null},
            });
            assert.equal(useAdminUsers(0, '').enabled, ready && allowed);
        });
    }
}
