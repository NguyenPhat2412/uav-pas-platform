'use client';

import {useEffect, useState} from 'react';
import {keepPreviousData, useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {adminMarketplaceApi} from '@/api/marketplace.api';
import {QUIET} from '@/lib/query';
import {adminRealtimeClient} from '@/lib/realtime-ws';
import {useAuth} from '@/providers/AuthContext';
import {toast} from '@/providers/ToastContext';
import type {
    AdminOrderFilter,
    AdminPayoutCreateInput,
    AdminProjectFilter,
    AdminProviderDocument,
    AdminProviderPage,
    AdminSubscriptionStatus,
    AutoDispatchInput,
    ListingModerationInput,
    ListingModerationStatus,
    ManualDispatchInput,
    PayoutProcessInput,
    PayoutStatus,
    ProviderModerationInput,
    ProviderVerificationStatus,
} from '@/types/marketplace.types';

export function useAdminMarketplaceRealtime(enabled = true) {
    const {user, can, permissionsReady} = useAuth();
    const qc = useQueryClient();
    const active = Boolean(user) && permissionsReady && (can('MARKETPLACE_MODERATE') || can('MISSION_VIEW')) && enabled;
    const [wsConnected, setWsConnected] = useState<boolean>(() => adminRealtimeClient.isConnected());

    useEffect(() => {
        if (!active) return;
        const baseKey = ['session', user?.id ?? 'anonymous', 'admin-marketplace'] as const;

        const unsubStatus = adminRealtimeClient.subscribeStatus(connected => {
            setWsConnected(connected);
            if (connected) {
                void qc.invalidateQueries({queryKey: [...baseKey, 'dispatch']});
                void qc.invalidateQueries({queryKey: [...baseKey, 'orders']});
                void qc.invalidateQueries({queryKey: [...baseKey, 'stats']});
            }
        });

        const unsubFrames = adminRealtimeClient.subscribeFrames(frame => {
            if (frame.type === 'ORDER_UPDATED') {
                void qc.invalidateQueries({queryKey: [...baseKey, 'dispatch']});
                void qc.invalidateQueries({queryKey: [...baseKey, 'orders']});
                void qc.invalidateQueries({queryKey: [...baseKey, 'order', frame.missionId]});
                void qc.invalidateQueries({queryKey: [...baseKey, 'stats']});
            }
        });

        return () => {
            unsubStatus();
            unsubFrames();
        };
    }, [active, qc, user?.id]);

    return {wsConnected};
}

export function useAdminProviders(status: ProviderVerificationStatus | '', keyword: string, page = 0) {
    const {user, can, permissionsReady} = useAuth();
    return useQuery({
        queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'providers', status, keyword, page],
        queryFn: ({signal}) => adminMarketplaceApi.listProviders({status, keyword, page}, signal),
        placeholderData: keepPreviousData,
        enabled: permissionsReady && can('MARKETPLACE_MODERATE'),
    });
}

export function useModerateProvider() {
    const {user} = useAuth();
    const qc = useQueryClient();
    return useMutation({
        meta: QUIET,
        mutationFn: ({id, payload}: { id: number; payload: ProviderModerationInput }) =>
            adminMarketplaceApi.moderateProvider(id, payload),
        onSettled: () => {
            void qc.invalidateQueries({queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'providers']});
            void qc.invalidateQueries({queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'stats']});
        },
    });
}

export function useModerateProviderDocument() {
    const {user} = useAuth();
    const qc = useQueryClient();
    return useMutation({
        meta: QUIET,
        mutationFn: ({
            providerId,
            docId,
            status,
            reviewerNote,
            expiresOn,
        }: {
            providerId: number;
            docId: number;
            status: 'PENDING' | 'APPROVED' | 'REJECTED';
            reviewerNote?: string;
            expiresOn?: string;
        }) => adminMarketplaceApi.moderateProviderDocument(providerId, docId, {status, reviewerNote, expiresOn}),
        // Optimistic: the KYC drawer's checklist and step-3 readiness flip at once; rolled back if the PATCH fails.
        onMutate: async vars => {
            const queryKey = ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'providers'];
            await qc.cancelQueries({queryKey});
            const previous = qc.getQueriesData<AdminProviderPage>({queryKey});
            qc.setQueriesData<AdminProviderPage>({queryKey}, page => page?.content && {
                ...page,
                content: page.content.map(p => p.id !== vars.providerId ? p : {
                    ...p,
                    documents: (p.documents ?? []).map(d => d.id !== vars.docId ? d : {
                        ...d,
                        status: vars.status,
                        reviewerNote: vars.reviewerNote ?? d.reviewerNote,
                        expiresOn: vars.expiresOn ?? d.expiresOn,
                    }),
                }),
            });
            return {previous};
        },
        onError: (_error, _vars, context) => {
            context?.previous.forEach(([key, data]) => qc.setQueryData(key, data));
        },
        onSettled: () => {
            void qc.invalidateQueries({queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'providers']});
        },
    });
}

