'use client';

import React, {useEffect, useId, useRef, useState} from 'react';
import {Check, Copy, KeyRound, Plus, ShieldOff, TriangleAlert} from 'lucide-react';
import {AdminPage} from '@/components/layout/AdminPage';
import {QueryState} from '@/components/data/WorkspaceState';
import {
    Button,
    OptionalMark,
    RequiredMark,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {stripFieldLabelMarker} from '@/components/shared/RequiredMark';
import {useI18n} from '@/providers/I18nContext';
import {cn} from '@/lib/utils';
import type {CreatedDeviceKey, DeviceKey} from '@/types/device-key.types';
import {
    canSubmitDeviceKeyCreate,
    deviceKeyFieldErrors,
    emptyDeviceKeyCreateDraft,
    toDeviceKeyCreatePayload,
} from '@/forms/device-key-form';
import {useCreateDeviceKey, useDeviceKeys, useDeviceKeyUavOptions, useRevokeDeviceKey} from '@/hooks/useDeviceKeys';
import {readableErrorText} from '@/lib/api';

interface UavOption {
    id: number;
    serialNumber: string;
    model: string;
}

const statusTone: Record<DeviceKey['status'], string> = {
    ACTIVE: 'bg-slate-100 text-slate-800 border-slate-300',
    EXPIRED: 'bg-amber-50 text-amber-700 border-amber-200',
    REVOKED: 'bg-slate-100 text-slate-500 border-slate-200',
};

function Modal({title, onClose, children}: { title: string; onClose: () => void; children: React.ReactNode }) {
    const ref = useRef<HTMLDialogElement>(null);
    const labelId = useId();
    useEffect(() => {
        const dialog = ref.current;
        const previous = document.activeElement as HTMLElement | null;
        dialog?.showModal();
        return () => {
            dialog?.close();
            previous?.focus();
        };
    }, []);
    return <dialog ref={ref} aria-labelledby={labelId}
                   onCancel={event => {
                       event.preventDefault();
                       onClose();
                   }}
                   className="m-auto w-[min(32.5rem,calc(100vw-2rem))] rounded-overlay border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-slate-900/40">
        <header className="border-b border-border px-5 py-4">
            <h2 id={labelId} className="m-0 text-base font-bold text-slate-900">{title}</h2>
        </header>
        <div className="flex flex-col gap-4 px-5 py-4">{children}</div>
    </dialog>;
}

function AdminDeviceKeysContent() {
    const {t, formatDate} = useI18n();
    const {query, refresh} = useDeviceKeys();
    const uavQuery = useDeviceKeyUavOptions();
    const [creating, setCreating] = useState(false);
    const [created, setCreated] = useState<CreatedDeviceKey | null>(null);
    const [revoking, setRevoking] = useState<DeviceKey | null>(null);
    const [showRevoked, setShowRevoked] = useState(false);

    const revoke = useRevokeDeviceKey({onSuccess: () => setRevoking(null)});

    const date = (value: string | null) => value ? formatDate(value, {dateStyle: 'medium', timeStyle: 'short'}) : '—';
    const keys = (query.data ?? []).filter(k => showRevoked || k.status !== 'REVOKED');

    return <div className="space-y-5 pb-12">
        <div className="flex flex-col gap-3 rounded-panel border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
                <p className="m-0 text-sm text-slate-700">{t('adminPlatform.deviceKeys.intro')}</p>
            </div>
            <Button onClick={() => setCreating(true)} leftIcon={<Plus size={16}/>}>{t('adminPlatform.deviceKeys.create')}</Button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600">
            <input type="checkbox" checked={showRevoked} onChange={e => setShowRevoked(e.target.checked)}/>
            {t('adminPlatform.deviceKeys.showRevoked')}
        </label>

        <QueryState query={query}>
            <SystemTable
                minWidthClass="min-w-[47.5rem]"
                isEmpty={keys.length === 0}
                empty={
                    <div className="border-y border-dashed border-border bg-transparent p-8 text-center text-sm text-slate-500">
                        <KeyRound className="mx-auto mb-2 text-slate-400" size={22} aria-hidden="true"/>{t('adminPlatform.deviceKeys.empty')}
                    </div>
                }
            >
                <SystemTableHead>
                    <tr>
                        <SystemTableTh scope="col">{t('adminPlatform.deviceKeys.columns.name')}</SystemTableTh>
                        <SystemTableTh scope="col">{t('adminPlatform.deviceKeys.columns.key')}</SystemTableTh>
                        <SystemTableTh scope="col">{t('adminPlatform.deviceKeys.columns.uav')}</SystemTableTh>
                        <SystemTableTh scope="col">{t('adminPlatform.deviceKeys.columns.status')}</SystemTableTh>
                        <SystemTableTh scope="col">{t('adminPlatform.deviceKeys.columns.lastUsed')}</SystemTableTh>
                        <SystemTableTh scope="col">{t('adminPlatform.deviceKeys.columns.expires')}</SystemTableTh>
                        <SystemTableTh scope="col" align="right"><span className="sr-only">{t('adminPlatform.deviceKeys.columns.actions')}</span></SystemTableTh>
                    </tr>
                </SystemTableHead>
                <SystemTableBody>
                    {keys.map(k => (
                        <SystemTableRow key={k.id} className={cn(k.status === 'REVOKED' && 'text-slate-400')}>
                            <SystemTableTd>
                                <div className="font-semibold text-slate-900">{k.name}</div>
                                <div className="text-xs text-slate-500">{t('adminPlatform.deviceKeys.createdBy', {user: k.createdBy, date: date(k.createdAt)})}</div>
                            </SystemTableTd>
                            <SystemTableTd className="font-mono">{k.keyPrefix}…</SystemTableTd>
                            <SystemTableTd>{k.uavId ? (k.uavSerialNumber ?? `#${k.uavId}`) : <span className="text-amber-700">{t('adminPlatform.deviceKeys.anyUav')}</span>}</SystemTableTd>
                            <SystemTableTd>
                                <span className={cn('inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold', statusTone[k.status])}>
                                    {t(`adminPlatform.deviceKeys.status.${k.status}`)}
                                </span>
                            </SystemTableTd>
                            <SystemTableTd className="tabular-nums">{k.lastUsedAt ? date(k.lastUsedAt) : t('adminPlatform.deviceKeys.never')}</SystemTableTd>
                            <SystemTableTd className="tabular-nums">{k.expiresAt ? date(k.expiresAt) : t('adminPlatform.deviceKeys.noExpiry')}</SystemTableTd>
                            <SystemTableTd align="right">
                                {k.status !== 'REVOKED' && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setRevoking(k)}
                                        aria-label={t('adminPlatform.deviceKeys.revoke')}
                                        title={t('adminPlatform.deviceKeys.revoke')}
                                        className="h-8 w-8 shrink-0 px-0"
                                    >
                                        <ShieldOff size={14} aria-hidden="true"/>
                                    </Button>
                                )}
                            </SystemTableTd>
                        </SystemTableRow>
                    ))}
                </SystemTableBody>
            </SystemTable>
        </QueryState>

        {creating && <CreateKeyDialog uavs={uavQuery.data?.content ?? []}
                                      onClose={() => setCreating(false)}
                                      onCreated={result => {
                                          setCreating(false);
                                          setCreated(result);
                                          void refresh();
                                      }}/>}
        {created && <ShowKeyDialog created={created} onClose={() => setCreated(null)}/>}
        {revoking && <Modal title={t('adminPlatform.deviceKeys.revokeTitle')} onClose={() => setRevoking(null)}>
            <p className="m-0 text-sm text-slate-700">{t('adminPlatform.deviceKeys.revokeConfirm', {name: revoking.name, prefix: revoking.keyPrefix})}</p>
            {revoke.error && <p role="alert" className="m-0 text-sm text-red-700">{readableErrorText(revoke.error.message)}</p>}
            <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setRevoking(null)}>{t('adminPlatform.common.cancel')}</Button>
                <Button variant="danger" isLoading={revoke.isPending} onClick={() => revoke.mutate(revoking.id)}>{t('adminPlatform.deviceKeys.revoke')}</Button>
            </div>
        </Modal>}
    </div>;
}

