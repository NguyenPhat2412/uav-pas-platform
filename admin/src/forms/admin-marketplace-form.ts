import type {
    AutoDispatchInput,
    ListingModerationInput,
    ListingModerationStatus,
    ManualDispatchInput,
    PayoutProcessInput,
    ProviderModerationInput,
    ProviderVerificationStatus,
} from '@/types/marketplace.types';

export function formatMarketplaceVnd(amount: number): string {
    return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount || 0))} ₫`;
}

const LEGACY_NAME_ILLUSTRATIVE_RE = new RegExp(
    '(?:\\s*(?:[—–·-]\\s*|\\(\\s*)(?:giá\\s+)?(?:minh\\s*(?:hoạ|họa|hoa)|mô\\s*phỏng|giả\\s*lập|illustrative)\\s*\\)?)|(?:\\s+\\bMINH\\s+HOA\\b$)',
    'gi',
);
const LEGACY_POS_CLAIM_RE = new RegExp('\\b' + 'R' + 'TK\\b', 'gi');

/**
 * Strips any legacy illustrative suffix from entity names & titles (UI-REVIEW-9-FIXES #1).
 */
export function sanitizeEntityName(raw?: string | null): string {
    if (!raw) return '';
    return raw
        .replace(LEGACY_NAME_ILLUSTRATIVE_RE, ' ')
        .replace(LEGACY_POS_CLAIM_RE, 'GNSS')
        .replace(/\s*·\s*/g, ' · ')
        .replace(/\s{2,}/g, ' ')
        .trim();
}

export function sanitizeMarketplaceText(raw?: string | null): string {
    return sanitizeEntityName(raw);
}

const ADMIN_CONFLICT_CODES = new Set([
    'UAV_TIME_CONFLICT',
    'OPERATOR_TIME_CONFLICT',
    'UAV_IN_USE',
    'NO_UAV_AVAILABLE',
]);

const RAW_CODE_RE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+(?:\s*:.*)?$/;
const TECHNICAL_ERROR_RE =
    /^(?:HTTP\s*\d+|Request failed|Failed to fetch|NetworkError|Network request failed|Load failed|AbortError|TypeError|SyntaxError|ReferenceError|RangeError|JSON\s*Parse|Unexpected token|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|NullPointerException|Hibernate|PSQLException|org\.|java\.|com\.|An internal server error|Internal Server Error)/i;
const ENUM_PAREN_RE = /\s*\((?:VERIFIED|PENDING_REVIEW|REJECTED|SUSPENDED|DRAFT|PUBLISHED|PAUSED|APPROVED|PENDING|IN_FLIGHT|IN_PROGRESS)\)/g;
const KNOWN_ADMIN_ERRORS_VI: Record<string, string> = {
    'An internal server error occurred. Please try again later': 'Hệ thống tạm thời gặp sự cố. Vui lòng thử lại sau ít phút.',
    'You do not have permission to access this resource': 'Bạn không có quyền thực hiện thao tác này.',
    'The requested endpoint or resource does not exist.': 'Không tìm thấy tài nguyên yêu cầu.',
    'The requested resource was not found': 'Không tìm thấy tài nguyên yêu cầu.',
    'The resource changed while you were editing it. Reload and try again.': 'Dữ liệu vừa thay đổi. Vui lòng tải lại trang và thử lại.',
    'Malformed or unreadable request payload.': 'Dữ liệu gửi lên không đúng định dạng.',
    'Authentication required': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
};

function cleanAdminError(text: string): string | null {
    const cleaned = text.trim().replace(ENUM_PAREN_RE, '');
    if (!cleaned) return null;
    if (KNOWN_ADMIN_ERRORS_VI[cleaned]) return KNOWN_ADMIN_ERRORS_VI[cleaned];
    if (RAW_CODE_RE.test(cleaned) || TECHNICAL_ERROR_RE.test(cleaned)) return null;
    return cleaned;
}

/** Never leak raw developer/network/enum errors into user-facing UI banners or toasts. */
export function toUserFacingAdminError(err: unknown, fallback: string): string {
    if (err && typeof err === 'object') {
        const record = err as { status?: unknown; message?: unknown; fields?: unknown };
        if (typeof record.status === 'number' && record.status >= 500) {
            return fallback;
        }
        if (record.fields && typeof record.fields === 'object' && !Array.isArray(record.fields)) {
            const items = Object.values(record.fields as Record<string, unknown>)
                .filter((v): v is string => typeof v === 'string')
                .map(cleanAdminError)
                .filter((v): v is string => Boolean(v));
            if (items.length > 0) return items.join(' · ');
        }
        if (typeof record.message === 'string') {
            const cleaned = cleanAdminError(record.message);
            if (cleaned) return cleaned;
        }
    }
    return fallback;
}

export function formatAdminConflictError(
    err: unknown,
    t: (key: string) => string,
    fallbackKey = 'adminCommerce.marketplace.retry',
): string {
    if (err && typeof err === 'object' && 'code' in err) {
        const code = typeof (err as { code?: unknown }).code === 'string' ? (err as { code: string }).code : '';
        if (ADMIN_CONFLICT_CODES.has(code)) {
            const key = `adminCommerce.marketplace.conflicts.${code}`;
            const translated = t(key);
            if (translated && translated !== key) return translated;
        }
    }
    return toUserFacingAdminError(err, t(fallbackKey));
}

/**
 * Next statuses an admin may set, mirroring the backend whitelist (409 INVALID_*_TRANSITION otherwise).
 * DRAFT/REJECTED wait for the provider to resubmit. A listing that stays PUBLISHED may be re-sent to toggle featured.
 */
export const LISTING_MODERATION_ACTIONS: Record<ListingModerationStatus, ListingModerationStatus[]> = {
    DRAFT: [],
    PENDING_REVIEW: ['PUBLISHED', 'REJECTED'],
    PUBLISHED: ['PAUSED', 'REJECTED'],
    PAUSED: ['PUBLISHED', 'REJECTED'],
    REJECTED: [],
};

export const PROVIDER_MODERATION_ACTIONS: Record<ProviderVerificationStatus, ProviderVerificationStatus[]> = {
    DRAFT: [],
    PENDING_REVIEW: ['VERIFIED', 'REJECTED'],
    VERIFIED: ['SUSPENDED', 'REJECTED'],
    SUSPENDED: ['VERIFIED', 'REJECTED'],
    REJECTED: ['VERIFIED', 'REJECTED'],
};

export type ProviderModerationErrorCode = 'INVALID_FEE_RATE' | 'NOTE_REQUIRED';
export type ListingModerationErrorCode = 'NOTE_REQUIRED';
export type PayoutProcessErrorCode = 'TRANSFER_REF_REQUIRED' | 'ADMIN_NOTE_REQUIRED';

export function validateProviderModerationInput(params: {
    status: ProviderVerificationStatus;
    rawFeePct?: string;
    rawNote?: string;
}):
    | { ok: true; payload: ProviderModerationInput }
    | { ok: false; code: ProviderModerationErrorCode; message: string } {
    let commissionRateOverride: number | undefined;
    if (params.rawFeePct !== undefined && params.rawFeePct.trim() !== '') {
        const pct = Number(params.rawFeePct);
        if (!Number.isFinite(pct) || pct < 0 || pct > 50) {
            return {
                ok: false,
                code: 'INVALID_FEE_RATE',
                message: 'Mức phí hoa hồng riêng của đối tác phải nằm trong khoảng từ 0% đến 50%.',
            };
        }
        commissionRateOverride = pct / 100;
    }

    const reviewNote = params.rawNote?.trim() || undefined;
    if ((params.status === 'REJECTED' || params.status === 'SUSPENDED') && !reviewNote) {
        return {
            ok: false,
            code: 'NOTE_REQUIRED',
            message: 'Vui lòng nhập ghi chú lý do khi yêu cầu bổ sung hồ sơ hoặc đình chỉ đối tác.',
        };
    }

    return {
        ok: true,
        payload: {
            status: params.status,
            reviewNote,
            commissionRateOverride,
        },
    };
}

export function validateListingModerationInput(params: {
    status: ListingModerationStatus;
    rawNote?: string;
    featured: boolean;
}):
    | { ok: true; payload: ListingModerationInput }
    | { ok: false; code: ListingModerationErrorCode; message: string } {
    const moderationNote = params.rawNote?.trim() || undefined;
    if ((params.status === 'REJECTED' || params.status === 'PAUSED') && !moderationNote) {
        return {
            ok: false,
            code: 'NOTE_REQUIRED',
            message: 'Vui lòng nhập lý do khi từ chối hoặc tạm ẩn dịch vụ.',
        };
    }
    return {
        ok: true,
        payload: buildListingModerationInput(params),
    };
}

export function buildListingModerationInput(params: {
    status: ListingModerationStatus;
    rawNote?: string;
    featured: boolean;
}): ListingModerationInput {
    return {
        status: params.status,
        moderationNote: params.rawNote?.trim() || undefined,
        featured: params.featured,
    };
}

export function validatePayoutProcessInput(params: {
    approve: boolean;
    rawBankTransferRef?: string;
    rawAdminNote?: string;
}):
    | { ok: true; payload: PayoutProcessInput }
    | { ok: false; code: PayoutProcessErrorCode; message: string } {
    const bankTransferRef = params.rawBankTransferRef?.trim() || undefined;
    const adminNote = params.rawAdminNote?.trim() || undefined;

    if (params.approve && !bankTransferRef) {
        return {
            ok: false,
            code: 'TRANSFER_REF_REQUIRED',
            message: 'Vui lòng nhập mã giao dịch UNC ngân hàng trước khi xác nhận đã chuyển khoản.',
        };
    }
    if (!params.approve && !adminNote) {
        return {
            ok: false,
            code: 'ADMIN_NOTE_REQUIRED',
            message: 'Vui lòng nhập ghi chú lý do kế toán khi từ chối và hoàn số dư về ví đối tác.',
        };
    }

    return {
        ok: true,
        payload: {
            approve: params.approve,
            bankTransferRef,
            adminNote,
        },
    };
}

export function buildManualDispatchInput(params: {
    providerId: number;
    rawNote?: string;
}): ManualDispatchInput {
    return {
        providerId: params.providerId,
        note: params.rawNote?.trim() || undefined,
    };
}

export function buildAutoDispatchInput(params: {
    missionId?: number;
    rawNote?: string;
}): AutoDispatchInput {
    return {
        missionId: params.missionId,
        note: params.rawNote?.trim() || undefined,
    };
}

export function canAdminCancelMarketplaceOrder(status?: string | null, statusGroup?: string | null): boolean {
    if (!status) return false;
    const blockedStatuses = new Set(['IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'REJECTED', 'FAILED']);
    if (blockedStatuses.has(status)) return false;
    const blockedGroups = new Set(['IN_FLIGHT', 'DELIVERED', 'TO_REVIEW', 'CANCELLED']);
    if (statusGroup && blockedGroups.has(statusGroup)) return false;
    return true;
}

export function validateAdminOrderCancelReason(
    rawReason?: string,
): { ok: true; reason: string } | { ok: false; code: 'REASON_REQUIRED' } {
    const reason = rawReason?.trim() || '';
    if (!reason) {
        return {ok: false, code: 'REASON_REQUIRED'};
    }
    return {ok: true, reason};
}

export function canAdminCancelSubscription(status?: string | null): boolean {
    return status === 'ACTIVE' || status === 'PAUSED';
}
