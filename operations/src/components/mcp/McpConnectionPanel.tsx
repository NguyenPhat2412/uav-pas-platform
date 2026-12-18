'use client';

import React, {useEffect, useMemo, useState} from 'react';
import {Check, Copy, Link2, ShieldOff} from 'lucide-react';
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
import {useCreateMcpKey, useMcpWorkspace, useRevokeMcpKey} from '@/hooks/useMcp';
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
    uav_create_station: 'Tạo trạm bay',
    uav_create_uav: 'Thêm tàu bay UAV',
    uav_create_equipment: 'Tạo thiết bị kho',
    uav_inventory_stock_in: 'Nhập kho thiết bị',
    uav_provider_create_listing: 'Đăng dịch vụ đối tác',
    uav_provider_register_uav: 'Thêm UAV đối tác',
    uav_provider_register_equipment: 'Thêm thiết bị đối tác',
    uav_create_training_course: 'Tạo khóa học SOP',
    uav_create_training_lesson: 'Thêm bài học',
};

const STATUS_LABEL: Record<McpKeyStatus, string> = {
    ACTIVE: 'Hoạt động',
    EXPIRED: 'Hết hạn',
    REVOKED: 'Đã thu hồi',
};

const STATUS_CLASS: Record<McpKeyStatus, string> = {
    ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    EXPIRED: 'bg-amber-50 text-amber-700 border-amber-200',
    REVOKED: 'bg-slate-100 text-slate-500 border-slate-200',
};

function toolLabel(name: string): string {
    return TOOL_LABELS[name] ?? name;
}

export function McpConnectionPanel({portal}: { portal: McpPortalScope }) {
    const {formatDate} = useI18n();
    const {query} = useMcpWorkspace(portal);
    const [selectedTools, setSelectedTools] = useState<string[] | null>(null);
    const [created, setCreated] = useState<CreatedMcpKey | null>(null);
    const [copied, setCopied] = useState(false);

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
            void navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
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

    const canConnect =
        (query.data?.mcpEnabled ?? true) &&
        (query.data?.portalEnabled ?? true) &&
        activeSelection.length > 0 &&
        !createKey.isPending;

    const activeKeys = (query.data?.keys ?? []).filter(k => k.status !== 'REVOKED');
    const formatTs = (value: string | null) =>
        value ? formatDate(value, {dateStyle: 'short', timeStyle: 'short'}) : '—';

    return (
        <div className="space-y-5 pb-10">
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
                        <div className="flex flex-col gap-2 rounded-control border border-emerald-200 bg-emerald-50/70 p-3 sm:flex-row sm:items-center">
                            <code className="min-w-0 flex-1 truncate rounded bg-white px-3 py-2 text-xs font-mono text-slate-900 border border-emerald-200">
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
                    <span className="text-sm font-semibold text-slate-900">
                        Kết nối đang hoạt động ({activeKeys.length})
                    </span>
                    <SystemTable
                        minWidthClass="min-w-[38rem]"
                        isEmpty={activeKeys.length === 0}
                        empty={<div className="py-6 text-center text-xs text-slate-500">Chưa có kết nối nào.</div>}
                    >
                        <SystemTableHead>
                            <tr>
                                <SystemTableTh scope="col">Kết nối</SystemTableTh>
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