function CreateKeyDialog({uavs, onClose, onCreated}: {
    uavs: UavOption[];
    onClose: () => void;
    onCreated: (created: CreatedDeviceKey) => void
}) {
    const {t} = useI18n();
    const [draft, setDraft] = useState(emptyDeviceKeyCreateDraft);
    const create = useCreateDeviceKey({onSuccess: onCreated});
    const fieldErrors = deviceKeyFieldErrors(create.error);
    const input = 'min-h-[2.5rem] w-full rounded-control border border-border-input bg-slate-50 px-2.5 text-sm text-slate-900 focus:border-primary focus:outline-none aria-[invalid=true]:border-danger';
    return <Modal title={t('adminPlatform.deviceKeys.createTitle')} onClose={onClose}>
        <form noValidate className="flex flex-col gap-4" onSubmit={event => {
            event.preventDefault();
            if (create.isPending) return;
            if (canSubmitDeviceKeyCreate(draft)) {
                create.mutate(toDeviceKeyCreatePayload(draft));
            }
        }}>
            <label className="flex flex-col gap-1 text-sm font-semibold text-slate-800">
                <span>{t('adminPlatform.deviceKeys.form.name')}<RequiredMark/></span>
                <input className={input} aria-required aria-invalid={Boolean(fieldErrors?.name)} value={draft.name} autoFocus
                       onChange={e => setDraft(prev => ({...prev, name: e.target.value}))}
                       placeholder={t('adminPlatform.deviceKeys.form.namePlaceholder')}/>
                {fieldErrors?.name && <span className="block text-xs text-red-700">{fieldErrors.name}</span>}
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold text-slate-800">
                <span>{t('adminPlatform.deviceKeys.form.uav')}<OptionalMark/></span>
                <select className={input} aria-invalid={Boolean(fieldErrors?.uavId)} value={draft.uavId}
                        onChange={e => setDraft(prev => ({...prev, uavId: e.target.value}))}>
                    <option value="">{t('adminPlatform.deviceKeys.anyUav')}</option>
                    {uavs.map(u => <option key={u.id} value={u.id}>{u.serialNumber} · {u.model}</option>)}
                </select>
                {fieldErrors?.uavId && <span className="block text-xs text-red-700">{fieldErrors.uavId}</span>}
                <span className="block text-xs font-normal text-slate-500">{t('adminPlatform.deviceKeys.form.uavHint')}</span>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold text-slate-800">
                <span>{stripFieldLabelMarker(t('adminPlatform.deviceKeys.form.expiresAt'))}<OptionalMark/></span>
                <input type="datetime-local" className={input} aria-invalid={Boolean(fieldErrors?.expiresAt)} value={draft.expiresAt}
                       onChange={e => setDraft(prev => ({...prev, expiresAt: e.target.value}))}/>
                <span className="block text-xs font-normal text-slate-500">{t('adminPlatform.deviceKeys.form.expiresHint')}</span>
                {fieldErrors?.expiresAt && <span className="block text-xs text-red-700">{fieldErrors.expiresAt}</span>}
            </label>
            {create.error && !fieldErrors &&
                <p role="alert" className="m-0 text-sm text-red-700">{readableErrorText(create.error.message)}</p>}
            <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={onClose}>{t('adminPlatform.common.cancel')}</Button>
                <Button type="submit" isLoading={create.isPending} disabled={!canSubmitDeviceKeyCreate(draft)}>{t('adminPlatform.deviceKeys.create')}</Button>
            </div>
        </form>
    </Modal>;
}

