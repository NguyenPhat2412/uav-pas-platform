'use client';

import {Fragment, useMemo, useState} from 'react';
import {
    ChevronDown,
    ChevronRight,
    ChevronsDownUp,
    ChevronsUpDown,
    LayoutGrid,
    Lock,
    RotateCcw,
    Save,
    Search,
    SlidersHorizontal,
    Table2,
} from 'lucide-react';
import {EmptyState, QueryState} from '@/components/data/WorkspaceState';
import {Button} from '@/components/ui';
import {useSetRolePermission} from '@/hooks/useAccess';
import {useAdminInvalidation, useAdminReferenceData} from '@/hooks/useAdminUsers';
import {useUnsavedChanges} from '@/hooks/useWorkspaceTabs';
import {displayLabel, permissionLabel} from '@/lib/presentation';
import {cn} from '@/lib/utils';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {Permission, UserRole} from '@/types/admin';
import {MatrixCheckbox, RoleFocusedView} from './RoleFocusedView';
import {
    groupPermissions,
    permissionDescription,
    ROLE_META,
    sortRoles,
} from './role-matrix-meta';

type MatrixView = 'matrix' | 'byRole';
type ChangeKey = `${UserRole}::${string}`;

function cellKey(role: UserRole, code: string): ChangeKey {
    return `${role}::${code}`;
}

