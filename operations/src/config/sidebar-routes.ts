import {
    Activity,
    BarChart3,
    Bell,
    Boxes,
    CirclePlus,
    ClipboardList,
    CloudSun,
    CreditCard,
    Crosshair,
    FileKey2,
    FolderKanban,
    FolderOpen,
    Gamepad2,
    GraduationCap,
    Inbox,
    LayoutDashboard,
    MapPinned,
    MessagesSquare,
    Package,
    PlaneTakeoff,
    ReceiptText,
    Router,
    Server,
    Settings,
    ShieldAlert,
    ShieldCheck,
    Siren,
    Store,
    User,
    Users,
    Wrench,
} from 'lucide-react';
import {activeDestination} from '@/lib/navigation';
import type {
    AdminNavGroup,
    CustomerNavBadge,
    CustomerNavGroup,
    OperationsNavGroup,
    SidebarRouteItem,
} from '@/types/ui';

export type {
    AdminNavGroup,
    CustomerNavBadge,
    CustomerNavGroup,
    OperationsNavGroup,
    SidebarRouteItem,
};

/**
 * Cấu hình tập trung toàn bộ đường dẫn (routes) hiển thị trên thanh Sidebar của 3 cổng:
 * 1. Admin Portal (`ADMIN_SIDEBAR_GROUPS`, `ADMIN_SIDEBAR_ROUTES`)
 * 2. Operations Portal (`OPERATIONS_SIDEBAR_GROUPS`, `OPERATIONS_SIDEBAR_ROUTES`)
 * 3. Customer Portal (`CUSTOMER_SIDEBAR_GROUPS`, `CUSTOMER_SIDEBAR_ROUTES`)
 *
 * Bạn chỉ cần thêm / sửa / sắp xếp các mục tại file này để quản lý toàn bộ Sidebar.
 */

// ============================================================================
// 1. ADMIN PORTAL SIDEBAR ROUTES (7 Nhóm Chuyên biệt)
// ============================================================================
// The admin sidebar lists admin pages only; customer and operations pages are reached through
// the portal switcher, so each portal keeps its own navigation.
export const ADMIN_SIDEBAR_GROUPS: readonly AdminNavGroup[] = [
    'overview',
    'commerce',
    'access',
    'training',
    'intelligence',
    'security',
    'system',
    'infrastructure',
] as const;

/**
 * Flat 2-level Admin sidebar: every former 3rd-level sub-page is now reachable via
 * top horizontal route tabs (`AdminRouteTabs`) while keeping all legacy URLs in `aliases`.
 */
