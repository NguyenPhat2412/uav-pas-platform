'use client';

import {useState} from 'react';
import {Landmark, Plus, Trash2} from 'lucide-react';
import {ErrorNotice} from '@/components/data/WorkspaceState';
import {BankAccountForm} from '@/components/profile/BankAccountForm';
import {Badge, Button, Card, CardContent, CardHeader, CardTitle} from '@/components/ui';
import {shortBankAccount} from '@/forms/bank-account-form';
import {useBankAccountMutations, useBankAccounts} from '@/hooks/useProfile';
import {confirmDialog} from '@/providers/ConfirmContext';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';

/** Bank accounts that receive refunds; the default one is used unless the customer picks another for an order. */
export function BankAccountsCard() {
    const {t} = useI18n();
    const query = useBankAccounts();
    const {makeDefault, remove} = useBankAccountMutations();
    const [adding, setAdding] = useState(false);
    const accounts = query.data ?? [];
    const busy = makeDefault.isPending || remove.isPending;

    return (
        <Card aria-labelledby="bank-accounts-title">
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0 border-slate-200 bg-slate-50/70 px-4 py-3">
                <CardTitle id="bank-accounts-title" className="m-0 flex items-center gap-2 text-sm font-bold text-slate-800">
                    <Landmark size={17} className="text-primary" aria-hidden="true"/>
                    {t('bankAccounts.title')}
                </CardTitle>
                {!adding && query.isSuccess && accounts.length < 5 && (
                    <Button type="button" size="sm" variant="outline" onClick={() => setAdding(true)}
                            leftIcon={<Plus size={14} aria-hidden="true"/>}>
                        {t('bankAccounts.add')}
                    </Button>
                )}
            </CardHeader>
            <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
                <p className="m-0 text-xs text-slate-500">{t('bankAccounts.hint')}</p>
                {query.isPending && <p role="status" className="m-0 text-sm text-slate-500">{t('common.loading')}</p>}
                {query.error && <ErrorNotice error={query.error}/>}
                {accounts.length > 0 && (
                    <ul className="m-0 list-none divide-y divide-slate-100 p-0">
                        {accounts.map(account => (
                            <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                                <div className="min-w-0">
                                    <strong className="text-sm text-slate-900">{account.bankName}</strong>{' '}
                                    <span className="font-mono text-sm tabular-nums text-slate-800">{account.accountNumber}</span>
                                    <span className="block text-xs text-slate-500">{account.accountHolder}</span>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                    {account.defaultAccount ? (
                                        <Badge variant="outline" size="sm">{t('bankAccounts.default')}</Badge>
                                    ) : (
                                        <Button type="button" size="sm" variant="ghost" disabled={busy}
                                                onClick={() => makeDefault.mutate(account.id)}>
                                            {t('bankAccounts.makeDefault')}
                                        </Button>
                                    )}
                                    <Button
                                        type="button" size="sm" variant="ghost" disabled={busy}
                                        aria-label={`${t('bankAccounts.remove')} ${shortBankAccount(account.bankName, account.accountNumber)}`}
                                        onClick={async () => {
                                            const name = shortBankAccount(account.bankName, account.accountNumber);
                                            if (await confirmDialog({description: t('bankAccounts.removeConfirm', {account: name})}))
                                                remove.mutate(account.id);
                                        }}>
                                        <Trash2 size={14} aria-hidden="true"/>
                                    </Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
                {query.isSuccess && accounts.length === 0 && !adding && (
                    <p className="m-0 text-sm text-slate-600">{t('bankAccounts.empty')}</p>
                )}
                {adding && (
                    <BankAccountForm
                        onCancel={() => setAdding(false)}
                        onSaved={() => {
                            setAdding(false);
                            toast.success(t('bankAccounts.saved'));
                        }}/>
                )}
            </CardContent>
        </Card>
    );
}
