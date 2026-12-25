/** Papers that always end on a date; the backend refuses them without one (MarketplaceProviderOperations). */
export const DOCUMENTS_WITH_EXPIRY: ReadonlySet<string> = new Set([
    'INSURANCE_POLICY',
    'PILOT_CERTIFICATE',
    'FLIGHT_OPERATION_PERMIT',
]);

const SOON_DAYS = 30;

export type ExpiryState = 'EXPIRED' | 'SOON' | 'OK';

/** The local calendar day as YYYY-MM-DD, the format of date inputs and backend LocalDate values. */
export function localIsoDate(date: Date = new Date()): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** A paper is still valid on its last day. Null when no date was recorded. */
export function expiryState(expiresOn?: string | null, now: Date = new Date()): ExpiryState | null {
    if (!expiresOn) return null;
    if (expiresOn < localIsoDate(now)) return 'EXPIRED';
    const soon = new Date(now);
    soon.setDate(soon.getDate() + SOON_DAYS);
    return expiresOn <= localIsoDate(soon) ? 'SOON' : 'OK';
}

/** Decree 288/2025: the permit application must reach the authority at least 7 days before the flight. */
const PERMIT_FILING_DAYS = 7;

/** The last day to file (YYYY-MM-DD) and whether it has passed; null without a valid start time. */
export function permitFilingDeadline(startTime?: string | null, now: Date = new Date()): {date: string; late: boolean} | null {
    const day = startTime?.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!day) return null;
    const date = localIsoDate(new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]) - PERMIT_FILING_DAYS));
    return {date, late: date < localIsoDate(now)};
}
