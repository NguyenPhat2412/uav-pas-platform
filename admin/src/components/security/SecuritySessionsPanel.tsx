'use client';

import {useState} from 'react';
import {KeyRound, LogOut, Search, ShieldOff} from 'lucide-react';
import {useAuth} from '@/providers/AuthContext';
import {confirmDialog, confirmWithOption} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import {Alert, Button, SystemTable, SystemTableBody, SystemTableHead, SystemTableRow, SystemTableTd, SystemTableTh} from '@/components/ui';
import {EmptyState, ErrorNotice, QueryState} from '@/components/data/WorkspaceState';
import {Pagination} from '@/components/data/Pagination';
import {displayLabel} from '@/lib/presentation';
import {roles} from '@/types/admin';
import {cn} from '@/lib/utils';
import {useSecurityActions, useSecuritySessions} from '@/hooks/useSecurity';
import type {SecurityActionResult, SecuritySession, SessionFilter, SessionState} from '@/types/security.types';

const stateStyle: Record<SessionState, string> = {
    ACTIVE: 'bg-uav-blue-light text-uav-blue',
    EXPIRED: 'bg-slate-100 text-slate-600',
    REVOKED: 'bg-amber-100 text-amber-800',
    NONE: 'bg-slate-100 text-slate-500',
};