/** Thumbnails share this many concurrent file downloads so a long dossier does not flood the API. */
const THUMBNAIL_SLOTS = 6;
let activeThumbnailLoads = 0;
const thumbnailQueue: Array<() => void> = [];

function acquireThumbnailSlot(): Promise<() => void> {
    return new Promise(resolve => {
        const grant = () => {
            activeThumbnailLoads += 1;
            let released = false;
            resolve(() => {
                if (released) return;
                released = true;
                activeThumbnailLoads -= 1;
                thumbnailQueue.shift()?.();
            });
        };
        if (activeThumbnailLoads < THUMBNAIL_SLOTS) grant();
        else thumbnailQueue.push(grant);
    });
}

export type ProviderDocumentFileState =
    | { status: 'idle' | 'loading' }
    | { status: 'ready'; url: string; blob: Blob }
    | { status: 'error'; error: unknown };

/**
 * Downloads a provider document through the admin API (session cookie, MARKETPLACE_MODERATE) and exposes it as an
 * object URL, revoked when the document changes or the caller unmounts. `throttled` queues behind other thumbnails.
 */
export function useProviderDocumentFile(
    providerId: number,
    docId: number | null,
    {enabled = true, throttled = false}: { enabled?: boolean; throttled?: boolean } = {},
) {
    const [attempt, setAttempt] = useState(0);
    const key = enabled && docId != null ? `${providerId}:${docId}:${attempt}` : null;
    const [state, setState] = useState<{ key: string | null } & ProviderDocumentFileState>({key: null, status: 'idle'});

    useEffect(() => {
        if (key == null || docId == null) return;
        const controller = new AbortController();
        let objectUrl: string | null = null;
        let release: (() => void) | undefined;
        void (async () => {
            try {
                if (throttled) {
                    release = await acquireThumbnailSlot();
                    if (controller.signal.aborted) return;
                }
                const blob = await adminMarketplaceApi.providerDocumentFile(providerId, docId, controller.signal);
                if (controller.signal.aborted) return;
                objectUrl = URL.createObjectURL(blob);
                setState({key, status: 'ready', url: objectUrl, blob});
            } catch (error) {
                if (!controller.signal.aborted) setState({key, status: 'error', error});
            } finally {
                release?.();
            }
        })();
        return () => {
            controller.abort();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [key, providerId, docId, throttled]);

    const current: ProviderDocumentFileState =
        state.key === key && key != null ? state : {status: key == null ? 'idle' : 'loading'};
    return {...current, retry: () => setAttempt(n => n + 1)};
}

export function useAdminListings(status: ListingModerationStatus | '', keyword: string, page = 0) {
    const {user, can, permissionsReady} = useAuth();
    return useQuery({
        queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'listings', status, keyword, page],
        queryFn: ({signal}) => adminMarketplaceApi.listListings({status, keyword, page}, signal),
        placeholderData: keepPreviousData,
        enabled: permissionsReady && can('MARKETPLACE_MODERATE'),
    });
}

export function useModerateListing() {
    const {user} = useAuth();
    const qc = useQueryClient();
    return useMutation({
        meta: QUIET,
        mutationFn: ({id, payload}: { id: number; payload: ListingModerationInput }) =>
            adminMarketplaceApi.moderateListing(id, payload),
        onSettled: () => {
            void qc.invalidateQueries({queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'listings']});
            void qc.invalidateQueries({queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'stats']});
        },
    });
}