function ShowKeyDialog({created, onClose}: { created: CreatedDeviceKey; onClose: () => void }) {
    const {t} = useI18n();
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(created.secret);
            setCopied(true);
        } catch {
            setCopied(false);
        }
    };
    return <Modal title={t('adminPlatform.deviceKeys.createdTitle')} onClose={onClose}>
        <p className="m-0 flex items-start gap-2 rounded-panel border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true"/>{t('adminPlatform.deviceKeys.onceWarning')}
        </p>
        <div className="flex items-stretch gap-2">
            <input readOnly value={created.secret} aria-label={t('adminPlatform.deviceKeys.secretLabel')}
                   onFocus={e => e.currentTarget.select()}
                   className="min-h-[2.5rem] min-w-0 flex-1 rounded-control border border-border-input bg-slate-50 px-2.5 font-mono text-xs text-slate-900"/>
            <Button variant="outline" onClick={() => void copy()} leftIcon={copied ? <Check size={14}/> : <Copy size={14}/>}>
                {copied ? t('adminPlatform.deviceKeys.copied') : t('adminPlatform.deviceKeys.copy')}
            </Button>
        </div>
        <p className="m-0 text-xs text-slate-500">{t('adminPlatform.deviceKeys.usage')}</p>
        <div className="flex justify-end">
            <Button onClick={onClose}>{t('adminPlatform.deviceKeys.done')}</Button>
        </div>
    </Modal>;
}

export default function AdminDeviceKeysPage() {
    return <AdminPage title="adminPlatform.deviceKeys.title" permission="USER_PERMISSION_MANAGE" activeResource="device-keys">
        <AdminDeviceKeysContent/>
    </AdminPage>;
}
