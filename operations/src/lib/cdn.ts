const MEDIA_ROOT_FILES = new Set([
    '/uav-pas-logo.svg',
    '/og-default.png',
    '/og-default.svg',
    '/uav-pas-auth-background.webm',
]);

/** Resolves static `/images/*`, `/models/*`, or root media paths to `${NEXT_PUBLIC_CDN_URL}/static/...`. */
export function cdnAsset(path: string): string {
    const base = (process.env.NEXT_PUBLIC_CDN_URL || '').trim().replace(/\/+$/, '');
    if (!base || !path.startsWith('/')) return path;
    if (MEDIA_ROOT_FILES.has(path)) return `${base}/static/media${path}`;
    if (path.startsWith('/images/') || path.startsWith('/models/')) return `${base}/static${path}`;
    return path;
}