export function useAdminDispatchQueue(page = 0) {
    const {user, can, permissionsReady} = useAuth();
    return useQuery({
        queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'dispatch', page],
        queryFn: ({signal}) => adminMarketplaceApi.listDispatchQueue({page}, signal),
        placeholderData: keepPreviousData,
        enabled: permissionsReady && can('MARKETPLACE_MODERATE'),
    });
}

export function useManualDispatchOrder() {
    const {user} = useAuth();
    const qc = useQueryClient();
    return useMutation({
        meta: QUIET,
        mutationFn: ({missionId, payload}: { missionId: number; payload: ManualDispatchInput }) =>
            adminMarketplaceApi.dispatchManual(missionId, payload),
        onSettled: () => {
            const base = ['session', user?.id ?? 'anonymous', 'admin-marketplace'];
            void qc.invalidateQueries({queryKey: [...base, 'dispatch']});
            void qc.invalidateQueries({queryKey: [...base, 'orders']});
            void qc.invalidateQueries({queryKey: [...base, 'stats']});
        },
    });
}

export function useAutoDispatchOrder() {
    const {user} = useAuth();
    const qc = useQueryClient();
    return useMutation({
        meta: QUIET,
        mutationFn: ({missionId, payload}: { missionId: number; payload?: AutoDispatchInput }) =>
            adminMarketplaceApi.dispatchAuto(missionId, payload),
        onSettled: () => {
            const base = ['session', user?.id ?? 'anonymous', 'admin-marketplace'];
            void qc.invalidateQueries({queryKey: [...base, 'dispatch']});
            void qc.invalidateQueries({queryKey: [...base, 'orders']});
            void qc.invalidateQueries({queryKey: [...base, 'stats']});
        },
    });
}

export function useAdminMarketplaceStats() {
    const {user, can, permissionsReady} = useAuth();
    return useQuery({
        queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'stats'],
        queryFn: ({signal}) => adminMarketplaceApi.getStats(signal),
        enabled: permissionsReady && can('MARKETPLACE_MODERATE'),
    });
}

export function useAdminMarketplaceOrders(filter: AdminOrderFilter) {
    const {user, can, permissionsReady} = useAuth();
    return useQuery({
        queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'orders', filter],
        queryFn: ({signal}) => adminMarketplaceApi.listOrders(filter, signal),
        placeholderData: keepPreviousData,
        enabled: permissionsReady && (can('MISSION_VIEW') || can('MARKETPLACE_MODERATE')),
    });
}

export function useAdminMarketplaceOrderDetail(id: number | null) {
    const {user, can, permissionsReady} = useAuth();
    return useQuery({
        queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'order', id],
        queryFn: ({signal}) => adminMarketplaceApi.getOrderDetail(id as number, signal),
        enabled:
            id !== null &&
            id > 0 &&
            permissionsReady &&
            (can('MISSION_VIEW') || can('MARKETPLACE_MODERATE')),
    });
}

export function useCancelMarketplaceOrder() {
    const {user} = useAuth();
    const qc = useQueryClient();
    return useMutation({
        meta: QUIET,
        mutationFn: ({id, reason}: { id: number; reason: string }) =>
            adminMarketplaceApi.cancelOrder(id, reason),
        onSettled: (_data, _err, vars) => {
            const base = ['session', user?.id ?? 'anonymous', 'admin-marketplace'];
            void qc.invalidateQueries({queryKey: [...base, 'orders']});
            void qc.invalidateQueries({queryKey: [...base, 'order', vars.id]});
            void qc.invalidateQueries({queryKey: [...base, 'dispatch']});
            void qc.invalidateQueries({queryKey: [...base, 'stats']});
        },
    });
}

export function useAdminPayouts(status: PayoutStatus | '', page = 0) {
    const {user, can, permissionsReady} = useAuth();
    return useQuery({
        queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'payouts', status, page],
        queryFn: ({signal}) => adminMarketplaceApi.listPayouts({status, page}, signal),
        placeholderData: keepPreviousData,
        enabled: permissionsReady && can('PAYOUT_MANAGE'),
    });
}