export const ADMIN_SIDEBAR_ROUTES: SidebarRouteItem<AdminNavGroup>[] = [
    // 1. Nhóm: Tổng quan (overview — 4 mục)
    {
        href: '/admin/dashboard',
        key: 'dashboard',
        group: 'overview',
        icon: LayoutDashboard,
        permission: 'DASHBOARD_VIEW',
        aliases: ['/admin/reports', '/admin/marketplace/stats'],
    },
    {
        href: '/admin/support',
        key: 'supportInbox',
        defaultLabel: 'Tin nhắn hỗ trợ',
        group: 'overview',
        icon: MessagesSquare,
        permission: 'SUPPORT_MANAGE',
    },
    {
        href: '/admin/notifications',
        key: 'notifications',
        group: 'overview',
        icon: Inbox,
        permission: 'DASHBOARD_VIEW',
        aliases: ['/admin/notifications/modules'],
    },
    {
        href: '/admin/airspace',
        key: 'airspace',
        defaultLabel: 'Vùng không phận',
        group: 'overview',
        icon: ShieldAlert,
        permission: 'USER_MANAGE',
        aliases: ['/admin/fleet-map', '/admin/weather'],
    },

    // 2. Nhóm: Dịch vụ & Tài chính (commerce — 5 mục)
    {
        href: '/admin/services',
        key: 'services',
        group: 'commerce',
        icon: Package,
        permission: 'MISSION_CONFIRM',
    },
    {
        href: '/admin/marketplace/providers',
        key: 'marketplaceProviders',
        defaultLabel: 'Đối tác & Dịch vụ',
        group: 'commerce',
        icon: Store,
        permission: 'MARKETPLACE_MODERATE',
        aliases: ['/admin/marketplace/listings'],
    },
    {
        href: '/admin/marketplace/orders',
        key: 'marketplaceProjects',
        defaultLabel: 'Đơn hàng & Dự án',
        group: 'commerce',
        icon: FolderKanban,
        permission: 'MARKETPLACE_MODERATE',
        aliases: ['/admin/marketplace/dispatch', '/admin/marketplace/projects'],
    },
    {
        href: '/admin/billing/plans',
        key: 'billingPlans',
        defaultLabel: 'Gói cước & Hóa đơn',
        group: 'commerce',
        icon: CreditCard,
        permission: 'USER_MANAGE',
        aliases: ['/admin/billing', '/admin/billing/quotas', '/admin/billing/invoices'],
    },
    {
        href: '/admin/billing/transactions',
        key: 'billingTransactions',
        defaultLabel: 'Đối soát & Giải ngân',
        group: 'commerce',
        icon: ReceiptText,
        permission: 'USER_MANAGE',
        aliases: ['/admin/billing/payouts', '/admin/marketplace/payouts', '/admin/billing/outbox'],
    },

    // 3. Nhóm: Người dùng & Phân quyền (access — 2 mục)
    {
        href: '/admin/users',
        key: 'users',
        group: 'access',
        icon: Users,
        permission: 'USER_VIEW',
    },
    {
        href: '/admin/access-control',
        key: 'accessControl',
        group: 'access',
        icon: ShieldCheck,
        permission: 'USER_PERMISSION_MANAGE',
        aliases: [
            '/admin/access-control/role-templates',
            '/admin/access-control/role-matrix',
            '/admin/access-control/permissions',
            '/admin/role-templates',
            '/admin/role-matrix',
            '/admin/permissions',
        ],
    },

    // 4. Nhóm: Đào tạo (training — 1 mục, 3 tab đối tượng)
    {
        href: '/admin/training/customer',
        key: 'trainingCustomer',
        defaultLabel: 'Đào tạo & SOP',
        group: 'training',
        icon: GraduationCap,
        aliases: ['/admin/training/operations', '/admin/training/admin', '/admin/training'],
    },

    // 5. Nhóm: Trợ lý AI (intelligence — 1 mục, 2 tab Cấu hình / Hội thoại)
    {
        href: '/admin/ai-router',
        key: 'aiRouter',
        group: 'intelligence',
        icon: Router,
        permission: 'USER_PERMISSION_MANAGE',
        aliases: ['/admin/ai-router/conversations'],
    },

    // 6. Nhóm: Bảo mật (security — 1 mục, 4 tab)
    {
        href: '/admin/security/sessions',
        key: 'securitySessions',
        defaultLabel: 'Bảo mật',
        group: 'security',
        icon: ShieldCheck,
        permission: 'USER_PERMISSION_MANAGE',
        aliases: ['/admin/security', '/admin/security/policy', '/admin/security/secrets', '/admin/device-keys'],
    },

    // 7. Nhóm: Hệ thống (system — 2 mục)
    {
        href: '/admin/alerts',
        key: 'alerts',
        defaultLabel: 'Cảnh báo & Nhật ký',
        group: 'system',
        icon: Siren,
        permission: 'DASHBOARD_VIEW',
        aliases: ['/admin/audit-logs'],
    },
    {
        href: '/admin/settings',
        key: 'settings',
        group: 'system',
        icon: Settings,
        permission: 'USER_MANAGE',
        aliases: ['/admin/translations', '/admin/webhooks'],
    },

    // 8. Nhóm: Hạ tầng (infrastructure — 2 mục)
    {
        href: '/admin/infrastructure',
        key: 'infrastructure',
        group: 'infrastructure',
        icon: Server,
        permission: 'USER_PERMISSION_MANAGE',
        aliases: [
            '/admin/system-health',
            '/admin/infrastructure/deployment',
            '/admin/infrastructure/backups',
            '/admin/infrastructure/storage',
            '/admin/infrastructure/database',
            '/admin/infrastructure/email',
        ],
    },
    {
        href: '/admin/files',
        key: 'files',
        group: 'infrastructure',
        icon: FolderOpen,
        permission: 'USER_PERMISSION_MANAGE',
    },
];

