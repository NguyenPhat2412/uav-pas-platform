import type {
    EscrowStatus,
    ListingModerationStatus,
    ListingSortOption,
    ListingType,
    MarketplaceListingUpsertInput,
    MissionBidCreateInput,
    PayoutStatus,
    PricingModel,
    ProviderDocumentType,
    ProviderEquipmentCategory,
    ProviderEquipmentCreateInput,
    ProviderOnboardingInput,
    ProviderOrderStatus,
    ProviderProfile,
    ProviderUavCreateInput,
    ProviderVerificationStatus,
    WalletTransactionType,
} from '@/types/marketplace.types';

export const LISTING_SORT_OPTIONS: { value: ListingSortOption; label: string }[] = [
    {value: 'featured', label: 'Đề xuất & Nổi bật'},
    {value: 'rating', label: 'Đánh giá cao nhất'},
    {value: 'price_asc', label: 'Đơn giá thấp → cao'},
    {value: 'price_desc', label: 'Đơn giá cao → thấp'},
];

export const LISTING_TYPE_OPTIONS: { value: ListingType; label: string; hint: string }[] = [
    {
        value: 'FLIGHT_SERVICE',
        label: 'Dịch vụ bay trọn gói',
        hint: 'Đối tác thực hiện bay khảo sát / quay chụp và bàn giao dữ liệu hoàn chỉnh.',
    },
    {
        value: 'WET_LEASE',
        label: 'Thuê UAV kèm phi công',
        hint: 'Thuê tổ máy bay + phi công điều khiển theo ca/giờ hoặc theo ngày tại hiện trường.',
    },
    {
        value: 'DRY_LEASE',
        label: 'Thuê thiết bị tự vận hành',
        hint: 'Thuê thân máy bay UAV, pin hoặc cảm biến chuyên dụng kèm tiền cọc thiết bị.',
    },
];

export const PRICING_MODEL_OPTIONS: { value: PricingModel; label: string; unitShort: string }[] = [
    {value: 'PER_HOUR', label: 'Theo giờ bay', unitShort: 'giờ'},
    {value: 'PER_HECTARE', label: 'Theo diện tích (ha)', unitShort: 'ha'},
    {value: 'PER_DAY', label: 'Theo ngày thuê', unitShort: 'ngày'},
    {value: 'PER_PACKAGE', label: 'Trọn gói nhiệm vụ', unitShort: 'gói'},
];

export const DOCUMENT_TYPE_OPTIONS: { value: ProviderDocumentType; label: string }[] = [
    {value: 'BUSINESS_LICENSE', label: 'Giấy chứng nhận đăng ký doanh nghiệp / Hộ kinh doanh'},
    {value: 'IDENTITY_CARD', label: 'CCCD / Hộ chiếu người đại diện pháp luật'},
    {value: 'PILOT_CERTIFICATE', label: 'Chứng chỉ điều khiển UAV / Năng định tổ lái'},
    {value: 'UAV_REGISTRATION', label: 'Hồ sơ đăng ký tàu bay & Serial thiết bị'},
    {value: 'FLIGHT_OPERATION_PERMIT', label: 'Văn bản chấp thuận khai thác / Phép bay chuyên ngành'},
    {value: 'INSURANCE_POLICY', label: 'Chứng nhận bảo hiểm trách nhiệm dân sự bay'},
    {value: 'PLATFORM_FEE_AGREEMENT', label: 'Bản xác nhận Phụ lục Biểu phí & Quy chế đối soát dịch vụ'},
    {value: 'TAX_SETTLEMENT_DOSSIER', label: 'Hồ sơ đăng ký mã số thuế & Tài khoản nhận đối soát'},
];

export const EQUIPMENT_CATEGORY_OPTIONS: { value: ProviderEquipmentCategory; label: string }[] = [
    {value: 'CAMERA', label: 'Camera quang học / Gimbal'},
    {value: 'SENSOR', label: 'Cảm biến LiDAR / Đa phổ / Nhiệt'},
    {value: 'BATTERY', label: 'Pin thông minh & Trạm sạc'},
    {value: 'KV260', label: 'Bộ xử lý biên KV260'},
    {value: 'ACCESSORY', label: 'Phụ kiện định vị / Trạm gốc GNSS'},
];

export function listingTypeLabel(type?: ListingType | null): string {
    return LISTING_TYPE_OPTIONS.find(item => item.value === type)?.label ?? 'Dịch vụ UAV';
}

export function pricingUnitLabel(model?: PricingModel | null): string {
    return PRICING_MODEL_OPTIONS.find(item => item.value === model)?.unitShort ?? 'đơn vị';
}

export function pricingModelLabel(model?: PricingModel | null): string {
    return PRICING_MODEL_OPTIONS.find(item => item.value === model)?.label ?? 'Theo đơn vị';
}

