'use client';

import {useEffect, useRef} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {useAuth} from '@/providers/AuthContext';
import {safeNextPath} from '@/utils/auth-entry';
import {portalHome} from '@/utils/portal';

/**
 * Opening /login or /register with a live session goes straight into the customer portal.
 * Only customer destinations count: every portal keeps its own session, so forwarding to /admin or
 * /operations would bounce back here for as long as that portal is signed out.
 */
export function SignedInAuthRedirect() {
    const {isAuthenticated, isLoading} = useAuth();
    const router = useRouter();
    const params = useSearchParams();
    // Signing in through the dialog on this page finishes there (portal choice, booking), so only an existing session counts.
    const arrivedSignedIn = useRef<boolean | null>(null);
    const auth = params.get('auth');
    const next = safeNextPath(params.get('next')) ?? portalHome('customer');

    useEffect(() => {
        if (isLoading) return;
        arrivedSignedIn.current ??= isAuthenticated;
        if (!isAuthenticated || !arrivedSignedIn.current) return;
        if ((auth === 'login' || auth === 'register') && next.startsWith('/customer')) router.replace(next);
    }, [auth, isAuthenticated, isLoading, next, router]);

    return null;
}
