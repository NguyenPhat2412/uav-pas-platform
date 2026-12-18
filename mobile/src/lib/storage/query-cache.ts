import {dehydrate, hydrate, type DehydratedState, type Query, type QueryClient} from '@tanstack/react-query';
import {readSavedQueryCache, saveQueryCache} from '@/lib/storage/preferences';

// Cached screens open instantly on the next launch; private, financial, KYC, admin, or fast-moving data is never written.
const SKIP_FEATURES = new Set([
    'support', 'admin-support', 'billing', 'billing-admin', 'invoices', 'pending-invoices',
    'payments', 'permissions', 'assistant', 'my-wallet', 'my-profile', 'payouts',
    'users', 'admin-marketplace', 'admin-quick', 'profile', '2fa-status', 'deletion-policy',
]);
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const SAVE_DELAY_MS = 2000;

/** Only this user's session-scoped, successful queries outside the skip list. */
export function shouldPersistQuery(query: Pick<Query, 'queryKey' | 'state'>, userId: number): boolean {
    if (query.state.status !== 'success') return false;
    const [scope, owner, feature] = query.queryKey as unknown[];
    if (scope === 'marketplace' && (owner === 'public-listings' || owner === 'public-listing')) {
        return true;
    }
    const hasSkippedSegment = (query.queryKey as unknown[]).some(
        part => typeof part === 'string' && SKIP_FEATURES.has(part),
    );
    return scope === 'session' && owner === userId && typeof feature === 'string' && !hasSkippedSegment;
}

export async function restoreQueryCache(client: QueryClient, userId: number): Promise<void> {
    try {
        const raw = await readSavedQueryCache(userId);
        if (!raw) return;
        const saved = JSON.parse(raw) as Partial<{ savedAt: unknown; state: unknown }> | null;
        const valid = Boolean(
            saved && typeof saved === 'object' &&
            typeof saved.savedAt === 'number' && Number.isFinite(saved.savedAt) &&
            saved.state && typeof saved.state === 'object',
        );
        if (!valid || Date.now() - (saved!.savedAt as number) > MAX_AGE_MS) {
            await saveQueryCache(userId, null);
            return;
        }
        // hydrate never replaces data that is newer than the saved copy.
        hydrate(client, saved!.state as DehydratedState);
    } catch {
        // Purge corrupted cache so subsequent launches do not repeatedly fail to parse.
        await saveQueryCache(userId, null);
    }
}

/** Saves the cache a moment after it changes; returns the unsubscribe. */
export function persistQueryCache(client: QueryClient, userId: number): () => void {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const save = () => {
        timer = null;
        const state = dehydrate(client, {shouldDehydrateQuery: query => shouldPersistQuery(query, userId)});
        void saveQueryCache(userId, JSON.stringify({savedAt: Date.now(), state}));
    };
    const unsubscribe = client.getQueryCache().subscribe(event => {
        if (event.type !== 'updated' || timer) return;
        timer = setTimeout(save, SAVE_DELAY_MS);
    });
    return () => {
        if (timer) clearTimeout(timer);
        unsubscribe();
    };
}

export async function clearQueryCache(userId: number | null): Promise<void> {
    if (userId == null) return;
    await saveQueryCache(userId, null);
}
