import {Platform} from 'react-native';
import {getApiBaseUrl} from '@/config/env';
import {apiErrorText, apiMessageCodes, clientText} from '@/shared/lib/api/messages';
import {API_ROUTES} from '@/shared/lib/api/routes';
import {getPresentationLocale} from '@/shared/lib/presentation';
import {registerSessionRefresher, sessionStore} from '@/lib/api/session';
import {ApiError, bytesToBase64, createApiClient, isTransportOutageResponse} from '@/lib/api/core';

export {API_ROUTES, ApiError, isTransportOutageResponse};

export type TransportSignal = 'online' | 'server' | 'maintenance';
type TransportListener = (signal: TransportSignal) => void;
type ForbiddenListener = (path: string) => void;
const sharedTransport = globalThis as { __uavTransportListeners?: Set<TransportListener>; __uavForbiddenListeners?: Set<ForbiddenListener> };
const transportListeners = (sharedTransport.__uavTransportListeners ??= new Set());
const forbiddenListeners = (sharedTransport.__uavForbiddenListeners ??= new Set());

export function onTransportStatus(listener: TransportListener): () => void {
    transportListeners.add(listener);
    return () => {
        transportListeners.delete(listener);
    };
}

export function onApiForbidden(listener: ForbiddenListener): () => void {
    forbiddenListeners.add(listener);
    return () => {
        forbiddenListeners.delete(listener);
    };
}

function emitTransport(signal: TransportSignal) {
    transportListeners.forEach(listener => listener(signal));
}

/** The only place the app talks HTTP; the architecture check forbids fetch() anywhere else. */
export const apiClient = createApiClient({
    baseUrl: getApiBaseUrl,
    fetch: async (input, init) => {
        const isApi = typeof input === 'string' && input.startsWith(getApiBaseUrl());
        if (
            isApi &&
            typeof __DEV__ !== 'undefined' &&
            __DEV__ &&
            (globalThis as { __uavNetworkStore?: { netDisconnected?: boolean } }).__uavNetworkStore?.netDisconnected
        ) {
            throw new TypeError('Offline');
        }
        try {
            const response = await fetch(input, init);
            if (isApi) {
                if (await isTransportOutageResponse(response)) {
                    emitTransport('maintenance');
                } else {
                    emitTransport('online');
                }
            }
            return response;
        } catch (error) {
            const aborted = Boolean(init?.signal?.aborted) || (error instanceof Error && error.name === 'AbortError');
            if (isApi && !aborted) emitTransport('server');
            throw error;
        }
    },
    session: sessionStore,
    refreshPath: API_ROUTES.auth.refresh,
    // X-Client gives the phone its own refresh token, so signing in here never signs the web portal out.
    headers: () => ({'accept-language': getPresentationLocale(), 'x-client': Platform.OS === 'android' ? 'android' : 'ios'}),
    text: () => clientText[getPresentationLocale()],
    localize: (message, status = 400) => (message ? apiErrorText(getPresentationLocale(), status, message) : message),
    codeOf: message => (message ? apiMessageCodes[message] : undefined),
    onForbidden: path => forbiddenListeners.forEach(listener => listener(path)),
});

/** Reads a local camera/photo library URI into a Blob so callers know its exact byte size before upload. */
export async function readLocalBlob(fileUri: string): Promise<Blob> {
    return (await fetch(fileUri)).blob();
}

/** PUTs a local file (camera/photo URI or pre-fetched Blob) to a signed storage URL, as the web does with a File. */
export async function uploadToSignedUrl(
    signedUrl: string,
    fileOrUri: string | Blob,
    contentType: string,
): Promise<void> {
    const file = typeof fileOrUri === 'string' ? await readLocalBlob(fileOrUri) : fileOrUri;
    await apiClient.request<void>(signedUrl, {
        method: 'PUT',
        headers: {'If-None-Match': '*', 'Content-Type': contentType},
        body: file,
    });
}

export {uploadProviderDocumentAsset, type ProviderDocumentUploadAsset} from './core';
registerSessionRefresher(() => apiClient.refreshAccess());

/**
 * An <Image> source for an API image such as the avatar (stored as /api/v1/users/{id}/avatar?v=…): the API origin is
 * added and the Bearer token sent, as the web's cookie would be; the API answers with a redirect to signed storage.
 */
export function apiImageSource(url?: string | null): { uri: string; headers?: Record<string, string> } | undefined {
    if (!url) return undefined;
    if (!url.startsWith('/api/')) return {uri: url};
    const token = sessionStore.read()?.accessToken;
    return {uri: `${getApiBaseUrl()}${url}`, headers: token ? {Authorization: `Bearer ${token}`} : undefined};
}

/** Downloads an authenticated API binary (e.g. invoice PDF) and encodes it as a Base64 data: URI for native sharing. */
export async function fetchApiBase64DataUri(path: string, mimeType = 'application/pdf', signal?: AbortSignal): Promise<string> {
    const bytes = await apiClient.getBytes(path, {
        signal,
        headers: {Accept: mimeType},
    });
    return `data:${mimeType};base64,${bytesToBase64(bytes)}`;
}
