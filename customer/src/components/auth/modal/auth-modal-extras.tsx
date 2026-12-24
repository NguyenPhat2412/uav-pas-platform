'use client';

// Customer-only parts of the shared auth dialog (booking summary, A/B tracking).
// Each portal keeps its own copy of this file; it is deliberately not in SHARED_MODULES.
import {Lock} from 'lucide-react';
import {trackAbEvent} from '@/lib/experiments/ab-experiments';
import {useI18n} from '@/providers/I18nContext';
import type {AuthBookingContext} from '@/components/auth/modal/AuthModalChrome';
import type {AuthModalView} from '@/types/auth.types';

export interface AuthModalExtraBannerProps {
    view: AuthModalView;
    bookingContext: AuthBookingContext | null;
}

export function AuthModalExtraBanner({view, bookingContext}: AuthModalExtraBannerProps) {
    const {t} = useI18n();
    if (!bookingContext || (view !== 'login' && view !== 'register')) return null;
    return (
        <div className="mb-4 rounded-panel border border-slate-200 bg-slate-50 p-3 text-xs tabular-nums">
            <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-primary">
                    {t('marketplaceShop.bookingAuthHeading')}
                </span>
                <span className="font-bold text-slate-900">{bookingContext.totalFormatted}</span>
            </div>
            <p className="m-0 mt-1 line-clamp-1 font-semibold text-slate-800">
                {bookingContext.title} · {bookingContext.unitsSummary}
            </p>
            <p className="m-0 mt-1 flex items-center gap-1.5 text-[0.6875rem] text-slate-600">
                <Lock size={12} className="shrink-0 text-slate-700" aria-hidden="true"/>
                <span>
                    {t('marketplaceShop.bookingAuthEscrow', {
                        total: bookingContext.totalFormatted,
                        days: bookingContext.escrowDays,
                    })}
                </span>
            </p>
        </div>
    );
}

export function onAuthModalCompleted(bookingContext: AuthBookingContext | null, nextPath: string | null) {
    if (!bookingContext) return;
    trackAbEvent('in_place_booking_auth', 'treatment', 'auth_completed_booking_start', {
        destination: nextPath ?? '',
    });
}
