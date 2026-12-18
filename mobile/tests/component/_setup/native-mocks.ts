import {vi} from 'vitest';

/** Shared spies so tests can assert navigation and native calls; reset before every test in setup.tsx. */
export const router = {
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    navigate: vi.fn(),
    dismiss: vi.fn(),
    setParams: vi.fn(),
    canGoBack: vi.fn(() => true),
};

export const nav = {
    pathname: '/',
    params: {} as Record<string, string | string[] | undefined>,
};

export function resetNativeMocks() {
    Object.values(router).forEach(fn => fn.mockClear());
    router.canGoBack.mockImplementation(() => true);
    nav.pathname = '/';
    nav.params = {};
}
