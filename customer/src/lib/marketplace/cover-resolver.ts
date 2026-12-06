import {cdnAsset} from '@/lib/cdn';

/**
 * Resolves a matching commercial UAV cover photo from `/images/services/`
 * for projects and mission orders — synchronized 1-to-1 with Mobile v2.
 */
export function resolveEntityCoverImage(title?: string | null, hint?: string | null): string {
    const text = `${title ?? ''} ${hint ?? ''}`.toLowerCase();
    if (/nông nghiệp|phun|cây trồng|lúa|cần thơ|agri|spray/.test(text)) {
        return cdnAsset(
            /đa phổ|multispectral|sức khoẻ|sức khỏe/.test(text)
                ? '/images/services/service-crop-multispectral.webp'
                : '/images/services/service-agri-spraying.webp',
        );
    }
    if (/mặt trời|nhiệt|solar|thermal|bình dương/.test(text)) {
        return cdnAsset('/images/services/service-solar-thermal.webp');
    }
    if (/cầu|cảng|tháp|hạ tầng|bridge/.test(text)) {
        return cdnAsset('/images/services/service-bridge-inspection.webp');
    }
    if (/3d|đô thị|quy hoạch|sinh thái|nam sài gòn|urban/.test(text)) {
        return cdnAsset('/images/services/service-urban-3d-model.webp');
    }
    if (/2d|trực giao|bản đồ|ortho/.test(text)) {
        return cdnAsset('/images/services/service-ortho-2d-map.webp');
    }
    if (/4k|tiến độ|công trình|ghi hình|recording/.test(text)) {
        return cdnAsset('/images/services/service-construction-4k.webp');
    }
    if (/tổ lái|wet/.test(text)) {
        return cdnAsset('/images/services/service-wet-lease-crew.webp');
    }
    if (/thuê|thiết bị|dry/.test(text)) {
        return cdnAsset('/images/services/service-dry-lease-hardware.webp');
    }
    return cdnAsset('/images/services/service-urban-3d-model.webp');
}