export function verificationStatusLabel(status?: ProviderVerificationStatus | null): string {
    switch (status) {
        case 'VERIFIED':
            return 'Đã xác minh đối tác';
        case 'PENDING_REVIEW':
            return 'Đang chờ duyệt';
        case 'REJECTED':
            return 'Cần bổ sung hồ sơ';
        case 'SUSPENDED':
            return 'Tạm ngưng hoạt động';
        default:
            return 'Bản nháp hồ sơ';
    }
}

export function bidStatusLabel(status?: string | null): string {
    switch (status) {
        case 'ACCEPTED':
            return 'Đã chọn giao việc';
        case 'REJECTED':
            return 'Không được chọn';
        case 'WITHDRAWN':
            return 'Đã rút đề xuất';
        default:
            return 'Đang chờ xem xét';
    }
}

export function moderationStatusLabel(status?: ListingModerationStatus | null): string {
    switch (status) {
        case 'PUBLISHED':
            return 'Đang hiển thị trên sàn';
        case 'PENDING_REVIEW':
            return 'Chờ quản trị duyệt';
        case 'PAUSED':
            return 'Đang tạm ẩn';
        case 'REJECTED':
            return 'Từ chối duyệt';
        default:
            return 'Bản nháp';
    }
}

export function providerOrderStatusLabel(status?: ProviderOrderStatus | null): string {
    switch (status) {
        case 'OPEN_RFQ':
            return 'Đang mở nhận báo giá (RFQ)';
        case 'PENDING_PROVIDER':
            return 'Chờ đối tác phản hồi';
        case 'ACCEPTED':
            return 'Đối tác đã nhận đơn';
        case 'DECLINED':
            return 'Đối tác từ chối';
        default:
            return 'Điều phối tiêu chuẩn';
    }
}

export function walletTxLabel(type: WalletTransactionType): string {
    switch (type) {
        case 'ESCROW_HOLD':
            return 'Khách nạp tiền ký quỹ';
        case 'ESCROW_RELEASE':
            return 'Giải phóng doanh thu sau nghiệm thu';
        case 'PAYOUT_REQUEST':
            return 'Tạo lệnh rút tiền về ngân hàng';
        case 'PAYOUT_COMPLETED':
            return 'Đã chuyển khoản giải ngân';
        case 'PAYOUT_REJECTED':
            return 'Hoàn số dư do từ chối lệnh rút';
        case 'ESCROW_REFUND':
            return 'Hoàn tiền ký quỹ cho khách';
    }
}

export function payoutStatusLabel(status: PayoutStatus): string {
    switch (status) {
        case 'PAID':
            return 'Đã giải ngân';
        case 'REJECTED':
            return 'Từ chối (Đã hoàn ví)';
        default:
            return 'Chờ kế toán duyệt';
    }
}

export function escrowStatusLabel(status?: EscrowStatus | null): string {
    switch (status) {
        case 'UNFUNDED':
            return 'Chờ nạp Ký quỹ VietQR';
        case 'HELD':
            return 'Đang giữ Ký quỹ an toàn';
        case 'DISPUTED':
            return 'Đang khóa Ký quỹ chờ bổ sung bàn giao';
        case 'RELEASED':
            return 'Đã giải ngân sau nghiệm thu';
        case 'REFUNDED':
            return 'Đã hủy / Hoàn Ký quỹ';
        default:
            return 'Chưa phát hành Ký quỹ';
    }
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
        const record = err as { status?: unknown; code?: unknown; message?: unknown; fields?: unknown; details?: unknown };
        if (typeof record.status === 'number' && record.status >= 500) {
            return fallback;
        }
        const fieldMap =
            record.fields && typeof record.fields === 'object' && !Array.isArray(record.fields)
                ? record.fields
                : record.details && typeof record.details === 'object' && !Array.isArray(record.details)
                    ? record.details
                    : null;
        if (fieldMap) {
            const entries = Object.values(fieldMap as Record<string, unknown>)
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
    if (amount == null || Number.isNaN(Number(amount))) return 'Liên hệ';
    return `${new Intl.NumberFormat('vi-VN').format(Math.round(Number(amount)))} ₫`;
}

export function estimateBookingSubtotal(basePriceVnd: number, units: number, minUnits = 1): number {
    const effectiveUnits = Math.max(Number.isFinite(units) ? units : minUnits, minUnits, 0.5);
    return Math.round(basePriceVnd * effectiveUnits);
}

export function initialOnboardingForm(profile?: ProviderProfile | null, defaultRadiusKm = 100): ProviderOnboardingInput {
    return {
        displayName: profile?.displayName ?? '',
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
        submitForReview: true,
    };
}

export function initialUavForm(): ProviderUavCreateInput {
    return {model: '', serialNumber: '', registrationNumber: '', maxTakeoffWeightKg: null, manufacturer: 'DJI Enterprise'};
}

export function initialEquipmentForm(): ProviderEquipmentCreateInput {
    return {name: '', type: 'SENSOR', serialNumber: '', quantity: 1};
}

export function initialBidForm(): MissionBidCreateInput {
    return {
        proposedPriceVnd: 2500000,
        estimatedDeliveryHours: 24,
        proposedUavModel: '',
        proposalNote: '',
    };
}