export function RoleMatrix({initialView = 'matrix'}: { initialView?: MatrixView } = {}) {
    const {t} = useI18n();
    const {permissions, templates} = useAdminReferenceData();
    const invalidate = useAdminInvalidation();
    const setRolePermission = useSetRolePermission();

    const [filter, setFilter] = useState('');
    const [view, setView] = useState<MatrixView>(initialView);
    const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
    const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
    const [draft, setDraft] = useState<Record<ChangeKey, boolean>>({});
    const [saving, setSaving] = useState(false);

    const allPermissions = useMemo(() => permissions.data ?? [], [permissions.data]);
    const roles = useMemo(() => sortRoles(templates.data ?? []), [templates.data]);

    const baseGranted = useMemo(
        () => new Map<UserRole, Set<string>>(roles.map(r => [r.role, new Set(r.permissions)])),
        [roles],
    );

    const isGranted = (role: UserRole, code: string): boolean => {
        const key = cellKey(role, code);
        if (key in draft) return draft[key];
        return baseGranted.get(role)?.has(code) ?? false;
    };

    const isDirtyCell = (role: UserRole, code: string): boolean => {
        const key = cellKey(role, code);
        if (!(key in draft)) return false;
        return draft[key] !== (baseGranted.get(role)?.has(code) ?? false);
    };

    const pendingChanges = useMemo(() => {
        const list: Array<{role: UserRole; code: string; granted: boolean}> = [];
        for (const [key, granted] of Object.entries(draft) as Array<[ChangeKey, boolean]>) {
            const [role, code] = key.split('::') as [UserRole, string];
            const base = baseGranted.get(role)?.has(code) ?? false;
            if (granted !== base) list.push({role, code, granted});
        }
        return list;
    }, [draft, baseGranted]);

    useUnsavedChanges(pendingChanges.length > 0);

    const filteredPermissions = useMemo(() => {
        const q = filter.trim().toLowerCase();
        if (!q) return allPermissions;
        return allPermissions.filter(p => {
            const haystack = `${p.code} ${permissionLabel(p.code, p.description)} ${permissionDescription(p)}`.toLowerCase();
            return haystack.includes(q);
        });
    }, [allPermissions, filter]);

    const groups = useMemo(() => groupPermissions(filteredPermissions), [filteredPermissions]);
    const allCollapsed = groups.length > 0 && groups.every(g => collapsed[g.meta.key]);

    const toggleAllGroups = () => {
        const next: Record<string, boolean> = {};
        for (const g of groups) next[g.meta.key] = !allCollapsed;
        setCollapsed(next);
    };

    const toggleOne = (role: UserRole, code: string) => {
        if (ROLE_META[role]?.locked || saving) return;
        const nextVal = !isGranted(role, code);
        const base = baseGranted.get(role)?.has(code) ?? false;
        const key = cellKey(role, code);
        setDraft(prev => {
            if (nextVal === base) {
                const copy = {...prev};
                delete copy[key];
                return copy;
            }
            return {...prev, [key]: nextVal};
        });
    };

    const toggleGroupForRole = (role: UserRole, items: Permission[]) => {
        if (ROLE_META[role]?.locked || saving) return;
        const everyChecked = items.every(p => isGranted(role, p.code));
        const target = !everyChecked;
        setDraft(prev => {
            const copy = {...prev};
            for (const p of items) {
                const key = cellKey(role, p.code);
                const base = baseGranted.get(role)?.has(p.code) ?? false;
                if (target === base) delete copy[key];
                else copy[key] = target;
            }
            return copy;
        });
    };

    const handleSave = async () => {
        if (pendingChanges.length === 0 || saving) return;
        setSaving(true);
        let okCount = 0;
        const failed: string[] = [];
        try {
            for (const change of pendingChanges) {
                try {
                    await setRolePermission.mutateAsync(change);
                    okCount++;
                } catch {
                    failed.push(permissionLabel(change.code));
                }
            }
            await invalidate(undefined, true);
            if (failed.length === 0) {
                setDraft({});
                toast.success(`Đã lưu ${okCount} thay đổi phân quyền.`);
            } else {
                toast.error(`Lưu thành công ${okCount}/${pendingChanges.length} quyền. Lỗi: ${failed.slice(0, 2).join(', ')}`);
            }
        } finally {
            setSaving(false);
        }
    };

    const countRoleGranted = (role: UserRole) =>
        allPermissions.reduce((acc, p) => acc + (isGranted(role, p.code) ? 1 : 0), 0);

    const activeRole = roles.find(r => r.role === selectedRole) ?? roles.find(r => !ROLE_META[r.role]?.locked) ?? roles[0];

    return (
        <QueryState query={permissions}>
            <QueryState query={templates}>
                <div className="min-w-0 w-full space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-panel border border-border bg-card px-3.5 py-2.5">
                        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                            <label className="relative min-w-[12.5rem] max-w-xs flex-1">
                                <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" aria-hidden="true"/>
                                <span className="sr-only">{t('admin.access.matrix.search')}</span>
                                <input
                                    type="search"
                                    className="h-9 w-full rounded-control border-0 bg-slate-900/[0.04] pr-3 pl-8 text-xs text-slate-900 outline-none placeholder:text-slate-400 transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                                    placeholder={t('admin.access.matrix.search')}
                                    value={filter}
                                    onChange={e => setFilter(e.target.value)}
                                />
                            </label>
                            <span
                                role="status"
                                className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border bg-slate-50 px-2.5 text-xs font-semibold tabular-nums text-slate-700"
                            >
                                <SlidersHorizontal size={13} className="text-slate-400" aria-hidden="true"/>
                                {roles.length} vai trò · {filteredPermissions.length}/{allPermissions.length} quyền
                            </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            <button
                                type="button"
                                onClick={toggleAllGroups}
                                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                            >
                                {allCollapsed ? <ChevronsUpDown size={14} aria-hidden="true"/> : <ChevronsDownUp size={14} aria-hidden="true"/>}
                                {allCollapsed ? 'Mở rộng' : 'Thu gọn'}
                            </button>

                            <div className="inline-flex h-9 items-center rounded-control border border-border bg-slate-50 p-0.5" role="tablist" aria-label="Chế độ xem phân quyền">
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={view === 'matrix'}
                                    onClick={() => setView('matrix')}
                                    className={cn(
                                        'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-control px-2.5 text-xs font-semibold transition-colors',
                                        view === 'matrix' ? 'bg-white text-primary shadow-2xs' : 'text-slate-600 hover:text-slate-900',
                                    )}
                                >
                                    <Table2 size={13} aria-hidden="true"/>
                                    Ma trận
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={view === 'byRole'}
                                    onClick={() => setView('byRole')}
                                    className={cn(
                                        'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-control px-2.5 text-xs font-semibold transition-colors',
                                        view === 'byRole' ? 'bg-white text-primary shadow-2xs' : 'text-slate-600 hover:text-slate-900',
                                    )}
                                >
                                    <LayoutGrid size={13} aria-hidden="true"/>
                                    Theo vai trò
                                </button>
                            </div>

                            {pendingChanges.length > 0 && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={saving}
                                    onClick={() => setDraft({})}
                                    leftIcon={<RotateCcw size={13} aria-hidden="true"/>}
                                >
                                    Hủy
                                </Button>
                            )}

                            <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                disabled={pendingChanges.length === 0 || saving}
                                isLoading={saving}
                                onClick={() => void handleSave()}
                                leftIcon={<Save size={13} aria-hidden="true"/>}
                            >
                                {pendingChanges.length > 0 ? `Lưu (${pendingChanges.length})` : 'Lưu'}
                            </Button>
                        </div>
                    </div>

                    {groups.length === 0 ? (
                        <EmptyState title={t('admin.access.matrix.empty')}/>
                    ) : view === 'matrix' ? (
                        <div className="min-w-0 w-full overflow-hidden rounded-panel border border-border bg-card">
                            <div className="w-full overflow-x-auto" tabIndex={0} aria-label={t('admin.access.matrix.table')}>
                                <table className="w-full min-w-[47.5rem] border-separate border-spacing-0 text-left text-xs">
                                    <thead>
                                    <tr>
                                        <th className="sticky left-0 top-0 z-30 min-w-[18.75rem] border-b border-r border-border bg-slate-50 px-4 py-3 text-[0.6875rem] font-bold uppercase tracking-wide text-slate-500">
                                            Quyền chức năng &amp; mô tả
                                        </th>
                                        {roles.map(r => {
                                            const meta = ROLE_META[r.role];
                                            const count = countRoleGranted(r.role);
                                            return (
                                                <th key={r.role} className="sticky top-0 z-20 min-w-[8.75rem] border-b border-border bg-slate-50 px-3 py-2.5 text-center align-top">
                                                    <span className="inline-flex items-center justify-center gap-1 text-xs font-bold text-slate-900">
                                                        {meta?.locked && <Lock size={12} className="text-primary" aria-hidden="true"/>}
                                                        {meta?.label ?? displayLabel(r.role)}
                                                    </span>
                                                    <span className="mt-0.5 block text-[0.6875rem] font-normal text-slate-500">{meta?.scope ?? 'Vai trò'}</span>
                                                    <span className="mt-0.5 block text-[0.6875rem] font-semibold tabular-nums text-slate-700">{count} quyền</span>
                                                </th>
                                            );
                                        })}
                                    </tr>
                                    </thead>
                                    <tbody>
                                    {groups.map(({meta, items}) => {
                                        const isFolded = Boolean(collapsed[meta.key]);
                                        return (
                                            <Fragment key={meta.key}>
                                                <tr className="bg-slate-50/90">
                                                    <th className="sticky left-0 z-10 border-y border-border bg-slate-50/95 px-3 py-2 text-left">
                                                        <button
                                                            type="button"
                                                            onClick={() => setCollapsed(prev => ({...prev, [meta.key]: !prev[meta.key]}))}
                                                            className="inline-flex cursor-pointer items-center gap-1.5 text-[0.6875rem] font-bold uppercase tracking-wide text-[#ab2523]"
                                                        >
                                                            {isFolded ? <ChevronRight size={14} aria-hidden="true"/> : <ChevronDown size={14} aria-hidden="true"/>}
                                                            <span>{meta.title}</span>
                                                            <span className="ml-1 rounded-badge bg-[#fdf2f2] px-1.5 py-0.5 text-[0.625rem] font-bold tabular-nums text-[#ab2523]">
                                                                {items.length} quyền
                                                            </span>
                                                        </button>
                                                    </th>
                                                    {roles.map(r => {
                                                        const locked = Boolean(ROLE_META[r.role]?.locked);
                                                        const grantedInGroup = items.filter(p => isGranted(r.role, p.code)).length;
                                                        const state = grantedInGroup === items.length ? 'all' : grantedInGroup > 0 ? 'some' : 'none';
                                                        return (
                                                            <td key={r.role} className="border-y border-border bg-slate-50/90 px-3 py-2 text-center">
                                                                <button
                                                                    type="button"
                                                                    disabled={locked || saving}
                                                                    onClick={() => toggleGroupForRole(r.role, items)}
                                                                    aria-label={`${meta.title} — ${ROLE_META[r.role]?.label ?? r.role}`}
                                                                    className="inline-flex cursor-pointer items-center gap-1.5 disabled:cursor-not-allowed"
                                                                >
                                                                    <MatrixCheckbox state={state} locked={locked}/>
                                                                    <span className="text-[0.6875rem] font-semibold tabular-nums text-slate-600">
                                                                        {grantedInGroup}/{items.length}
                                                                    </span>
                                                                </button>
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                                {!isFolded && items.map(p => {
                                                    const desc = permissionDescription(p);
                                                    return (
                                                        <tr key={p.code} className="group transition-colors hover:bg-slate-50/70">
                                                            <td className="sticky left-0 z-10 border-b border-border/60 border-r border-r-border/60 bg-white px-4 py-2.5 group-hover:bg-slate-50/70">
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <strong className="font-semibold text-slate-900">{permissionLabel(p.code, p.description)}</strong>
                                                                    <span className="shrink-0 rounded-badge border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[0.625rem] font-medium text-slate-500">
                                                                        {meta.scope}
                                                                    </span>
                                                                </div>
                                                                {desc && <span className="mt-0.5 block text-[0.6875rem] leading-snug text-slate-500">{desc}</span>}
                                                            </td>
                                                            {roles.map(r => {
                                                                const locked = Boolean(ROLE_META[r.role]?.locked);
                                                                const checked = isGranted(r.role, p.code);
                                                                const dirty = isDirtyCell(r.role, p.code);
                                                                return (
                                                                    <td key={r.role} className="border-b border-border/60 px-3 py-2.5 text-center align-middle">
                                                                        <button
                                                                            type="button"
                                                                            role="checkbox"
                                                                            aria-checked={checked}
                                                                            disabled={locked || saving}
                                                                            aria-label={`${permissionLabel(p.code, p.description)} — ${ROLE_META[r.role]?.label ?? r.role}`}
                                                                            onClick={() => toggleOne(r.role, p.code)}
                                                                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-control transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                                                                        >
                                                                            <MatrixCheckbox state={checked ? 'all' : 'none'} locked={locked} dirty={dirty}/>
                                                                        </button>
                                                                    </td>
                                                                );
                                                            })}
                                                        </tr>
                                                    );
                                                })}
                                            </Fragment>
                                        );
                                    })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ) : activeRole ? (
                        <RoleFocusedView
                            roles={roles}
                            activeRole={activeRole}
                            groups={groups}
                            countRoleGranted={countRoleGranted}
                            isGranted={isGranted}
                            isDirtyCell={isDirtyCell}
                            onSelectRole={setSelectedRole}
                            onToggleOne={toggleOne}
                            onToggleGroup={toggleGroupForRole}
                            saving={saving}
                        />
                    ) : null}
                </div>
            </QueryState>
        </QueryState>
    );
}