export function SecuritySessionsPanel() {
    const {t, formatDate} = useI18n();
    const {user: me} = useAuth();
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<SessionFilter>({page: 0, keyword: '', activeOnly: false});
    const [notice, setNotice] = useState('');
    const query = useSecuritySessions(filter);

    const done = (result: SecurityActionResult) => {
        const parts = [t(`adminSecurity.sessions.done.${result.action}`, {count: result.affectedUsers, tokens: result.refreshTokensRevoked})];
        if (result.includesCurrentUser) parts.push(t('adminSecurity.sessions.done.selfSignedOut'));
        setNotice(parts.join(' '));
    };
    const {revokeUser, revokeAll, resetTwoFactor} = useSecurityActions({onSuccess: done});
    const busy = revokeUser.isPending || revokeAll.isPending || resetTwoFactor.isPending;
    const error = revokeUser.error ?? revokeAll.error ?? resetTwoFactor.error;

    const onRevoke = async (s: SecuritySession) => {
        const self = s.userId === me?.id;
        const message = self ? t('adminSecurity.sessions.confirm.revokeSelf') : t('adminSecurity.sessions.confirm.revokeUser', {name: s.username});
        if (!(await confirmDialog(message))) return;
        setNotice('');
        revokeUser.mutate(s.userId);
    };
    const onRevokeAll = async () => {
        if (!(await confirmDialog(t('adminSecurity.sessions.confirm.revokeAll')))) return;
        setNotice('');
        revokeAll.mutate();
    };
    const onReset2fa = async (s: SecuritySession) => {
        const self = s.userId === me?.id;
        const base = t('adminSecurity.sessions.confirm.reset2fa', {name: s.username});
        const {confirmed, checked} = await confirmWithOption({
            description: self ? `${base}\n\n${t('adminSecurity.sessions.confirm.reset2faSelf')}` : base,
            checkboxLabel: t('adminSecurity.sessions.confirm.reset2faRevoke', {name: s.username}),
            defaultChecked: true,
            variant: 'danger',
        });
        if (!confirmed) return;
        setNotice('');
        resetTwoFactor.mutate({id: s.userId, revoke: checked});
    };

    return <div className="space-y-4">
        <section className="flex flex-wrap items-start gap-4 border border-l-4 border-slate-200 border-l-red-600 bg-white px-5 py-4">
            <div className="min-w-0 flex-1">
                <h2 className="m-0 text-[0.9375rem] font-bold text-slate-900">{t('adminSecurity.sessions.revokeAll.title')}</h2>
                <p className="m-0 mt-1 text-[0.8125rem] text-slate-600">{t('adminSecurity.sessions.revokeAll.description')}</p>
            </div>
            <Button variant="danger" size="sm" onClick={() => void onRevokeAll()} disabled={busy} isLoading={revokeAll.isPending}>
                <LogOut size={15} aria-hidden="true"/>{t('adminSecurity.sessions.revokeAll.action')}</Button>
        </section>

        {notice && <Alert variant="success">{notice}</Alert>}
        <ErrorNotice error={error}/>

        <div className="min-w-0 overflow-hidden bg-transparent">
            <form className="flex flex-wrap items-center gap-2 pb-4" onSubmit={e => {
                e.preventDefault();
                setFilter(f => ({...f, keyword: search.trim(), page: 0}));
            }}>
                <label className="flex min-h-[2.5rem] min-w-[11.25rem] max-w-[20rem] flex-1 items-center gap-2 rounded-control border border-border-input bg-transparent px-2.5 text-slate-500 focus-within:bg-background focus-within:outline-2 focus-within:outline-primary">
                    <Search size={15} aria-hidden="true"/>
                    <span className="sr-only">{t('adminSecurity.sessions.filters.search')}</span>
                    <input className="min-h-[2.375rem] w-full min-w-0 bg-transparent text-sm text-slate-900 outline-none" value={search}
                           placeholder={t('adminSecurity.sessions.filters.searchPlaceholder')} onChange={e => setSearch(e.target.value)}/>
                </label>
                <Button type="submit" size="sm" variant="outline">{t('adminSecurity.sessions.filters.searchButton')}</Button>
                <label className="inline-flex items-center"><span className="sr-only">{t('adminSecurity.sessions.filters.role')}</span>
                    <select className="min-h-[2.5rem] max-w-[12.5rem] rounded-control border border-border-input bg-transparent px-2.5 text-sm text-slate-900" value={filter.role ?? ''}
                            onChange={e => setFilter(f => ({...f, role: e.target.value || undefined, page: 0}))}>
                        <option value="">{t('adminSecurity.sessions.filters.allRoles')}</option>
                        {roles.map(r => <option key={r} value={r}>{displayLabel(r)}</option>)}
                    </select></label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-[0.8125rem] text-slate-700">
                    <input type="checkbox" checked={filter.activeOnly} onChange={e => setFilter(f => ({...f, activeOnly: e.target.checked, page: 0}))}/>
                    {t('adminSecurity.sessions.filters.activeOnly')}</label>
            </form>
            <QueryState query={query}>{query.data && (
                <SystemTable
                    minWidthClass="min-w-[53.75rem]"
                    maxHeightClass="max-h-[calc(100dvh-18.125rem)]"
                    isEmpty={query.data.content.length === 0}
                    empty={<EmptyState title={t('adminSecurity.sessions.empty')}/>}
                >
                    <SystemTableHead>
                        <tr>
                            <SystemTableTh scope="col">{t('adminSecurity.sessions.columns.user')}</SystemTableTh>
                            <SystemTableTh scope="col">{t('adminSecurity.sessions.columns.role')}</SystemTableTh>
                            <SystemTableTh scope="col">{t('adminSecurity.sessions.columns.session')}</SystemTableTh>
                            <SystemTableTh scope="col">{t('adminSecurity.sessions.columns.twoFactor')}</SystemTableTh>
                            <SystemTableTh scope="col">{t('adminSecurity.sessions.columns.lastRevoked')}</SystemTableTh>
                            <SystemTableTh scope="col" align="right">{t('adminSecurity.sessions.columns.actions')}</SystemTableTh>
                        </tr>
                    </SystemTableHead>
                    <SystemTableBody>
                        {query.data.content.map(s => {
                            const self = s.userId === me?.id;
                            return (
                                <SystemTableRow key={s.userId} className="align-top">
                                    <SystemTableTd>
                                        <strong className="block text-slate-900">{s.fullName || s.username}
                                            {self && <span className="ml-1.5 bg-slate-900 px-1.5 py-0.5 text-[0.6562rem] font-semibold text-white">{t('adminSecurity.sessions.you')}</span>}</strong>
                                        <span className="block text-xs text-slate-500">{s.username} · {s.email}</span>
                                    </SystemTableTd>
                                    <SystemTableTd className="text-slate-700">{displayLabel(s.role)}</SystemTableTd>
                                    <SystemTableTd>
                                        <span className={cn('inline-block px-1.5 py-0.5 text-[0.7188rem] font-semibold', stateStyle[s.sessionState])}>
                                            {t(`adminSecurity.sessions.state.${s.sessionState}`)}</span>
                                        {s.sessionCreatedAt && <span className="mt-1 block text-xs text-slate-500">{t('adminSecurity.sessions.signedIn', {time: formatDate(s.sessionCreatedAt)})}</span>}
                                        {s.sessionExpiresAt && <span className="block text-xs text-slate-500">{t('adminSecurity.sessions.expires', {time: formatDate(s.sessionExpiresAt)})}</span>}
                                    </SystemTableTd>
                                    <SystemTableTd>
                                        {s.twoFactorEnabled
                                            ? <span className="inline-flex items-center gap-1 bg-uav-blue-light px-1.5 py-0.5 text-[0.7188rem] font-semibold text-uav-blue">
                                                <KeyRound size={12} aria-hidden="true"/>{t(`adminSecurity.sessions.twoFactorMethod.${s.twoFactorMethod ?? 'EMAIL'}`)}</span>
                                            : <span className="inline-block bg-slate-100 px-1.5 py-0.5 text-[0.7188rem] font-semibold text-slate-500">{t('adminSecurity.sessions.twoFactorOff')}</span>}
                                    </SystemTableTd>
                                    <SystemTableTd className="text-slate-500">{s.sessionsRevokedAt
                                        ? t('adminSecurity.sessions.revokedBy', {time: formatDate(s.sessionsRevokedAt), name: s.sessionsRevokedBy ?? '—'})
                                        : '—'}</SystemTableTd>
                                    <SystemTableTd align="right">
                                        <div className="flex flex-wrap justify-end gap-1">
                                            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void onRevoke(s)}
                                                    aria-label={t('adminSecurity.sessions.actions.revoke')}
                                                    title={self ? `${t('adminSecurity.sessions.actions.revoke')} — ${t('adminSecurity.sessions.selfWarning')}` : t('adminSecurity.sessions.actions.revoke')}
                                                    className="h-8 w-8 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground">
                                                <LogOut size={14} aria-hidden="true"/>
                                            </Button>
                                            {s.twoFactorEnabled && (
                                                <Button size="sm" variant="ghost" disabled={busy} onClick={() => void onReset2fa(s)}
                                                        aria-label={t('adminSecurity.sessions.actions.reset2fa')}
                                                        title={t('adminSecurity.sessions.actions.reset2fa')}
                                                        className="h-8 w-8 shrink-0 border-0 bg-transparent px-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground">
                                                    <ShieldOff size={14} aria-hidden="true"/>
                                                </Button>
                                            )}
                                        </div>
                                    </SystemTableTd>
                                </SystemTableRow>
                            );
                        })}
                    </SystemTableBody>
                </SystemTable>
            )}</QueryState>
        </div>
        {query.data && <Pagination page={query.data.page} totalPages={query.data.totalPages} total={query.data.totalElements}
                                   onChange={page => setFilter(f => ({...f, page}))}/>}
    </div>;
}
