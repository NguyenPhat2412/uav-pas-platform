'use client';

import {useRef, useState, type FormEvent} from 'react';
import {Copy, KeyRound, Plus, RefreshCcwDot, Trash2, X} from 'lucide-react';
import {useDialogFocusTrap} from '@/hooks/useDialogFocusTrap';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import {ErrorNotice} from '@/components/data/WorkspaceState';
import {RequiredMark} from '@/components/shared/RequiredMark';
import {
    Switch,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {cn} from '@/lib/utils';
import type {WebhookEndpointItem} from '@/types/admin';
import {useCreateWebhook, useWebhookSubscriptionMutations} from '@/hooks/useWebhooks';
import {
    canSubmitWebhookSubscription,
    createWebhookSubscriptionDraft,
    generateWebhookSecret,
    toWebhookSubscriptionPayload,
    WEBHOOK_EVENTS,
    webhookFieldErrors,
} from '@/forms/webhook-form';
import {WebhookSecretDialog} from '@/components/webhook/WebhookSecretDialog';

export function WebhookSubscriptions({items, onChanged}: { items: WebhookEndpointItem[]; onChanged: () => void }) {
    const {t} = useI18n();
    const [creating, setCreating] = useState(false);
    // The rotated secret is held only in component state until the reveal dialog closes.
    const [revealed, setRevealed] = useState<{ name: string; secret: string } | null>(null);
    const {toggle, remove, rotate} = useWebhookSubscriptionMutations({
        onChanged,
        onRotated: (result, item) => setRevealed({name: item.name, secret: result.secretKey}),
    });
    const busy = toggle.isPending || remove.isPending || rotate.isPending;

    return <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold">{t('admin.webhooks.subscriptions')}</h3>
            <button type="button" onClick={() => setCreating(true)}
                    className="inline-flex h-9 items-center gap-1.5 bg-primary px-3 text-[0.8125rem] font-semibold text-primary-foreground hover:opacity-90">
                <Plus size={15} aria-hidden="true"/>{t('admin.webhooks.crud.add')}
            </button>
        </div>
        <ErrorNotice error={toggle.error || remove.error || rotate.error}/>
        <SystemTable
            minWidthClass="min-w-[47.5rem]"
            maxHeightClass="max-h-[21.25rem]"
            isEmpty={items.length === 0}
            empty={
                <p className="rounded-panel border border-dashed border-slate-300 px-4 py-8 text-center text-[0.8125rem] text-slate-500">
                    {t('admin.webhooks.noSubscriptions')}
                </p>
            }
        >
            <SystemTableHead>
                <tr>
                    <SystemTableTh>{t('admin.webhooks.crud.colName')}</SystemTableTh>
                    <SystemTableTh>{t('admin.webhooks.crud.colEvents')}</SystemTableTh>
                    <SystemTableTh className="w-32">{t('admin.webhooks.crud.colActive')}</SystemTableTh>
                    <SystemTableTh align="right" className="w-28">{t('admin.webhooks.col.actions')}</SystemTableTh>
                </tr>
            </SystemTableHead>
            <SystemTableBody>
                {items.map(item => (
                    <SystemTableRow key={item.id} className="align-top">
                        <SystemTableTd>
                            <strong className="block text-slate-900">{item.name}</strong>
                            <span className="block break-all font-mono text-xs text-slate-500">{item.targetUrl}</span>
                            <span className="mt-0.5 block font-mono text-[0.6875rem] text-slate-400" title={t('adminCommerce.webhooks.maskedSecret')}>{item.secretKey}</span>
                        </SystemTableTd>
                        <SystemTableTd>
                            <div className="flex flex-wrap gap-1">
                                {item.eventsSubscribed.split(',').map(e => e.trim()).filter(Boolean).map(e =>
                                    <span key={e} className="bg-slate-100 px-1.5 py-0.5 font-mono text-[0.6875rem] text-slate-700">{e}</span>)}
                            </div>
                        </SystemTableTd>
                        <SystemTableTd>
                            <Switch
                                checked={item.isActive}
                                disabled={busy}
                                aria-label={t('admin.webhooks.crud.toggleLabel', {name: item.name})}
                                label={item.isActive ? t('admin.webhooks.subscriptionOn') : t('admin.webhooks.subscriptionOff')}
                                onCheckedChange={(nextActive) => toggle.mutate({id: item.id, active: nextActive})}
                            />
                        </SystemTableTd>
                        <SystemTableTd align="right" className="whitespace-nowrap">
                            <button type="button" disabled={busy} aria-label={t('adminCommerce.webhooks.rotate', {name: item.name})}
                                    title={t('adminCommerce.webhooks.rotate', {name: item.name})}
                                    onClick={() => void (async () => {
                                        if (await confirmDialog(t('adminCommerce.webhooks.rotateConfirm', {name: item.name}))) rotate.mutate(item);
                                    })()}
                                    className="p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"><RefreshCcwDot size={16}/></button>
                            <button type="button" disabled={busy} aria-label={t('admin.webhooks.crud.delete', {name: item.name})}
                                    onClick={() => void (async () => {
                                        if (await confirmDialog(t('admin.webhooks.crud.deleteConfirm', {name: item.name}))) remove.mutate(item.id);
                                    })()}
                                    className="p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"><Trash2 size={16}/></button>
                        </SystemTableTd>
                    </SystemTableRow>
                ))}
            </SystemTableBody>
        </SystemTable>
        {revealed && <WebhookSecretDialog name={revealed.name} secret={revealed.secret} onClose={() => setRevealed(null)}/>}
        {creating && <CreateDialog onClose={() => setCreating(false)} onCreated={() => {
            setCreating(false);
            onChanged();
        }}/>}
    </section>;
}

function CreateDialog({onClose, onCreated}: { onClose: () => void; onCreated: () => void }) {
    const {t} = useI18n();
    const dialogRef = useRef<HTMLFormElement>(null);
    useDialogFocusTrap(dialogRef, true, onClose);
    const [draft, setDraft] = useState(createWebhookSubscriptionDraft);
    const create = useCreateWebhook();
    const fieldErrors = webhookFieldErrors(create.error);
    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (create.isPending) return;
        try {
            await create.mutateAsync(toWebhookSubscriptionPayload(draft));
            onCreated();
        } catch {/* Shown below. */
        }
    };
    const field = 'mt-1 w-full border border-slate-200 px-3 py-2 text-[0.8125rem] font-normal focus:border-primary focus:outline-none aria-[invalid=true]:border-danger';
    return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4" role="presentation"
                onMouseDown={e => e.target === e.currentTarget && onClose()}>
        <form ref={dialogRef} noValidate role="dialog" aria-modal="true" aria-labelledby="create-webhook-title" onSubmit={e => void submit(e)}
              className="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col gap-4 overflow-y-auto bg-white p-6 shadow-2xl">
            <header className="flex items-center justify-between">
                <h2 id="create-webhook-title" className="text-lg font-bold">{t('admin.webhooks.crud.title')}</h2>
                <button type="button" onClick={onClose} aria-label={t('admin.webhooks.crud.cancel')} className="p-1 text-slate-400 hover:bg-slate-100"><X size={18}/></button>
            </header>
            <label className="text-[0.8125rem] font-semibold text-slate-600">{t('admin.webhooks.crud.name')}<RequiredMark/>
                <input aria-required aria-invalid={Boolean(fieldErrors?.name)} autoFocus value={draft.name} onChange={e => setDraft(prev => ({...prev, name: e.target.value}))} className={field}/>
                {fieldErrors?.name && <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.name}</span>}</label>
            <label className="text-[0.8125rem] font-semibold text-slate-600">{t('admin.webhooks.crud.url')}<RequiredMark/>
                <input aria-required aria-invalid={Boolean(fieldErrors?.targetUrl)} type="url" value={draft.targetUrl} onChange={e => setDraft(prev => ({...prev, targetUrl: e.target.value}))} className={cn(field, 'font-mono')}/>
                {fieldErrors?.targetUrl ? <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.targetUrl}</span> :
                    <span className="mt-1 block text-xs font-normal text-slate-500">{t('admin.webhooks.crud.urlHint')}</span>}</label>
            <label className="text-[0.8125rem] font-semibold text-slate-600">{t('admin.webhooks.crud.secret')}<RequiredMark/>
                <span className="mt-1 flex gap-2">
                    <input aria-required aria-invalid={Boolean(fieldErrors?.secretKey)} value={draft.secretKey} onChange={e => setDraft(prev => ({...prev, secretKey: e.target.value}))} className={cn(field, 'mt-0 font-mono')}/>
                    <button type="button" onClick={() => setDraft(prev => ({...prev, secretKey: generateWebhookSecret()}))} title={t('admin.webhooks.crud.regenerate')}
                            className="inline-flex items-center gap-1 border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50">
                        <KeyRound size={14} aria-hidden="true"/>{t('admin.webhooks.crud.regenerate')}</button>
                    <button type="button" onClick={() => void navigator.clipboard?.writeText(draft.secretKey).catch(() => undefined)}
                            title={t('adminCommerce.webhooks.secret.copy')} aria-label={t('adminCommerce.webhooks.secret.copy')}
                            className="inline-flex items-center border border-slate-200 px-2.5 text-slate-600 hover:bg-slate-50">
                        <Copy size={14} aria-hidden="true"/></button>
                </span>
                {fieldErrors?.secretKey && <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.secretKey}</span>}
                <span className="mt-1 block text-xs font-normal text-amber-700">{t('adminCommerce.webhooks.createSecretHint')}</span>
                <span className="mt-1 block text-xs font-normal text-slate-500">{t('admin.webhooks.crud.secretHint')}</span></label>
            <fieldset className="text-[0.8125rem]">
                <legend className="font-semibold text-slate-600">{t('admin.webhooks.crud.events')}<RequiredMark/></legend>
                <div className="mt-1 grid gap-1.5 sm:grid-cols-2">{WEBHOOK_EVENTS.map(event => <label key={event} className="flex items-center gap-2">
                    <input type="checkbox" checked={draft.events.includes(event)}
                           onChange={e => setDraft(prev => ({
                               ...prev,
                               events: e.target.checked ? [...prev.events, event] : prev.events.filter(x => x !== event),
                           }))}/>
                    <span className="font-mono text-xs">{event}</span>
                </label>)}</div>
                {fieldErrors?.eventsSubscribed && <span className="mt-1 block text-xs font-normal text-danger">{fieldErrors.eventsSubscribed}</span>}
            </fieldset>
            {create.error && !fieldErrors && <ErrorNotice error={create.error}/>}
            <footer className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className="h-9 border border-slate-200 px-4 text-[0.8125rem] font-medium text-slate-600 hover:bg-slate-50">
                    {t('admin.webhooks.crud.cancel')}</button>
                <button type="submit" disabled={create.isPending || !canSubmitWebhookSubscription(draft)}
                        className="h-9 bg-primary px-4 text-[0.8125rem] font-semibold text-primary-foreground disabled:opacity-50">{t('admin.webhooks.crud.submit')}</button>
            </footer>
        </form>
    </div>;
}