// ============================================================================
// 2. OPERATIONS PORTAL SIDEBAR ROUTES
// ============================================================================
export const OPERATIONS_SIDEBAR_GROUPS: readonly OperationsNavGroup[] = [
    'command',
    'missions',
    'assets',
    'monitoring',
] as const;

export const OPERATIONS_SIDEBAR_ROUTES: SidebarRouteItem<OperationsNavGroup>[] = [
    // Nhóm: Điều hành & Giám sát (command)
    {
        href: '/operations/overview',
        key: 'overview',
        group: 'command',
        icon: LayoutDashboard,
    },
    {
        href: '/operations/provider/onboarding',
        key: 'providerOnboarding',
        defaultLabel: 'Đăng ký đối tác',
        group: 'command',
        icon: ShieldCheck,
    },
    {
        href: '/operations/provider/wallet',
        key: 'providerWallet',
        defaultLabel: 'Ví đối soát',
        group: 'command',
        icon: CreditCard,
    },
    {
        href: '/operations/sar-cockpit',
        key: 'sar',
        group: 'command',
        icon: Crosshair,
        permission: 'MISSION_VIEW',
        aliases: ['/operations/flight-ops'],
        requiredPlan: 'PRO',
    },
    {
        href: '/operations/simulation',
        key: 'simulation',
        group: 'command',
        icon: Gamepad2,
        permission: 'UAV_VIEW',
        requiredPlan: 'PRO',
    },
    {
        href: '/operations/weather',
        key: 'weather',
        group: 'command',
        icon: CloudSun,
        permission: 'MISSION_VIEW',
    },

    // Nhóm: Điều phối nhiệm vụ (missions)
    {
        href: '/operations/provider/orders',
        key: 'providerOrders',
        defaultLabel: 'Đơn được giao',
        group: 'missions',
        icon: Package,
    },
    {
        href: '/operations/dispatch/missions',
        key: 'dispatchMissions',
        group: 'missions',
        icon: Activity,
        permission: 'MISSION_VIEW_ALL',
        aliases: ['/operations/missions/dispatch', '/operations/admin/missions'],
    },
    {
        href: '/operations/assigned-missions',
        key: 'assignedMissions',
        group: 'missions',
        icon: ClipboardList,
        permission: 'MISSION_VIEW',
        aliases: ['/operations/missions/assigned', '/operations/operator/missions'],
    },

    // Nhóm: Trạm & Đội bay (assets)
    {
        href: '/operations/provider/fleet',
        key: 'providerFleet',
        defaultLabel: 'Đội UAV đối tác',
        group: 'assets',
        icon: PlaneTakeoff,
    },
    {
        href: '/operations/provider/pilots',
        key: 'providerPilots',
        defaultLabel: 'Kỹ sư điều khiển',
        group: 'assets',
        icon: Users,
    },
    {
        href: '/operations/provider/listings',
        key: 'providerListings',
        defaultLabel: 'Dịch vụ của tôi',
        group: 'assets',
        icon: Boxes,
    },
    {
        href: '/operations/stations',
        key: 'stations',
        group: 'assets',
        icon: MapPinned,
        permission: 'STATION_VIEW',
    },
    {
        href: '/operations/uavs',
        key: 'uavs',
        group: 'assets',
        icon: PlaneTakeoff,
        permission: 'UAV_VIEW',
    },
    {
        href: '/operations/maintenance',
        key: 'maintenance',
        group: 'assets',
        icon: Wrench,
        permission: 'UAV_MAINTENANCE_VIEW',
    },
    {
        href: '/operations/inventory',
        key: 'inventory',
        group: 'assets',
        icon: Boxes,
        permission: 'INVENTORY_VIEW',
    },

    // Nhóm: Giám sát & Nhật ký (monitoring)
    {
        href: '/operations/media',
        key: 'media',
        group: 'monitoring',
        icon: FileKey2,
        permission: 'MEDIA_VIEW',
    },
    {
        href: '/operations/notifications',
        key: 'notifications',
        group: 'monitoring',
        icon: Bell,
    },
    {
        href: '/operations/audit',
        key: 'audit',
        group: 'monitoring',
        icon: Activity,
        permission: 'AUDIT_VIEW',
    },
    {
        href: '/operations/training',
        key: 'training',
        defaultLabel: 'Đào tạo & SOP UAV',
        group: 'monitoring',
        icon: GraduationCap,
    },
];

