'use client';

import {MutationCache, QueryCache, QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {ReactNode, useEffect, useState} from 'react';
import {toast} from '@/providers/ToastContext';
import {ApiError, isOutageError, TRANSPORT_EVENT, type TransportState} from '@/lib/api';
import {useI18n} from '@/providers/I18nContext';

import type {Translate} from '@/types';
// The query client is created once, so its cache callbacks read the active translator from here.
const translator: { current: Translate } = {current: key => key};

export function QueryProvider({children}: { children: ReactNode }) {
    const {t} = useI18n();
    useEffect(() => {
        translator.current = t;
    }, [t]);
    const [queryClient] = useState(() => new QueryClient({
        queryCache: new QueryCache({
            onError: (error, query) => {
                if (query.meta?.suppressToast) return;
                if (isOutageError(error)) return; // The connection popup covers these
                // 401 and 403 are handled by auth guards; other refusals show where the data would be.
                if (error instanceof ApiError && error.status >= 500) {
                    toast.error(error.message, translator.current('opsShared.query.serverErrorTitle'));
                }
            }
        }),
        mutationCache: new MutationCache({
            onError: (error, _variables, _context, mutation) => {
                if (mutation.meta?.suppressToast) return;
                const message = error instanceof Error ? error.message : translator.current('opsShared.query.mutationFailed');
                toast.error(message, translator.current('opsShared.query.mutationErrorTitle'));
            }
        }),
        defaultOptions: {
            queries: {staleTime: 15_000, refetchOnWindowFocus: true, retry: false},
            mutations: {retry: false}
        },
    }));
    useEffect(() => {
        let down = false;
        const onTransport = (event: Event) => {
            const state = (event as CustomEvent<{ state?: TransportState }>).detail?.state;
            // Back after an outage: reload what failed, so the visitor does not have to press "try again" on each panel.
            if (state === 'online' && down) {
                void queryClient.refetchQueries({type: 'active', predicate: query => query.state.status === 'error'});
            }
            down = state !== undefined && state !== 'online';
        };
        window.addEventListener(TRANSPORT_EVENT, onTransport);
        return () => window.removeEventListener(TRANSPORT_EVENT, onTransport);
    }, [queryClient]);
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
