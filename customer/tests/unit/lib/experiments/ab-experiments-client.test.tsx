// @vitest-environment jsdom
import {renderHook} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {AB_EVENT_NAME, getOrCreateVisitorId, trackAbEvent, useAbExperiment} from '@/lib/experiments/ab-experiments';

describe('ab-experiments client runtime', () => {
    beforeEach(() => {
        localStorage.clear();
        document.cookie = 'uav_ab_uid=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        window.history.replaceState({}, '', '/');
    });

    it('persists visitor ID across localStorage/cookie and dispatches CustomEvent + dataLayer + posthog', () => {
        const id1 = getOrCreateVisitorId();
        expect(id1).toBeTruthy();
        expect(getOrCreateVisitorId()).toBe(id1);

        const events: unknown[] = [];
        const handler = (e: Event) => events.push((e as CustomEvent).detail);
        window.addEventListener(AB_EVENT_NAME, handler);
        const w = window as Window & {dataLayer?: Array<Record<string, unknown>>; posthog?: {capture: ReturnType<typeof vi.fn>}};
        w.dataLayer = [];
        w.posthog = {capture: vi.fn()};

        trackAbEvent('hero_trust_strip', 'treatment', 'cta_click', {slot: 'hero'});
        window.removeEventListener(AB_EVENT_NAME, handler);

        expect(events).toHaveLength(1);
        expect(w.dataLayer).toHaveLength(1);
        expect(w.posthog.capture).toHaveBeenCalledWith('ab_cta_click', expect.objectContaining({variant: 'treatment'}));
    });

    it('useAbExperiment reads URL QA override and logs exposure once', () => {
        window.history.replaceState({}, '', '/?ab_hero_trust_strip=treatment');
        const seen: unknown[] = [];
        const onEv = (e: Event) => seen.push((e as CustomEvent).detail);
        window.addEventListener(AB_EVENT_NAME, onEv);

        const {result, rerender} = renderHook(() => useAbExperiment('hero_trust_strip'));
        rerender();
        window.removeEventListener(AB_EVENT_NAME, onEv);

        expect(result.current).toBe('treatment');
        expect(seen).toHaveLength(1);
    });
});
