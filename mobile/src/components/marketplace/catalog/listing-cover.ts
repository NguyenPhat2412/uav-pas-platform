import type {ImageSourcePropType} from 'react-native';
import {
    Award,
    Camera,
    Map,
    Package,
    Plane,
    Sparkles,
    Zap,
    type LucideIcon,
} from 'lucide-react-native';
import {getApiBaseUrl} from '@/config/env';
import {
    iconNameForMissionType,
    type ServiceCategoryIconName,
} from '@/shared/lib/marketplace/service-categories';
import type {MarketplaceListing} from '@/shared/types/marketplace.types';

export const LISTING_CATEGORY_ICONS: Record<ServiceCategoryIconName, LucideIcon> = {
    Sparkles,
    Map,
    Zap,
    Camera,
    Plane,
    Award,
    Package,
};

export function resolveListingCategoryIconName(
    item: Pick<MarketplaceListing, 'listingType' | 'missionType'>,
): ServiceCategoryIconName {
    if (item.listingType === 'WET_LEASE') return 'Award';
    if (item.listingType === 'DRY_LEASE') return 'Package';
    return iconNameForMissionType(item.missionType);
}

const IMG_BRIDGE = require('../../../../assets/services/service-bridge-inspection.webp') as ImageSourcePropType;
const IMG_URBAN_3D = require('../../../../assets/services/service-urban-3d-model.webp') as ImageSourcePropType;
const IMG_CONSTRUCT = require('../../../../assets/services/service-construction-4k.webp') as ImageSourcePropType;
const IMG_ORTHO_2D = require('../../../../assets/services/service-ortho-2d-map.webp') as ImageSourcePropType;
const IMG_MULTISPEC = require('../../../../assets/services/service-crop-multispectral.webp') as ImageSourcePropType;
const IMG_SOLAR = require('../../../../assets/services/service-solar-thermal.webp') as ImageSourcePropType;
const IMG_AGRI_SPRAY = require('../../../../assets/services/service-agri-spraying.webp') as ImageSourcePropType;
const IMG_WET_LEASE = require('../../../../assets/services/service-wet-lease-crew.webp') as ImageSourcePropType;
const IMG_DRY_LEASE = require('../../../../assets/services/service-dry-lease-hardware.webp') as ImageSourcePropType;
const IMG_HERO_1 = require('../../../../assets/hero/uav-hero-1.webp') as ImageSourcePropType;
const IMG_HERO_2 = require('../../../../assets/hero/uav-hero-2.webp') as ImageSourcePropType;
const IMG_HERO_3 = require('../../../../assets/hero/uav-hero-3.webp') as ImageSourcePropType;

const BUNDLED_COVERS: readonly [string, ImageSourcePropType][] = [
    ['service-bridge-inspection', IMG_BRIDGE],
    ['service-urban-3d-model', IMG_URBAN_3D],
    ['service-construction-4k', IMG_CONSTRUCT],
    ['service-ortho-2d-map', IMG_ORTHO_2D],
    ['service-crop-multispectral', IMG_MULTISPEC],
    ['service-solar-thermal', IMG_SOLAR],
    ['service-agri-spraying', IMG_AGRI_SPRAY],
    ['service-wet-lease-crew', IMG_WET_LEASE],
    ['service-dry-lease-hardware', IMG_DRY_LEASE],
    ['aerial-inspection-grid', IMG_SOLAR],
    ['aerial-recording-cinema', IMG_CONSTRUCT],
    ['uav-rental-fleet', IMG_WET_LEASE],
    ['infra-3d-survey', IMG_URBAN_3D],
    ['edge-ai-kv260-tracking', IMG_MULTISPEC],
    ['sar-emergency-response', IMG_BRIDGE],
    ['step-05-data-handover', IMG_ORTHO_2D],
    ['uav-hero-1', IMG_HERO_1],
    ['uav-hero-2', IMG_HERO_2],
    ['uav-hero-3', IMG_HERO_3],
];

const BLOCKED_LOGO_COVER_RE =
    /usgs|plum-island|yosemite|data-collection-corridor|managed-ops-command|step-01-select-service/i;

/**
 * Resolves a Flight Service cover image (UI-GUIDE §4 & UI-REVIEW-9-FIXES #2):
 * - `coverImageUrl == null` or blocked third-party logo asset -> returns `null` so the card
 *   renders a clean `primaryLight` frame + category Lucide icon instead of duplicating photos.
 * - Relative `/images/...` path -> maps to dedicated logo-free bundled WebP asset.
 * - Remote R2 / signed gateway URL (`http://` or `https://`) -> returns `{uri}`.
 */
export function resolveListingCoverSource(
    item: Pick<MarketplaceListing, 'coverImageUrl' | 'missionType'>,
): ImageSourcePropType | null {
    const raw = item.coverImageUrl?.trim();
    if (!raw || BLOCKED_LOGO_COVER_RE.test(raw)) {
        return null;
    }
    for (const [token, asset] of BUNDLED_COVERS) {
        if (raw.includes(token)) return asset;
    }
    if (raw.startsWith('/api/')) {
        return {uri: `${getApiBaseUrl()}${raw}`};
    }
    if (/^https?:\/\//i.test(raw)) {
        return {uri: raw};
    }
    return null;
}

/** Resolves a 3-photo Shopee-style gallery for Listing Detail based on primary cover & mission domain. */
export function resolveListingGallerySources(
    item: Pick<MarketplaceListing, 'coverImageUrl' | 'missionType' | 'listingType'>,
): ImageSourcePropType[] {
    const primary = resolveListingCoverSource(item);
    const extrasByType: Record<string, ImageSourcePropType[]> = {
        AREA_INSPECTION: [IMG_HERO_3, IMG_WET_LEASE],
        DATA_COLLECTION: [IMG_HERO_1, IMG_HERO_2],
        AERIAL_RECORDING: [IMG_HERO_1, IMG_URBAN_3D],
        UAV_RENTAL: [IMG_WET_LEASE, IMG_DRY_LEASE, IMG_HERO_1],
    };
    const candidates = [
        ...(primary ? [primary] : []),
        ...(extrasByType[item.missionType] ?? [IMG_HERO_1, IMG_WET_LEASE]),
    ];
    const unique: ImageSourcePropType[] = [];
    for (const src of candidates) {
        if (!unique.includes(src)) unique.push(src);
        if (unique.length === 3) break;
    }
    return unique;
}

/** Resolves a domain-matched editorial thumbnail for Customer Project cards. */
export function resolveProjectCoverSource(name: string, province?: string | null): ImageSourcePropType {
    const text = `${name} ${province ?? ''}`.toLowerCase();
    if (/nông nghiệp|lúa|cây|cần thơ|ruộng|phun/.test(text)) return IMG_AGRI_SPRAY;
    if (/điện mặt trời|áp mái|solar|nhiệt|nhà máy/.test(text)) return IMG_SOLAR;
    if (/cầu|tháp|đường dây|hạ tầng/.test(text)) return IMG_BRIDGE;
    if (/công trình|xây dựng|tiến độ/.test(text)) return IMG_CONSTRUCT;
    if (/bản đồ|địa chính|khu đất/.test(text)) return IMG_ORTHO_2D;
    return IMG_URBAN_3D;
}
