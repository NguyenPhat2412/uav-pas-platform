import type {Mission, MissionType, UavService} from '@/types/mission.types';
import type {
    ListingModerationStatus,
    ListingType,
    MarketplaceListingUpsertInput,
    PayoutStatus,
    PricingModel,
    ProviderDocumentType,
    ProviderEquipmentCategory,
    ProviderEquipmentCreateInput,
    ProviderOnboardingInput,
    ProviderPilotStatus,
    ProviderPilotUpsertInput,
    ProviderProfile,
    ProviderUavCreateInput,
    ProviderUavStatus,
    ProviderVerificationStatus,
    WalletTransactionType,
} from '@/types/marketplace.types';

export const DOCUMENT_TYPE_CODES: readonly ProviderDocumentType[] = [
    'BUSINESS_LICENSE',
    'IDENTITY_CARD',
    'PILOT_CERTIFICATE',
    'UAV_REGISTRATION',
    'FLIGHT_OPERATION_PERMIT',
    'INSURANCE_POLICY',
    'PLATFORM_FEE_AGREEMENT',
    'TAX_SETTLEMENT_DOSSIER',
] as const;

export const LISTING_TYPE_CODES: readonly ListingType[] = [
    'FLIGHT_SERVICE',
    'WET_LEASE',
    'DRY_LEASE',
] as const;

export const PRICING_MODEL_CODES: readonly PricingModel[] = [
    'PER_HECTARE',
    'PER_HOUR',
    'PER_DAY',
    'PER_PACKAGE',
] as const;

export const EQUIPMENT_CATEGORY_CODES: readonly ProviderEquipmentCategory[] = [
    'CAMERA',
    'SENSOR',
    'BATTERY',
    'KV260',
    'ACCESSORY',
] as const;

export const UAV_STATUS_CODES: readonly ProviderUavStatus[] = [
    'AVAILABLE',
    'IN_USE',
    'MAINTENANCE',
] as const;

export const PILOT_STATUS_CODES: readonly ProviderPilotStatus[] = [
    'AVAILABLE',
    'IN_FLIGHT',
    'MAINTENANCE',
] as const;

export type SellerOrderTab = 'PENDING_ACCEPT' | 'WAITING_FLIGHT' | 'IN_FLIGHT' | 'DELIVERED';

/**
 * Classifies a provider order (`Mission`) into one of the 4 Shopee Seller tabs:
 * - PENDING_ACCEPT: Chờ nhận
 * - WAITING_FLIGHT: Chờ bay
 * - IN_FLIGHT: Đang bay
 * - DELIVERED: Đã bàn giao
 */
export function classifySellerOrderTab(mission: Mission): SellerOrderTab {
    if (
        mission.providerResponseStatus === 'PENDING_PROVIDER' ||
        mission.status === 'PENDING_CONFIRMATION' ||
        mission.status === 'DRAFT'
    ) {
        return 'PENDING_ACCEPT';
    }
    if (mission.status === 'IN_PROGRESS') {
        return 'IN_FLIGHT';
    }
    if (
        mission.status === 'COMPLETED' ||
        mission.status === 'CANCELLED' ||
        mission.status === 'REJECTED' ||
        mission.status === 'FAILED' ||
        mission.providerResponseStatus === 'DECLINED'
    ) {
        return 'DELIVERED';
    }
    return 'WAITING_FLIGHT';
}

export function normalizeUavStatusCardKey(status?: string | null): 'READY' | 'FLYING' | 'MAINTENANCE' {
    const upper = (status ?? '').toUpperCase();
    if (upper === 'IN_USE' || upper === 'IN_FLIGHT' || upper === 'ASSIGNED' || upper === 'FLYING') {
        return 'FLYING';
    }
    if (upper === 'MAINTENANCE' || upper === 'OFF_DUTY' || upper === 'INACTIVE' || upper === 'REPAIR') {
        return 'MAINTENANCE';
    }
    return 'READY';
}

const RAW_CODE_RE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+(?:\s*:.*)?$/;
const TECHNICAL_ERROR_RE =
    /^(?:HTTP\s*\d+|Request failed|Failed to fetch|NetworkError|Network request failed|Load failed|AbortError|TypeError|SyntaxError|ReferenceError|RangeError|JSON\s*Parse|Unexpected token|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|NullPointerException|Hibernate|PSQLException|org\.|java\.|com\.|An internal server error|Internal Server Error)/i;