// ============================================================================
// 3. CUSTOMER PORTAL SIDEBAR ROUTES
// ============================================================================
export const CUSTOMER_SIDEBAR_GROUPS: readonly CustomerNavGroup[] = [
    'overview',
    'missions',
    'services',
    'support',
] as const;

// Grouped by what the customer is doing: checking in, running flights, buying, getting help.
export const CUSTOMER_SIDEBAR_ROUTES: SidebarRouteItem<CustomerNavGroup>[] = [
    // Nhóm: Tổng quan (overview)
    {
        href: '/customer/dashboard',
        key: 'dashboard',
        defaultLabel: 'Tổng quan',
        group: 'overview',
        icon: LayoutDashboard,
        permission: 'MISSION_VIEW',
        aliases: ['/customer/dashboard/analytics'],
    },
    {
        href: '/customer/notifications',
        key: 'notifications',
        defaultLabel: 'Thông báo',
        group: 'overview',
        icon: Bell,
        badge: 'unreadNotifications',
    },

    // Nhóm: Nhiệm vụ bay (missions)
    {
        href: '/customer/missions/create',
        key: 'createRequest',
        defaultLabel: 'Tạo yêu cầu',
        group: 'missions',
        icon: CirclePlus,
        permission: 'MISSION_CREATE',
    },
    {
        href: '/customer/missions',
        key: 'missions',
        defaultLabel: 'Nhiệm vụ của tôi',
        group: 'missions',
        icon: Activity,
        permission: 'MISSION_VIEW',
        badge: 'activeMissions',
        aliases: ['/customer/orders', '/customer/projects'],
    },
    {
        href: '/customer/weather',
        key: 'weather',
        defaultLabel: 'Thời tiết bay',
        group: 'missions',
        icon: CloudSun,
        permission: 'MISSION_VIEW',
    },

    // Nhóm: Dịch vụ & thanh toán (services)
    {
        href: '/customer/services',
        key: 'services',
        defaultLabel: 'Dịch vụ UAV',
        group: 'services',
        icon: Boxes,
        permission: 'MISSION_VIEW',
    },
    {
        href: '/customer/billing',
        key: 'billing',
        defaultLabel: 'Gói cước & hóa đơn',
        group: 'services',
        icon: CreditCard,
        badge: 'pendingInvoices',
    },

    // Nhóm: Hỗ trợ & tài khoản (support)
    {
        href: '/customer/training',
        key: 'training',
        defaultLabel: 'Hướng dẫn sử dụng',
        group: 'support',
        icon: GraduationCap,
    },
    {
        href: '/customer/profile',
        key: 'profile',
        defaultLabel: 'Tài khoản',
        group: 'support',
        icon: User,
    },
];

/**
 * Tìm mục Sidebar đang active dựa trên pathname hiện tại, hỗ trợ tự động ánh xạ
 * các đường dẫn alias (ví dụ `/admin/role-templates` -> `/admin/access-control/role-templates`)
 * và ưu tiên đường dẫn con cụ thể nhất.
 */
export function resolveSidebarActiveItem<T extends { href: string; aliases?: string[] }>(
    visibleItems: readonly T[],
    pathname: string,
    activeResource?: string,
): T | undefined {
    // Prefer direct href matches; otherwise pick the longest (most specific) matching alias so
    // `/admin/billing/payouts` beats the broader `/admin/billing` alias on `/admin/billing/plans`.
    const ownsDirectly = visibleItems.some(item => pathname === item.href || pathname.startsWith(`${item.href}/`));
    let ownerPath: string | undefined;
    if (!ownsDirectly) {
        let bestLen = -1;
        for (const item of visibleItems) {
            for (const alias of item.aliases ?? []) {
                if ((pathname === alias || pathname.startsWith(`${alias}/`)) && alias.length > bestLen) {
                    bestLen = alias.length;
                    ownerPath = item.href;
                }
            }
        }
    }
    return activeDestination(visibleItems, ownerPath ?? pathname, activeResource);
}
