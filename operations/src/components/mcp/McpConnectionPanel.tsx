'use client';

import React, {useEffect, useMemo, useState} from 'react';
import {Check, Copy, Link2, ShieldOff, SlidersHorizontal} from 'lucide-react';
import {QueryState} from '@/components/data/WorkspaceState';
import {
    Button,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {
    useCreateMcpKey,
    useMcpAdminConfig,
    useMcpAllAdminKeys,
    useMcpWorkspace,
    useRevokeMcpKey,
    useUpdateMcpAdminConfig,
} from '@/hooks/useMcp';
import {useI18n} from '@/providers/I18nContext';
import {cn} from '@/lib/utils';
import type {CreatedMcpKey, McpKeyStatus, McpPortalScope} from '@/types/mcp.types';

const TOOL_LABELS: Record<string, string> = {
    uav_get_whoami: 'Thông tin tài khoản',
    uav_get_dashboard_summary: 'Tổng quan KPI',
    uav_get_mission_summary: 'Thống kê nhiệm vụ',
    uav_list_missions: 'Danh sách nhiệm vụ',
    uav_get_mission_detail: 'Chi tiết nhiệm vụ',
    uav_get_sla_intelligence: 'Phân tích SLA',
    uav_list_uavs: 'Đội tàu UAV',
    uav_list_stations: 'Trạm bay',
    uav_list_inventory: 'Kho thiết bị',
    uav_list_training_courses: 'Khóa học đào tạo',
    uav_get_my_provider_operations: 'Đội bay đối tác',
    uav_admin_analytics: 'Thống kê quản trị',
    uav_admin_list_providers: 'Duyệt đối tác',
    uav_admin_get_provider_documents: 'Giấy tờ KYC',
    uav_admin_list_payouts: 'Đối soát & Giải ngân',
    uav_admin_list_support_threads: 'Hộp thư hỗ trợ',
    uav_admin_list_audit_logs: 'Nhật ký Audit',
    uav_admin_system_health: 'Sức khỏe hạ tầng',
    uav_create_station: 'Tạo trạm bay',
    uav_create_uav: 'Thêm tàu bay UAV',
    uav_create_equipment: 'Tạo thiết bị kho',
    uav_inventory_stock_in: 'Nhập kho thiết bị',
    uav_provider_create_listing: 'Đăng dịch vụ đối tác',
    uav_provider_register_uav: 'Thêm UAV đối tác',
    uav_provider_register_equipment: 'Thêm thiết bị đối tác',
    uav_create_training_course: 'Tạo khóa học SOP',
    uav_create_training_lesson: 'Thêm bài học',
    uav_admin_create_service_offering: 'Tạo danh mục dịch vụ',
    uav_admin_reply_support_thread: 'Trả lời hỗ trợ',
    uav_admin_create_support_quick_reply: 'Tạo mẫu trả lời nhanh',
};

const STATUS_LABEL: Record<McpKeyStatus, string> = {
    ACTIVE: 'Hoạt động',
    EXPIRED: 'Hết hạn',
    REVOKED: 'Đã thu hồi',
};

const STATUS_CLASS: Record<McpKeyStatus, string> = {
    ACTIVE: 'bg-success/10 text-success border-success/30',
    EXPIRED: 'bg-amber-50 text-amber-700 border-amber-200',
    REVOKED: 'bg-slate-100 text-slate-500 border-slate-200',
};

function toolLabel(name: string): string {
    return TOOL_LABELS[name] ?? name;
}

export function McpConnectionPanel({portal}: { portal: McpPortalScope }) {
    const isAdmin = portal === 'ADMIN';
    const {formatDate} = useI18n();
    const {query} = useMcpWorkspace(portal);
    const adminConfig = useMcpAdminConfig(isAdmin);
    const allKeysQuery = useMcpAllAdminKeys(isAdmin);
    const updateConfig = useUpdateMcpAdminConfig(portal);

    const [selectedTools, setSelectedTools] = useState<string[] | null>(null);
    const [created, setCreated] = useState<CreatedMcpKey | null>(null);
    const [copied, setCopied] = useState(false);
    const [showPolicy, setShowPolicy] = useState(false);
    const [scopeTab, setScopeTab] = useState<'mine' | 'all'>('mine');

    const availableTools = useMemo(() => query.data?.availableTools ?? [], [query.data?.availableTools]);

    useEffect(() => {
        if (selectedTools === null && availableTools.length > 0) {
            setSelectedTools(availableTools.map(t => t.name));
        }
    }, [availableTools, selectedTools]);

    const activeSelection = useMemo(() => {
        const valid = new Set(availableTools.map(t => t.name));
        if (selectedTools === null) return availableTools.map(t => t.name);
        return selectedTools.filter(name => valid.has(name));
    }, [availableTools, selectedTools]);

    const copyLink = (url: string) => {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
            // Browsers may refuse (no focus, no permission): then the button must not claim success.
            navigator.clipboard.writeText(url).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2500);
            }, () => setCopied(false));
        }
    };

    const createKey = useCreateMcpKey(portal, {
        onSuccess: res => {
            setCreated(res);
            copyLink(res.connectUrl);
        },
    });
    const revokeKey = useRevokeMcpKey(portal);

    const toggleTool = (name: string) => {
        setSelectedTools(prev => {
            const base = prev ?? availableTools.map(t => t.name);
            return base.includes(name) ? base.filter(x => x !== name) : [...base, name];
        });
    };

    const handleOneClickConnect = () => {
        const now = new Date();
        const stamp = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const allSelected = activeSelection.length === availableTools.length;
        createKey.mutate({
            name: `Claude · ${stamp}`,
            portal,
            expiresInDays: 90,
            allowedTools: allSelected ? undefined : activeSelection,
        });
    };

    const toggleGlobalSwitch = (field: 'enabled' | 'adminEnabled' | 'operationsEnabled') => {
        const cfg = adminConfig.data;
        if (!cfg) return;
        updateConfig.mutate({
            enabled: field === 'enabled' ? !cfg.enabled : cfg.enabled,
            adminEnabled: field === 'adminEnabled' ? !cfg.adminEnabled : cfg.adminEnabled,
            operationsEnabled: field === 'operationsEnabled' ? !cfg.operationsEnabled : cfg.operationsEnabled,
            disabledTools: cfg.disabledTools,
        });
    };

    const toggleGlobalTool = (toolName: string) => {
        const cfg = adminConfig.data;
        if (!cfg) return;
        const disabled = cfg.disabledTools.includes(toolName)
            ? cfg.disabledTools.filter(x => x !== toolName)
            : [...cfg.disabledTools, toolName];
        updateConfig.mutate({
            enabled: cfg.enabled,
            adminEnabled: cfg.adminEnabled,
            operationsEnabled: cfg.operationsEnabled,
            disabledTools: disabled,
        });
    };

    const canConnect =
        (query.data?.mcpEnabled ?? true) &&
        (query.data?.portalEnabled ?? true) &&
        activeSelection.length > 0 &&
        !createKey.isPending;

    const displayedKeys = (isAdmin && scopeTab === 'all' ? allKeysQuery.data : query.data?.keys) ?? [];
    const activeKeys = displayedKeys.filter(k => k.status !== 'REVOKED');

    const formatTs = (value: string | null) =>
        value ? formatDate(value, {dateStyle: 'short', timeStyle: 'short'}) : '—';

    return (
        <div className="space-y-5 pb-10">
            {isAdmin && adminConfig.data && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div className="flex flex-wrap items-center gap-4 text-sm">
                        <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-800">
                            <input
                                type="checkbox"
                                className="h-4 w-4 accent-primary"
                                checked={adminConfig.data.enabled}
                                disabled={updateConfig.isPending}
                                onChange={() => toggleGlobalSwitch('enabled')}
                            />
                            <span>Bật MCP hệ thống</span>
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700">
                            <input
                                type="checkbox"
                                className="h-4 w-4 accent-primary"
                                checked={adminConfig.data.adminEnabled}
                                disabled={!adminConfig.data.enabled || updateConfig.isPending}
                                onChange={() => toggleGlobalSwitch('adminEnabled')}
                            />
                            <span>Cổng Quản trị</span>
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700">
                            <input
                                type="checkbox"
                                className="h-4 w-4 accent-primary"
                                checked={adminConfig.data.operationsEnabled}
                                disabled={!adminConfig.data.enabled || updateConfig.isPending}
                                onChange={() => toggleGlobalSwitch('operationsEnabled')}
                            />
                            <span>Cổng Vận hành</span>
                        </label>
                    </div>
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setShowPolicy(v => !v)}
                        leftIcon={<SlidersHorizontal size={14}/>}
                    >
                        {showPolicy ? 'Ẩn cấu hình công cụ' : 'Cấu hình công cụ'}
                    </Button>
                </div>
            )}

            {isAdmin && showPolicy && adminConfig.data && (
                <div className="rounded-panel border border-border bg-card p-4 space-y-2.5">
                    <div className="text-xs font-semibold text-slate-700">Bật / tắt công cụ MCP toàn hệ thống</div>
                    <div className="flex flex-wrap gap-2">
                        {adminConfig.data.allTools.map(tool => {
                            const enabled = !adminConfig.data.disabledTools.includes(tool.name);
                            return (
                                <button
                                    key={tool.name}
                                    type="button"
                                    disabled={updateConfig.isPending}
                                    onClick={() => toggleGlobalTool(tool.name)}
                                    className={cn(
                                        'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                                        enabled
                                            ? 'border-slate-300 bg-white text-slate-800 hover:border-primary'
                                            : 'border-slate-200 bg-slate-100 text-slate-400 line-through',
                                    )}
                                >
                                    {toolLabel(tool.name)}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            <QueryState query={query}>
                <section className="rounded-panel border border-border bg-card p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <span className="text-sm font-semibold text-slate-900">
                                Quyền kết nối ({activeSelection.length}/{availableTools.length})
                            </span>
                            <button
                                type="button"
                                onClick={() =>
                                    setSelectedTools(
                                        activeSelection.length === availableTools.length
                                            ? []
                                            : availableTools.map(t => t.name),
                                    )
                                }
                                className="text-xs font-medium text-primary hover:underline"
                            >
                                {activeSelection.length === availableTools.length ? 'Bỏ chọn' : 'Chọn tất cả'}
                            </button>
                        </div>
                        <Button
                            type="button"
                            disabled={!canConnect}
                            onClick={handleOneClickConnect}
                            leftIcon={<Link2 size={15}/>}
                        >
                            {createKey.isPending ? 'Đang tạo link...' : 'Kết nối MCP Claude'}
                        </Button>
                    </div>

                    {(!(query.data?.mcpEnabled ?? true) || !(query.data?.portalEnabled ?? true)) && (
                        <div className="text-xs font-medium text-amber-700">
                            MCP hiện đang tắt cho cổng này.
                        </div>
                    )}

                    <div className="space-y-3">
                        <div className="space-y-1.5">
                            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Đọc & Thống kê</div>
                            <div className="flex flex-wrap gap-2">
                                {availableTools.filter(t => !t.write).map(tool => {
                                    const checked = activeSelection.includes(tool.name);
                                    return (
                                        <label
                                            key={tool.name}
                                            className={cn(
                                                'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors select-none',
                                                checked
                                                    ? 'border-primary/40 bg-primary/5 text-slate-900'
                                                    : 'border-border bg-white text-slate-500 hover:border-slate-300',
                                            )}
                                        >
                                            <input
                                                type="checkbox"
                                                className="h-3.5 w-3.5 accent-primary"
                                                checked={checked}
                                                onChange={() => toggleTool(tool.name)}
                                            />
                                            <span>{toolLabel(tool.name)}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>

                        {availableTools.some(t => t.write) && (
                            <div className="space-y-1.5">
                                <div className="text-[11px] font-semibold uppercase tracking-wide text-primary">Ghi & Tạo nội dung</div>
                                <div className="flex flex-wrap gap-2">
                                    {availableTools.filter(t => t.write).map(tool => {
                                        const checked = activeSelection.includes(tool.name);
                                        return (
                                            <label
                                                key={tool.name}
                                                className={cn(
                                                    'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors select-none',
                                                    checked
                                                        ? 'border-primary/40 bg-primary/5 text-slate-900'
                                                        : 'border-border bg-white text-slate-500 hover:border-slate-300',
                                                )}
                                            >
                                                <input
                                                    type="checkbox"
                                                    className="h-3.5 w-3.5 accent-primary"
                                                    checked={checked}
                                                    onChange={() => toggleTool(tool.name)}
                                                />
                                                <span>{toolLabel(tool.name)}</span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>

                    {createKey.isError && (
                        <div className="text-xs text-red-600">
                            {(createKey.error as Error)?.message || 'Không tạo được link kết nối MCP.'}
                        </div>
                    )}

                    {created && (
                        <div className="flex flex-col gap-2 rounded-control border border-success/30 bg-success/10 p-3 sm:flex-row sm:items-center">
                            <code className="min-w-0 flex-1 truncate rounded bg-white px-3 py-2 text-xs font-mono text-slate-900 border border-success/30">
                                {created.connectUrl}
                            </code>
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => copyLink(created.connectUrl)}
                                leftIcon={copied ? <Check size={14}/> : <Copy size={14}/>}
                            >
                                {copied ? 'Đã sao chép link' : 'Sao chép link'}
                            </Button>
                        </div>
                    )}
                </section>

                <section className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                            Kết nối đang hoạt động ({activeKeys.length})
                        </span>
                        {isAdmin && (
                            <div className="inline-flex rounded-control border border-border bg-card p-0.5 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setScopeTab('mine')}
                                    className={cn('rounded px-2.5 py-1 font-medium', scopeTab === 'mine' ? 'bg-slate-900 text-white' : 'text-slate-600')}
                                >
                                    Của tôi
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setScopeTab('all')}
                                    className={cn('rounded px-2.5 py-1 font-medium', scopeTab === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600')}
                                >
                                    Tất cả
                                </button>
                            </div>
                        )}
                    </div>

                    <SystemTable
                        minWidthClass="min-w-[40rem]"
                        isEmpty={activeKeys.length === 0}
                        empty={<div className="py-6 text-center text-xs text-slate-500">Chưa có kết nối nào.</div>}
                    >
                        <SystemTableHead>
                            <tr>
                                <SystemTableTh scope="col">Kết nối</SystemTableTh>
                                {isAdmin && scopeTab === 'all' && <SystemTableTh scope="col">Tài khoản</SystemTableTh>}
                                <SystemTableTh scope="col">Quyền</SystemTableTh>
                                <SystemTableTh scope="col">Trạng thái</SystemTableTh>
                                <SystemTableTh scope="col">Dùng lần cuối</SystemTableTh>
                                <SystemTableTh scope="col" align="right">Thao tác</SystemTableTh>
                            </tr>
                        </SystemTableHead>
                        <SystemTableBody>
                            {activeKeys.map(item => (
                                <SystemTableRow key={item.id}>
                                    <SystemTableTd>
                                        <div className="font-medium text-slate-900">{item.name}</div>
                                        <code className="text-[11px] font-mono text-slate-500">{item.keyPrefix}…</code>
                                    </SystemTableTd>
                                    {isAdmin && scopeTab === 'all' && (
                                        <SystemTableTd className="text-xs text-slate-700">
                                            {item.ownerUsername} · {item.portal}
                                        </SystemTableTd>
                                    )}
                                    <SystemTableTd className="text-xs text-slate-600">
                                        {item.allowedTools.length === 0 ? 'Toàn bộ' : `${item.allowedTools.length} quyền`}
                                    </SystemTableTd>
                                    <SystemTableTd>
                                        <span className={cn('inline-flex rounded-full border px-2 py-0.5 text-xs font-medium', STATUS_CLASS[item.status])}>
                                            {STATUS_LABEL[item.status]}
                                        </span>
                                    </SystemTableTd>
                                    <SystemTableTd className="text-xs text-slate-600">{formatTs(item.lastUsedAt)}</SystemTableTd>
                                    <SystemTableTd align="right">
                                        {item.status === 'ACTIVE' && (
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                size="sm"
                                                disabled={revokeKey.isPending}
                                                onClick={() => revokeKey.mutate(item.id)}
                                                leftIcon={<ShieldOff size={13}/>}
                                            >
                                                Thu hồi
                                            </Button>
                                        )}
                                    </SystemTableTd>
                                </SystemTableRow>
                            ))}
                        </SystemTableBody>
                    </SystemTable>
                </section>
            </QueryState>
        </div>
    );
}
