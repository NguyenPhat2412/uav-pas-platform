'use client';

import {useState} from 'react';
import {CheckCircle2, RefreshCcw} from 'lucide-react';
import {ErrorNotice} from '@/components/data/WorkspaceState';
import {BankAccountForm} from '@/components/profile/BankAccountForm';
import {Button} from '@/components/ui';
import {shortBankAccount} from '@/forms/bank-account-form';
import {useChooseRefundAccount, useMissionRefund} from '@/hooks/useCustomerBilling';
import {useBankAccounts} from '@/hooks/useProfile';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {Mission} from '@/types/mission.types';

/** Shows a cancelled order's owner how much comes back and lets them pick which saved account receives it. */
export function RefundCard({mission}: { mission: Mission }) {
    const {t, formatCurrency, formatDate} = useI18n();
    const owed = mission.billingStatus === 'REFUND_PENDING' || mission.billingStatus === 'REFUNDED';
    const query = useMissionRefund(mission.id, mission.billingStatus, owed);
    const refund = query.data;
    const pending = refund?.status === 'PENDING';
    const accounts = useBankAccounts(pending);
    const choose = useChooseRefundAccount();
    const [adding, setAdding] = useState(false);

    if (!owed) return null;
    if (query.error) return <ErrorNotice error={query.error}/>;
    if (!refund) return null;

    if (!pending) {
        return (
            <section className="flex items-start gap-3 border-b border-border bg-slate-50 p-4 md:px-5" role="status">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-slate-700" aria-hidden="true"/>
                <div className="text-sm text-slate-800">
                    <strong className="block">{t('refunds.done', {amount: formatCurrency(refund.amountVnd)})}</strong>
                    {refund.bankName && refund.bankAccountNumber && (
                        <span className="block">{t('refunds.sentTo', {account: shortBankAccount(refund.bankName, refund.bankAccountNumber)})}</span>
                    )}
                    <span className="block text-xs text-slate-600">
                        {t('refunds.reference', {reference: refund.bankReference ?? '—', time: refund.processedAt ? formatDate(refund.processedAt) : '—'})}
                    </span>
                </div>
            </section>
        );
    }

    const saved = accounts.data ?? [];
    const pick = (bankAccountId: number) => choose.mutate(
        {refundId: refund.id, bankAccountId},
        {onSuccess: () => toast.success(t('refunds.accountSaved'))},
    );
    const showForm = adding || (accounts.isSuccess && saved.length === 0);
    // The money goes to a copy, so an account deleted from the profile since then is still listed as the target.
    const isTarget = (bankName: string, number: string) => refund.bankName === bankName && refund.bankAccountNumber === number;

    return (
        <section className="flex flex-col gap-3 border-b border-border bg-amber-50/50 p-4 md:px-5" aria-labelledby="refund-title">
            <h2 id="refund-title" className="m-0 flex items-center gap-2 text-sm font-bold text-slate-900">
                <RefreshCcw size={16} className="shrink-0 text-amber-700" aria-hidden="true"/>
                {t('refunds.title', {amount: formatCurrency(refund.amountVnd)})}
            </h2>
            <p className="m-0 text-xs text-slate-600">{t(refund.bankAccountNumber ? 'refunds.hint' : 'refunds.chooseHint')}</p>
            {accounts.error && <ErrorNotice error={accounts.error}/>}
            {saved.length > 0 && (
                <fieldset className="m-0 grid gap-2 border-0 p-0" disabled={choose.isPending}>
                    <legend className="sr-only">{t('refunds.pickAccount')}</legend>
                    {saved.map(account => (
                        <label key={account.id} className="flex cursor-pointer items-center gap-3 rounded-control border border-border bg-white px-3 py-2 text-sm has-[:checked]:border-primary">
                            <input
                                type="radio" name={`refund-${refund.id}`} className="accent-primary"
                                checked={isTarget(account.bankName, account.accountNumber)}
                                onChange={() => pick(account.id)}/>
                            <span className="min-w-0">
                                <strong>{account.bankName}</strong>{' '}
                                <span className="font-mono tabular-nums">{account.accountNumber}</span>
                                <span className="block text-xs text-slate-500">{account.accountHolder}</span>
                            </span>
                        </label>
                    ))}
                </fieldset>
            )}
            {refund.bankName && refund.bankAccountNumber && accounts.isSuccess
                && !saved.some(account => isTarget(account.bankName, account.accountNumber)) && (
                <p className="m-0 text-xs text-slate-700">
                    {t('refunds.sendingTo', {account: shortBankAccount(refund.bankName, refund.bankAccountNumber)})}
                </p>
            )}
            {showForm ? (
                <BankAccountForm
                    onCancel={saved.length > 0 ? () => setAdding(false) : undefined}
                    onSaved={account => {
                        setAdding(false);
                        pick(account.id);
                    }}/>
            ) : accounts.isSuccess && saved.length < 5 && (
                <Button type="button" size="sm" variant="ghost" className="self-start" onClick={() => setAdding(true)}>{t('refunds.otherAccount')}</Button>
            )}
        </section>
    );
}
