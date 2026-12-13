'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {cn} from '@/lib/utils';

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

function matchGroup(pathname: string): readonly AdminRouteTab[] | null {
    const clean = pathname.replace(/\/+$/, '') || '/';
    return TAB_GROUPS.find(group => group.some(item => item.href === clean)) ?? null;
}

/**
 * Unified horizontal route tabs rendered automatically for consolidated Admin sidebar hubs,
 * keeping every legacy sub-route reachable without cluttering the sidebar.
 */
export function AdminRouteTabs() {
    const pathname = usePathname() ?? '';
    const group = matchGroup(pathname);
    if (!group) return null;
    const clean = pathname.replace(/\/+$/, '') || '/';

    return (
        <nav
            aria-label="Điều hướng phân mục"
            className="flex items-center gap-1 overflow-x-auto border-b border-border pb-2"
        >
            {group.map(item => {
                const active = item.href === clean;
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                            'inline-flex h-8 shrink-0 items-center rounded-control px-3 text-xs font-semibold whitespace-nowrap transition-colors',
                            active
                                ? 'bg-primary text-primary-foreground'
                                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                        )}
                    >
                        {item.label}
                    </Link>
                );
            })}
        </nav>
    );
}
