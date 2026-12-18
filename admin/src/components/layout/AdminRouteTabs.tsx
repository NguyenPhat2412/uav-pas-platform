'use client';

export interface AdminRouteTab {
    href: string;
    label: string;
}

const TAB_GROUPS: readonly (readonly AdminRouteTab[])[] = [
    [
        {href: '/admin/dashboard', label: 'Tổng quan'},
        {href: '/admin/marketplace/stats', label: 'Thống kê sàn'},
        {href: '/admin/reports', label: 'Báo cáo'},
    ],
    [
        {href: '/admin/notifications', label: 'Hộp thư thông báo'},
        {href: '/admin/notifications/modules', label: 'Cấu hình module'},
    ],
    [
        {href: '/admin/airspace', label: 'Vùng không phận'},
        {href: '/admin/fleet-map', label: 'Bản đồ đội bay'},
        {href: '/admin/weather', label: 'Thời tiết bay'},
    ],
    [
        {href: '/admin/marketplace/providers', label: 'Duyệt đối tác'},
        {href: '/admin/marketplace/listings', label: 'Duyệt dịch vụ'},
    ],
    [
        {href: '/admin/marketplace/orders', label: 'Đơn hàng'},
        {href: '/admin/marketplace/dispatch', label: 'Giao đơn'},
        {href: '/admin/marketplace/projects', label: 'Dự án'},
    ],
    [
        {href: '/admin/billing/plans', label: 'Gói cước'},
        {href: '/admin/billing/quotas', label: 'Hạn mức'},
        {href: '/admin/billing/invoices', label: 'Hóa đơn'},
    ],
    [
        {href: '/admin/billing/transactions', label: 'Giao dịch'},
        {href: '/admin/billing/payouts', label: 'Giải ngân'},
        {href: '/admin/billing/outbox', label: 'Hàng đợi đối soát'},
    ],
    [
        {href: '/admin/training/customer', label: 'Khách hàng'},
        {href: '/admin/training/operations', label: 'Điều hành'},
        {href: '/admin/training/admin', label: 'Quản trị'},
    ],
    [
        {href: '/admin/mcp', label: 'Kết nối MCP (Claude)'},
        {href: '/admin/ai-router', label: 'AI Router'},
    ],
    [
        {href: '/admin/security/sessions', label: 'Phiên đăng nhập'},
        {href: '/admin/security/policy', label: 'Chính sách'},
        {href: '/admin/security/secrets', label: 'Khóa bí mật'},
        {href: '/admin/device-keys', label: 'Khóa thiết bị'},
    ],
    [
        {href: '/admin/alerts', label: 'Cảnh báo'},
        {href: '/admin/audit-logs', label: 'Nhật ký kiểm toán'},
    ],
    [
        {href: '/admin/settings', label: 'Hệ thống'},
        {href: '/admin/translations', label: 'Ngôn ngữ'},
        {href: '/admin/webhooks', label: 'Webhook'},
    ],
    [
        {href: '/admin/infrastructure', label: 'Tổng quan'},
        {href: '/admin/system-health', label: 'Sức khỏe'},
        {href: '/admin/infrastructure/storage', label: 'Lưu trữ'},
        {href: '/admin/infrastructure/email', label: 'Email'},
        {href: '/admin/infrastructure/database', label: 'Cơ sở dữ liệu'},
        {href: '/admin/infrastructure/backups', label: 'Sao lưu'},
        {href: '/admin/infrastructure/deployment', label: 'Triển khai'},
    ],
];

function normalizePath(pathname: string): string {
    return pathname.replace(/\/+$/, '') || '/';
}

function matchGroup(pathname: string): readonly AdminRouteTab[] | null {
    const clean = normalizePath(pathname);
    return TAB_GROUPS.find(group => group.some(item => item.href === clean)) ?? null;
}

/** Returns all consolidated sub-routes belonging to the sidebar hub at `href` (empty if standalone). */
export function getAdminRouteTabsForHref(href: string): readonly AdminRouteTab[] {
    return matchGroup(href) ?? [];
}

/** Returns the exact sub-route tab metadata for the active pathname, if it belongs to a tab group. */
export function findAdminRouteTab(pathname: string): AdminRouteTab | null {
    const clean = normalizePath(pathname);
    const group = matchGroup(clean);
    return group?.find(item => item.href === clean) ?? null;
}

/**
 * Legacy top horizontal tab bar — sub-routes are now integrated directly into the
 * Admin sidebar & collapsed icon rail flyout for a cleaner page header.
 */
export function AdminRouteTabs() {
    return null;
}
