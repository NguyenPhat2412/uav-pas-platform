'use client';

import React, {useMemo, useState} from 'react';
import {Check, Copy, KeyRound, Plus, ShieldCheck, ShieldOff, Terminal, Wrench} from 'lucide-react';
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

const STATUS_LABEL: Record<McpKeyStatus, string> = {
    ACTIVE: 'Đang hoạt động',
    EXPIRED: 'Hết hạn',
    REVOKED: 'Đã thu hồi',
};

const STATUS_CLASS: Record<McpKeyStatus, string> = {
    ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    EXPIRED: 'bg-amber-50 text-amber-700 border-amber-200',
    REVOKED: 'bg-slate-100 text-slate-500 border-slate-200',
};

function buildClaudeConfig(endpointUrl: string, token: string, portal: McpPortalScope): string {
    const serverName = portal === 'ADMIN' ? 'uav-pas-admin' : 'uav-pas-operations';
    return JSON.stringify(
        {
            mcpServers: {
                [serverName]: {
                    command: 'npx',
                    args: [
                        '-y',
                        'mcp-remote',
                        endpointUrl,
                        '--header',
                        `Authorization: Bearer ${token}`,
                    ],
                },
            },
        },
        null,
        2,
    );
}

export function McpConnectionPanel({portal}: { portal: McpPortalScope }) {
    const {formatDate} = useI18n();
    const {query} = useMcpWorkspace(portal);
    const [keyName, setKeyName] = useState('');
    const [expiresInDays, setExpiresInDays] = useState<string>('90');
    const [created, setCreated] = useState<CreatedMcpKey | null>(null);
    const [copied, setCopied] = useState<'endpoint' | 'secret' | 'config' | null>(null);
    const [showRevoked, setShowRevoked] = useState(false);

    const createKey = useCreateMcpKey(portal, {
        onSuccess: res => {
            setCreated(res);
            setKeyName('');
        },
    });
    const revokeKey = useRevokeMcpKey(portal);

    const endpointUrl = query.data?.endpointUrl || 'https://api.uav.all1.vn/api/v1/mcp';
    const tokenPlaceholder = created?.secret ?? 'DÁN_KHÓA_UAV_MCP_CỦA_BẠN_VÀO_ĐÂY';
    const claudeJson = useMemo(
        () => buildClaudeConfig(endpointUrl, tokenPlaceholder, portal),
        [endpointUrl, tokenPlaceholder, portal],
    );

    const keys = (query.data?.keys ?? []).filter(k => showRevoked || k.status !== 'REVOKED');
    const tools = query.data?.availableTools ?? [];

    const copyText = (text: string, tag: 'endpoint' | 'secret' | 'config') => {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
            void navigator.clipboard.writeText(text);
            setCopied(tag);
            setTimeout(() => setCopied(curr => (curr === tag ? null : curr)), 2000);
        }
    };

    const formatTs = (value: string | null) =>
        value ? formatDate(value, {dateStyle: 'medium', timeStyle: 'short'}) : '—';

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = keyName.trim();
        if (!trimmed) return;
        const days = expiresInDays === 'never' ? null : Number(expiresInDays);
        createKey.mutate({name: trimmed, portal, expiresInDays: days});
    };

    return (
        <div className="space-y-6 pb-10">
            <section className="rounded-panel border border-border bg-card p-5 space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                            <ShieldCheck size={16} className="text-primary"/>
                            <span>Kết nối thuần MCP với Claude Desktop ({portal === 'ADMIN' ? 'Cổng Quản trị' : 'Cổng Vận hành'})</span>
                        </div>
                        <p className="m-0 text-xs text-slate-600">
                            Chỉ đọc & thống kê (Read-only). Mọi công cụ Claude gọi đều kế thừa đúng quyền RBAC và phạm vi dữ liệu của tài khoản đang đăng nhập, kèm nhật ký Audit.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <code className="rounded-control border border-border bg-slate-50 px-2.5 py-1.5 text-xs font-mono text-slate-700">
                            {endpointUrl}
                        </code>
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => copyText(endpointUrl, 'endpoint')}
                            leftIcon={copied === 'endpoint' ? <Check size={14}/> : <Copy size={14}/>}
                        >
                            {copied === 'endpoint' ? 'Đã chép' : 'URL'}
                        </Button>
                    </div>
                </div>

                <form onSubmit={handleCreate} className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end">
                    <label className="flex-1 space-y-1 text-xs font-medium text-slate-700">
                        <span>Tên khóa kết nối</span>
                        <input
                            type="text"
                            required
                            maxLength={120}
                            value={keyName}
                            onChange={e => setKeyName(e.target.value)}
                            placeholder="VD: Claude Desktop MacBook"
                            className="w-full rounded-control border border-border bg-white px-3 py-2 text-sm text-slate-900 focus:border-primary focus:outline-none"
                        />
                    </label>
                    <label className="w-full space-y-1 text-xs font-medium text-slate-700 sm:w-44">
                        <span>Thời hạn</span>
                        <select
                            value={expiresInDays}
                            onChange={e => setExpiresInDays(e.target.value)}
                            className="w-full rounded-control border border-border bg-white px-3 py-2 text-sm text-slate-900 focus:border-primary focus:outline-none"
                        >
                            <option value="30">30 ngày</option>
                            <option value="90">90 ngày</option>
                            <option value="365">365 ngày</option>
                            <option value="never">Không hết hạn</option>
                        </select>
                    </label>
                    <Button
                        type="submit"
                        disabled={!keyName.trim() || createKey.isPending}
                        leftIcon={<Plus size={15}/>}
                    >
                        {createKey.isPending ? 'Đang tạo...' : 'Tạo khóa MCP'}
                    </Button>
                </form>

                {createKey.isError && (
                    <p className="m-0 text-xs text-red-600">
                        {(createKey.error as Error)?.message || 'Không tạo được khóa MCP. Vui lòng thử lại.'}
                    </p>
                )}

                {created && (
                    <div className="rounded-control border border-amber-200 bg-amber-50/70 p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-amber-900">
                                Khóa MCP mới tạo (chỉ hiển thị một lần duy nhất — hãy sao chép ngay):
                            </span>
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => copyText(created.secret, 'secret')}
                                leftIcon={copied === 'secret' ? <Check size={14}/> : <Copy size={14}/>}
                            >
                                {copied === 'secret' ? 'Đã chép khóa' : 'Sao chép khóa'}
                            </Button>
                        </div>
                        <code className="block break-all rounded border border-amber-200 bg-white px-3 py-2 text-xs font-mono text-slate-900">
                            {created.secret}
                        </code>
                    </div>
                )}
            </section>

            <section className="rounded-panel border border-border bg-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Terminal size={16} className="text-slate-600"/>
                        <span>Cấu hình Claude Desktop (`claude_desktop_config.json`)</span>
                    </div>
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => copyText(claudeJson, 'config')}
                        leftIcon={copied === 'config' ? <Check size={14}/> : <Copy size={14}/>}
                    >
                        {copied === 'config' ? 'Đã chép JSON' : 'Sao chép cấu hình'}
                    </Button>
                </div>
                <pre className="m-0 overflow-x-auto rounded-control border border-border bg-slate-950 p-4 text-xs leading-relaxed text-slate-100">
                    <code>{claudeJson}</code>
                </pre>
                <p className="m-0 text-xs text-slate-500">
                    macOS: <code>~/Library/Application Support/Claude/claude_desktop_config.json</code> · Windows: <code>%APPDATA%\Claude\claude_desktop_config.json</code> · Yêu cầu Node.js đã cài sẵn, sau đó khởi động lại Claude Desktop.
                </p>
            </section>

            <QueryState query={query}>
                <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="m-0 flex items-center gap-2 text-sm font-semibold text-slate-900">
                            <KeyRound size={15} className="text-slate-600"/>
                            <span>Danh sách khóa MCP của bạn ({keys.length})</span>
                        </h3>
                        <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                            <input
                                type="checkbox"
                                checked={showRevoked}
                                onChange={e => setShowRevoked(e.target.checked)}
                            />
                            Hiện khóa đã thu hồi
                        </label>
                    </div>
                    <SystemTable
                        minWidthClass="min-w-[44rem]"
                        isEmpty={keys.length === 0}
                        empty={
                            <div className="py-8 text-center text-sm text-slate-500">
                                Chưa có khóa MCP nào. Tạo khóa ở trên để kết nối Claude Desktop.
                            </div>
                        }
                    >
                        <SystemTableHead>
                            <tr>
                                <SystemTableTh scope="col">Tên khóa</SystemTableTh>
                                <SystemTableTh scope="col">Tiền tố</SystemTableTh>
                                <SystemTableTh scope="col">Trạng thái</SystemTableTh>
                                <SystemTableTh scope="col">Dùng lần cuối</SystemTableTh>
                                <SystemTableTh scope="col">Hết hạn</SystemTableTh>
                                <SystemTableTh scope="col" align="right">Thao tác</SystemTableTh>
                            </tr>
                        </SystemTableHead>
                        <SystemTableBody>
                            {keys.map(item => (
                                <SystemTableRow key={item.id} className={cn(item.status === 'REVOKED' && 'opacity-60')}>
                                    <SystemTableTd>
                                        <div className="font-medium text-slate-900">{item.name}</div>
                                        <div className="text-xs text-slate-500">Tạo lúc {formatTs(item.createdAt)}</div>
                                    </SystemTableTd>
                                    <SystemTableTd>
                                        <code className="text-xs font-mono text-slate-700">{item.keyPrefix}…</code>
                                    </SystemTableTd>
                                    <SystemTableTd>
                                        <span className={cn('inline-flex rounded-full border px-2 py-0.5 text-xs font-medium', STATUS_CLASS[item.status])}>
                                            {STATUS_LABEL[item.status]}
                                        </span>
                                    </SystemTableTd>
                                    <SystemTableTd className="text-xs text-slate-600">{formatTs(item.lastUsedAt)}</SystemTableTd>
                                    <SystemTableTd className="text-xs text-slate-600">{formatTs(item.expiresAt)}</SystemTableTd>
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

                <section className="space-y-3">
                    <h3 className="m-0 flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Wrench size={15} className="text-slate-600"/>
                        <span>Công cụ MCP khả dụng cho tài khoản này ({tools.length})</span>
                    </h3>
                    <SystemTable minWidthClass="min-w-[44rem]" isEmpty={tools.length === 0} empty={<div className="py-6 text-center text-sm text-slate-500">Không có công cụ khả dụng.</div>}>
                        <SystemTableHead>
                            <tr>
                                <SystemTableTh scope="col">Tên công cụ</SystemTableTh>
                                <SystemTableTh scope="col">Mô tả</SystemTableTh>
                                <SystemTableTh scope="col">Phạm vi</SystemTableTh>
                                <SystemTableTh scope="col">Quyền RBAC</SystemTableTh>
                            </tr>
                        </SystemTableHead>
                        <SystemTableBody>
                            {tools.map(tool => (
                                <SystemTableRow key={tool.name}>
                                    <SystemTableTd>
                                        <code className="text-xs font-mono font-semibold text-slate-900">{tool.name}</code>
                                    </SystemTableTd>
                                    <SystemTableTd className="text-xs text-slate-700">{tool.description}</SystemTableTd>
                                    <SystemTableTd className="text-xs text-slate-600">{tool.portal}</SystemTableTd>
                                    <SystemTableTd>
                                        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">{tool.requiredPermission}</code>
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