export function useAdminPayoutSummary() {
    const {user, can, permissionsReady} = useAuth();
    return useQuery({
        queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'payout-summary'],
        queryFn: ({signal}) => adminMarketplaceApi.getPayoutSummary(signal),
        enabled: permissionsReady && can('PAYOUT_MANAGE'),
    });
}

export function useCreateAdminPayout() {
    const {user} = useAuth();
    const qc = useQueryClient();
    return useMutation({
        meta: QUIET,
        mutationFn: (payload: AdminPayoutCreateInput) => adminMarketplaceApi.createPayout(payload),
        onSettled: () => {
            const base = ['session', user?.id ?? 'anonymous', 'admin-marketplace'];
            void qc.invalidateQueries({queryKey: [...base, 'payouts']});
            void qc.invalidateQueries({queryKey: [...base, 'payout-summary']});
        },
    });
}

export function useProcessPayout() {
    const {user} = useAuth();
    const qc = useQueryClient();
    return useMutation({
        meta: QUIET,
        mutationFn: ({id, payload}: { id: number; payload: PayoutProcessInput }) =>
            adminMarketplaceApi.processPayout(id, payload),
        onSettled: () => {
            const base = ['session', user?.id ?? 'anonymous', 'admin-marketplace'];
            void qc.invalidateQueries({queryKey: [...base, 'payouts']});
            void qc.invalidateQueries({queryKey: [...base, 'payout-summary']});
        },
    });
}

export function useOpenProviderDocument() {
    return async (doc: AdminProviderDocument, fallbackError: string) => {
        const directHref = doc.fileUrl && /^https?:\/\//i.test(doc.fileUrl) ? doc.fileUrl : null;
        if (directHref) {
            window.open(directHref, '_blank', 'noopener,noreferrer');
            return;
        }
        if (!doc.mediaAssetId) {
            toast.error(fallbackError);
            return;
        }
        const tab = window.open('about:blank', '_blank');
        if (tab) tab.opener = null;
        try {
            const {url} = await adminMarketplaceApi.mediaDownloadUrl(doc.mediaAssetId);
            if (tab) tab.location.href = url;
            else window.open(url, '_blank', 'noopener,noreferrer');
        } catch (error) {
            tab?.close();
            toast.error(error instanceof Error && error.message ? error.message : fallbackError);
        }
    };
}

export function useAdminCustomerProjects(filter: AdminProjectFilter) {
    const {user, can, permissionsReady} = useAuth();
    return useQuery({
        queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'projects', filter],
        queryFn: ({signal}) => adminMarketplaceApi.listCustomerProjects(filter, signal),
        placeholderData: keepPreviousData,
        enabled: permissionsReady && (can('MARKETPLACE_MODERATE') || can('USER_MANAGE')),
    });
}

export function useAdminProjectSubscriptions(
    projectId: number | null,
    status: AdminSubscriptionStatus | '' = '',
    page = 0,
) {
    const {user, can, permissionsReady} = useAuth();
    return useQuery({
        queryKey: ['session', user?.id ?? 'anonymous', 'admin-marketplace', 'project-subs', projectId, status, page],
        queryFn: ({signal}) => adminMarketplaceApi.listProjectSubscriptions(projectId as number, {status, page}, signal),
        placeholderData: keepPreviousData,
        enabled:
            projectId !== null &&
            projectId > 0 &&
            permissionsReady &&
            (can('MARKETPLACE_MODERATE') || can('USER_MANAGE')),
    });
}

export function useCancelAdminProjectSubscription() {
    const {user} = useAuth();
    const qc = useQueryClient();
    return useMutation({
        meta: QUIET,
        mutationFn: ({projectId, subscriptionId}: { projectId: number; subscriptionId: number }) =>
            adminMarketplaceApi.cancelProjectSubscription(projectId, subscriptionId),
        onSettled: (_data, _err, vars) => {
            const base = ['session', user?.id ?? 'anonymous', 'admin-marketplace'];
            void qc.invalidateQueries({queryKey: [...base, 'project-subs', vars.projectId]});
            void qc.invalidateQueries({queryKey: [...base, 'projects']});
            void qc.invalidateQueries({queryKey: [...base, 'orders']});
            void qc.invalidateQueries({queryKey: [...base, 'stats']});
        },
    });
}