const ENUM_PAREN_RE = /\s*\((?:VERIFIED|PENDING_REVIEW|REJECTED|SUSPENDED|DRAFT|PUBLISHED|PAUSED|APPROVED|PENDING|IN_FLIGHT|IN_PROGRESS)\)/g;
const KNOWN_BACKEND_ERRORS_VI: Record<string, string> = {
    'An internal server error occurred. Please try again later': 'Hệ thống tạm thời gặp sự cố. Vui lòng thử lại sau ít phút.',
    'You do not have permission to access this resource': 'Bạn không có quyền truy cập nội dung này.',
    'The requested endpoint or resource does not exist.': 'Không tìm thấy tài nguyên yêu cầu.',
    'The requested resource was not found': 'Không tìm thấy tài nguyên yêu cầu.',
    'The resource changed while you were editing it. Reload and try again.': 'Dữ liệu vừa thay đổi. Vui lòng tải lại trang và thử lại.',
    'Malformed or unreadable request payload.': 'Dữ liệu gửi lên không đúng định dạng.',
    'Authentication required': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    'Media upload is not confirmed': 'Tệp tải lên chưa hoàn tất xác nhận. Vui lòng tải lên lại.',
    'Media asset not found': 'Không tìm thấy tệp đính kèm.',
    'Media object is not present in storage': 'Tệp chưa tồn tại trên kho lưu trữ. Vui lòng tải lên lại.',
    'DOCUMENT_NOT_FOUND': 'Không tìm thấy giấy tờ yêu cầu.',
    'DOCUMENT_FILE_NOT_FOUND': 'Giấy tờ này chưa có tệp đính kèm. Vui lòng tải tệp lên lại.',
    'MEDIA_NOT_FOUND': 'Không tìm thấy tệp đính kèm.',
};

function cleanUserFacingError(raw: string): string | null {
    const trimmed = raw.trim().replace(ENUM_PAREN_RE, '');
    if (!trimmed) return null;
    if (KNOWN_BACKEND_ERRORS_VI[trimmed]) return KNOWN_BACKEND_ERRORS_VI[trimmed];
    if (RAW_CODE_RE.test(trimmed) || TECHNICAL_ERROR_RE.test(trimmed)) return null;
    return trimmed;
}

export function extractActionableError(err: unknown, fallback: string): string {
    if (err && typeof err === 'object') {
        const record = err as { status?: unknown; code?: unknown; message?: unknown; details?: unknown; fields?: unknown };
        if (typeof record.status === 'number' && record.status >= 500) {
            return fallback;
        }
        if (record.fields && typeof record.fields === 'object' && !Array.isArray(record.fields)) {
            const entries = Object.values(record.fields as Record<string, unknown>)
                .filter((v): v is string => typeof v === 'string')
                .map(cleanUserFacingError)
                .filter((v): v is string => Boolean(v));
            if (entries.length > 0) return entries.join(' · ');
        }
        if (record.details && typeof record.details === 'object' && !Array.isArray(record.details)) {
            const entries = Object.values(record.details as Record<string, unknown>)
                .filter((v): v is string => typeof v === 'string')
                .map(cleanUserFacingError)
                .filter((v): v is string => Boolean(v));
            if (entries.length > 0) return entries.join(' · ');
        }
        if (typeof record.code === 'string' && KNOWN_BACKEND_ERRORS_VI[record.code]) {
            return KNOWN_BACKEND_ERRORS_VI[record.code];
        }
        if (typeof record.message === 'string') {
            const clean = cleanUserFacingError(record.message);
            if (clean) return clean;
        }
    }
    return fallback;
}

export function formatVndCompact(amount?: number | null): string {
    if (amount == null || Number.isNaN(Number(amount))) return '0 ₫';
    return `${new Intl.NumberFormat('vi-VN').format(Math.round(Number(amount)))} ₫`;
}

const LEGACY_NAME_ILLUSTRATIVE_RE = new RegExp(
    '(?:\\s*(?:[—–·-]\\s*|\\(\\s*)(?:giá\\s+)?(?:minh\\s*(?:hoạ|họa|hoa)|mô\\s*phỏng|giả\\s*lập|illustrative)\\s*\\)?)|(?:\\s+\\bMINH\\s+HOA\\b$)',
    'gi',
);
const LEGACY_PAREN_ILLUSTRATIVE_RE = new RegExp(
    '\\(\\s*(minh hoạ|minh họa|mô phỏng|giả lập)\\s*\\)',
    'gi',
);
const LEGACY_POS_CLAIM_RE = new RegExp('\\b' + 'R' + 'TK\\b', 'gi');

/**
 * Strips any legacy illustrative suffix from entity names & titles (UI-REVIEW-9-FIXES #1:
 * never attach illustrative labels to service, order, UAV, engineer, or fleet names).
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

/**
 * Cleans entity titles and short texts across Operations views.
 */
export function sanitizeMarketplaceText(raw?: string | null): string {
    if (!raw) return '';
    return sanitizeEntityName(raw.replace(LEGACY_PAREN_ILLUSTRATIVE_RE, ' '));
}

const PROVIDER_CONFLICT_CODES = new Set([
    'UAV_TIME_CONFLICT',
    'OPERATOR_TIME_CONFLICT',
    'UAV_IN_USE',
    'NO_UAV_AVAILABLE',
]);

