'use client';

import {Check, Lock, Minus} from 'lucide-react';
import {displayLabel, permissionLabel} from '@/lib/presentation';
import {cn} from '@/lib/utils';
import type {Permission, RoleTemplate, UserRole} from '@/types/admin';
import {permissionDescription, ROLE_META} from './role-matrix-meta';

export function MatrixCheckbox({
    state,
    locked = false,
    dirty = false,
}: {
    state: 'all' | 'some' | 'none';
    locked?: boolean;
    dirty?: boolean;
}) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                'inline-flex h-[1.0625rem] w-[1.0625rem] shrink-0 items-center justify-center rounded-[0.25rem] border transition-colors',
                locked
                    ? 'border-slate-200 bg-slate-100 text-slate-400'
                    : state === 'none'
                      ? 'border-slate-300 bg-white text-transparent hover:border-[#ab2523]/70'
                      : 'border-[#ab2523] bg-[#ab2523] text-white',
                dirty && 'ring-2 ring-[#ab2523]/30 ring-offset-1',
            )}
        >
            {state === 'all' && <Check size={12} strokeWidth={3}/>}
            {state === 'some' && <Minus size={12} strokeWidth={3}/>}
        </span>
    );
}

export function RoleFocusedView({
    roles,
    activeRole,
    groups,
    countRoleGranted,
    isGranted,
    isDirtyCell,
    onSelectRole,
    onToggleOne,
    onToggleGroup,
    saving,
}: {
    roles: RoleTemplate[];
    activeRole: RoleTemplate;
    groups: Array<{meta: {key: string; title: string; scope: string}; items: Permission[]}>;
    countRoleGranted: (role: UserRole) => number;
    isGranted: (role: UserRole, code: string) => boolean;
    isDirtyCell: (role: UserRole, code: string) => boolean;
    onSelectRole: (role: UserRole) => void;
    onToggleOne: (role: UserRole, code: string) => void;
    onToggleGroup: (role: UserRole, items: Permission[]) => void;
    saving: boolean;
}) {
    const locked = Boolean(ROLE_META[activeRole.role]?.locked);
    return (
        <div className="min-w-0 w-full space-y-3">
            <div className="flex flex-wrap gap-2">
                {roles.map(r => {
                    const meta = ROLE_META[r.role];
                    const selected = r.role === activeRole.role;
                    return (
                        <button
                            key={r.role}
                            type="button"
                            onClick={() => onSelectRole(r.role)}
                            className={cn(
                                'inline-flex cursor-pointer items-center gap-2 rounded-control border px-3 py-2 text-xs font-semibold transition-colors',
                                selected
                                    ? 'border-primary bg-primary text-white'
                                    : 'border-border bg-card text-slate-700 hover:border-slate-300 hover:bg-slate-50',
                            )}
                        >
                            {meta?.locked && <Lock size={12} aria-hidden="true"/>}
                            <span>{meta?.label ?? displayLabel(r.role)}</span>
                            <span className={cn('rounded-badge px-1.5 py-0.5 text-[0.625rem] tabular-nums', selected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600')}>
                                {countRoleGranted(r.role)}
                            </span>
                        </button>
                    );
                })}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
                {groups.map(({meta, items}) => {
                    const count = items.filter(p => isGranted(activeRole.role, p.code)).length;
                    const groupState = count === items.length ? 'all' : count > 0 ? 'some' : 'none';
                    return (
                        <section key={meta.key} className="overflow-hidden rounded-panel border border-border bg-card">
                            <header className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/90 px-4 py-2.5">
                                <span className="text-[0.6875rem] font-bold uppercase tracking-wide text-primary">{meta.title}</span>
                                <button
                                    type="button"
                                    disabled={locked || saving}
                                    onClick={() => onToggleGroup(activeRole.role, items)}
                                    className="inline-flex cursor-pointer items-center gap-1.5 text-[0.6875rem] font-semibold tabular-nums text-slate-600 disabled:cursor-not-allowed"
                                >
                                    <MatrixCheckbox state={groupState} locked={locked}/>
                                    {count}/{items.length}
                                </button>
                            </header>
                            <ul className="m-0 list-none divide-y divide-slate-100 p-0">
                                {items.map(p => {
                                    const checked = isGranted(activeRole.role, p.code);
                                    const desc = permissionDescription(p);
                                    return (
                                        <li key={p.code}>
                                            <button
                                                type="button"
                                                disabled={locked || saving}
                                                onClick={() => onToggleOne(activeRole.role, p.code)}
                                                className="flex w-full cursor-pointer items-start gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 disabled:cursor-not-allowed"
                                            >
                                                <span className="mt-0.5">
                                                    <MatrixCheckbox state={checked ? 'all' : 'none'} locked={locked} dirty={isDirtyCell(activeRole.role, p.code)}/>
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <strong className="block text-xs font-semibold text-slate-900">{permissionLabel(p.code, p.description)}</strong>
                                                    {desc && <span className="block text-[0.6875rem] text-slate-500">{desc}</span>}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    );
                })}
            </div>
        </div>
    );
}
