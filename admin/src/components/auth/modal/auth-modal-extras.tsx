// Portal-specific parts of the shared auth dialog. The customer portal shows a booking summary and
// tracks an A/B event here; this portal has neither. Deliberately not in SHARED_MODULES.
import type {AuthBookingContext} from '@/components/auth/modal/AuthModalChrome';
import type {AuthModalView} from '@/types/auth.types';

export interface AuthModalExtraBannerProps {
    view: AuthModalView;
    bookingContext: AuthBookingContext | null;
}

export function AuthModalExtraBanner(_props: AuthModalExtraBannerProps) {
    return null;
}

export function onAuthModalCompleted(_bookingContext: AuthBookingContext | null, _nextPath: string | null) {}