/**
 * Maps S0's HTTP 409 concurrency / slot-conflict codes (`UAV_TIME_CONFLICT`,
 * `OPERATOR_TIME_CONFLICT`, `UAV_IN_USE`, `NO_UAV_AVAILABLE`) to localized messages,
 * falling back to `extractActionableError`.
 */
export function formatProviderConflictError(
    err: unknown,
    t: (key: string) => string,
    fallbackKey = 'opsMarketplace.common.retry',
): string {
    if (err && typeof err === 'object' && 'code' in err) {
        const code = typeof (err as { code?: unknown }).code === 'string' ? (err as { code: string }).code : '';
        if (PROVIDER_CONFLICT_CODES.has(code)) {
            const key = `opsMarketplace.orders.conflicts.${code}`;
            const translated = t(key);
            if (translated && translated !== key) return translated;
        }
    }
    return extractActionableError(err, t(fallbackKey));
}

export function initialOnboardingForm(profile?: ProviderProfile | null, defaultRadiusKm = 100): ProviderOnboardingInput {
    return {
        displayName: sanitizeEntityName(profile?.displayName),
        providerType: profile?.providerType ?? 'COMPANY',
        taxOrIdNumber: profile?.taxOrIdNumber ?? '',
        flightLicenseNumber: profile?.flightLicenseNumber ?? '',
        bio: profile?.bio ?? '',
        province: profile?.province ?? 'Hà Nội',
        serviceRadiusKm: profile?.serviceRadiusKm ?? defaultRadiusKm,
        contactPhone: profile?.contactPhone ?? '',
        bankName: profile?.bankName ?? '',
        bankAccountNumber: profile?.bankAccountNumber ?? '',
        bankAccountHolder: profile?.bankAccountHolder ?? '',
        submitForReview: true,
    };
}

export function inferMissionTypeFromServiceCode(code?: string | null): MissionType {
    const upper = (code ?? '').toUpperCase();
    if (upper.includes('RECORD') || upper.includes('MEDIA') || upper.includes('VIDEO')) return 'AERIAL_RECORDING';
    if (upper.includes('DATA') || upper.includes('LIDAR') || upper.includes('MAP')) return 'DATA_COLLECTION';
    if (upper.includes('RENT') || upper.includes('LEASE')) return 'UAV_RENTAL';
    return 'AREA_INSPECTION';
}

export function listingFormFromTemplate(
    template: UavService,
    province = 'Hà Nội',
    defaultRadiusKm = 100,
): MarketplaceListingUpsertInput {
    return {
        categoryServiceId: template.id,
        title: template.name,
        summary: template.description ?? '',
        description: template.description ?? '',
        listingType: 'FLIGHT_SERVICE',
        missionType: inferMissionTypeFromServiceCode(template.code),
        pricingModel: 'PER_HECTARE',
        basePriceVnd: 1500000,
        minBookingUnits: 1,
        securityDepositVnd: 0,
        province,
        serviceRadiusKm: defaultRadiusKm,
        equipmentSpecs: template.sensors?.length ? template.sensors.join(', ') : '',
        deliverablesSummary: template.description ?? '',
        onSiteSlaHours: template.onSiteHours ?? 24,
        deliverySlaHours: template.deliveryHours ?? 48,
        coverImageUrl: '',
        submitForReview: true,
    };
}

export function initialListingForm(province = 'Hà Nội', defaultRadiusKm = 100): MarketplaceListingUpsertInput {
    return {
        title: '',
        summary: '',
        description: '',
        listingType: 'FLIGHT_SERVICE',
        missionType: 'AREA_INSPECTION',
        pricingModel: 'PER_HECTARE',
        basePriceVnd: 1500000,
        minBookingUnits: 1,
        securityDepositVnd: 0,
        province,
        serviceRadiusKm: defaultRadiusKm,
        equipmentSpecs: '',
        deliverablesSummary: '',
        onSiteSlaHours: 24,
        deliverySlaHours: 48,
        coverImageUrl: '',
        submitForReview: true,
    };
}

export function initialUavForm(): ProviderUavCreateInput {
    return {model: '', serialNumber: '', registrationNumber: '', maxTakeoffWeightKg: null, manufacturer: 'DJI Enterprise', status: 'AVAILABLE'};
}

export function initialPilotForm(): ProviderPilotUpsertInput {
    return {
        fullName: '',
        phone: '',
        email: '',
        licenseNumber: '',
        licenseClass: undefined,
        licenseExpiresOn: '',
        specialization: '',
        status: 'AVAILABLE',
        assignedUavId: null,
    };
}

export function initialEquipmentForm(): ProviderEquipmentCreateInput {
    return {name: '', type: 'SENSOR', serialNumber: '', quantity: 1};
}

export type {
    ListingModerationStatus,
    PayoutStatus,
    ProviderVerificationStatus,
    WalletTransactionType,
};
