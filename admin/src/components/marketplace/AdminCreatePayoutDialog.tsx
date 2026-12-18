'use client';

import {useId, useState, type FormEvent} from 'react';
import {Landmark} from 'lucide-react';
import {Alert, Button, ModalDialog, OptionalMark, RequiredMark} from '@/components/ui';
import {useCreateAdminPayout} from '@/hooks/useAdminMarketplace';
import {formatMarketplaceVnd, sanitizeMarketplaceText, toUserFacingAdminError} from '@/forms/admin-marketplace-form';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {AdminProviderWalletRow} from '@/types/marketplace.types';

export interface AdminCreatePayoutDialogProps {
    open: boolean;
    onClose: () => void;
    wallets: AdminProviderWalletRow[];
}

const INPUT_CLASS =
    'h-[2.25rem] min-w-0 w-full rounded-control border border-border-input bg-card px-3 text-[0.8125rem] text-foreground placeholder:text-outline transition-colors duration-150 outline-none focus:border-primary focus:ring-2 focus:ring-ring/20 disabled:bg-slate-100 disabled:text-slate-500';

export function AdminCreatePayoutDialog({open, onClose, wallets}: AdminCreatePayoutDialogProps) {
    const {t} = useI18n();
    const createPayout = useCreateAdminPayout();
    const idPrefix = useId();
    const formId = `${idPrefix}-form`;
    const [selectedProviderId, setSelectedProviderId] = useState('');
    const [amountInput, setAmountInput] = useState('');
    const [bankTransferRef, setBankTransferRef] = useState('');
    const [adminNote, setAdminNote] = useState('');
    const [localError, setLocalError] = useState<string | null>(null);

    const selectedWallet = wallets.find(w => String(w.providerId) === selectedProviderId) ?? null;
    const availableVnd = Math.max(0, Math.floor(Number(selectedWallet?.availableBalanceVnd ?? 0)));
    const bankConfigured = Boolean(
        selectedWallet?.bankName?.trim() && selectedWallet?.bankAccountNumber?.trim() && selectedWallet?.bankAccountHolder?.trim(),
    );
    const walletBlocked = Boolean(selectedWallet && (!bankConfigured || availableVnd <= 0));
    const submitDisabled = createPayout.isPending || !selectedWallet || walletBlocked;

    const resetAndClose = () => {
        setSelectedProviderId('');
        setAmountInput('');
        setBankTransferRef('');
        setAdminNote('');
        setLocalError(null);
        onClose();
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setLocalError(null);
        if (!selectedWallet || walletBlocked) return;

        const parsedAmount = Number(amountInput);
        if (!Number.isFinite(parsedAmount) || parsedAmount < 1000 || parsedAmount > availableVnd) {
            setLocalError(t('adminCommerce.marketplace.payouts.createModal.invalidAmount'));
            return;
        }
        try {
            const created = await createPayout.mutateAsync({
                providerId: selectedWallet.providerId,
                amountVnd: Math.floor(parsedAmount),
                bankTransferRef: bankTransferRef.trim() || undefined,
                adminNote: adminNote.trim() || undefined,
            });
            toast.success(t('adminCommerce.marketplace.payouts.createModal.createdToast', {code: created.code}));
            resetAndClose();
        } catch (err) {
            setLocalError(toUserFacingAdminError(err, t('adminCommerce.marketplace.payouts.processError')));
        }
    };

    const walletOptionLabel = (w: AdminProviderWalletRow) => {
        const bank = w.bankName && w.bankAccountNumber ? ` · ${w.bankName} · ${w.bankAccountNumber}` : '';
        return `${sanitizeMarketplaceText(w.providerDisplayName || w.displayName)} · ${t('adminCommerce.marketplace.payouts.summary.available')}: ${formatMarketplaceVnd(w.availableBalanceVnd)}${bank}`;
    };

    return (
        <ModalDialog
            open={open}
            onClose={resetAndClose}
            title={t('adminCommerce.marketplace.payouts.createModal.title')}
            closeLabel={t('adminCommerce.marketplace.close')}
            maxWidth="md"
            footer={
                <>
                    <Button type="button" variant="outline" size="sm" onClick={resetAndClose}>{t('adminCommerce.marketplace.close')}</Button>
                    <Button type="submit" form={formId} size="sm" disabled={submitDisabled}>{t('adminCommerce.marketplace.payouts.createModal.submitBtn')}</Button>
                </>
            }
        >
            <form id={formId} onSubmit={handleSubmit} className="space-y-4">
                {localError && <Alert variant="error" className="text-xs">{localError}</Alert>}

                <div className="flex flex-col gap-1.5">
                    <label htmlFor={`${idPrefix}-partner`} className="block text-xs font-medium text-foreground">
                        {t('adminCommerce.marketplace.payouts.createModal.partnerLabel')}<RequiredMark/>
                    </label>
                    <select
                        id={`${idPrefix}-partner`}
                        required
                        value={selectedProviderId}
                        onChange={e => { setSelectedProviderId(e.target.value); setAmountInput(''); setLocalError(null); }}
                        className={INPUT_CLASS}
                    >
                        <option value="">{t('adminCommerce.marketplace.payouts.createModal.partnerPlaceholder')}</option>
                        {wallets.map(w => (
                            <option key={w.providerId} value={String(w.providerId)}>{walletOptionLabel(w)}</option>
                        ))}
                    </select>
                </div>

                {selectedWallet && (
                    <div className="space-y-2 rounded-control border border-border bg-slate-50 px-3 py-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-medium text-on-surface tabular-nums">
                                <Landmark size={13} className="shrink-0 text-muted" aria-hidden="true"/>
                                {bankConfigured
                                    ? `${selectedWallet.bankName} · ${selectedWallet.bankAccountNumber}`
                                    : t('adminCommerce.marketplace.providers.bankMissing')}
                            </span>
                            <span className="font-semibold text-primary tabular-nums">{formatMarketplaceVnd(availableVnd)}</span>
                        </div>
                        {selectedWallet.bankAccountHolder && (
                            <p className="m-0 text-[0.6875rem] text-muted">{sanitizeMarketplaceText(selectedWallet.bankAccountHolder)}</p>
                        )}
                        {walletBlocked && (
                            <Alert variant="warning" className="p-2.5 text-xs">
                                {t('adminCommerce.marketplace.payouts.createModal.bankMissingWarn')}
                            </Alert>
                        )}
                    </div>
                )}

                <div className="flex flex-col gap-1.5">
                    <label htmlFor={`${idPrefix}-amount`} className="block text-xs font-medium text-foreground">
                        {t('adminCommerce.marketplace.payouts.createModal.amountLabel')}<RequiredMark/>
                    </label>
                    <div className="flex items-center gap-2">
                        <input
                            id={`${idPrefix}-amount`}
                            type="number"
                            min={1000}
                            max={availableVnd > 0 ? availableVnd : undefined}
                            step={1000}
                            required
                            disabled={!selectedWallet || walletBlocked}
                            value={amountInput}
                            onChange={e => { setAmountInput(e.target.value); setLocalError(null); }}
                            className={`${INPUT_CLASS} tabular-nums`}
                        />
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={!selectedWallet || walletBlocked}
                            onClick={() => { setAmountInput(String(availableVnd)); setLocalError(null); }}
                            className="shrink-0 whitespace-nowrap"
                        >
                            {t('adminCommerce.marketplace.payouts.createModal.presetMax')}
                        </Button>
                    </div>
                </div>

                <div className="flex flex-col gap-1.5">
                    <label htmlFor={`${idPrefix}-ref`} className="block text-xs font-medium text-foreground">
                        {t('adminCommerce.marketplace.payouts.createModal.refLabel')}<OptionalMark/>
                    </label>
                    <input
                        id={`${idPrefix}-ref`}
                        type="text"
                        maxLength={120}
                        value={bankTransferRef}
                        onChange={e => setBankTransferRef(e.target.value)}
                        placeholder={t('adminCommerce.marketplace.payouts.createModal.refPlaceholder')}
                        className={`${INPUT_CLASS} font-mono`}
                    />
                    <p className="m-0 text-[0.6875rem] text-muted">{t('adminCommerce.marketplace.payouts.createModal.refHint')}</p>
                </div>

                <div className="flex flex-col gap-1.5">
                    <label htmlFor={`${idPrefix}-note`} className="block text-xs font-medium text-foreground">
                        {t('adminCommerce.marketplace.payouts.createModal.noteLabel')}<OptionalMark/>
                    </label>
                    <input
                        id={`${idPrefix}-note`}
                        type="text"
                        maxLength={500}
                        value={adminNote}
                        onChange={e => setAdminNote(e.target.value)}
                        placeholder={t('adminCommerce.marketplace.payouts.createModal.notePlaceholder')}
                        className={INPUT_CLASS}
                    />
                </div>
            </form>
        </ModalDialog>
    );
}
