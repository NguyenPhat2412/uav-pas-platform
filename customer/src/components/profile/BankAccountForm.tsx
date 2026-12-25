'use client';

import {type FormEvent, useId, useState} from 'react';
import {Alert, Button, FormField, Input} from '@/components/ui';
import {EMPTY_BANK_ACCOUNT, validateBankAccount, VIETNAM_BANKS} from '@/forms/bank-account-form';
import {useBankAccountMutations} from '@/hooks/useProfile';
import {readableErrorText} from '@/lib/api';
import {useI18n} from '@/providers/I18nContext';
import type {BankAccountErrors, BankAccountFields, UserBankAccount} from '@/types/profile.types';

/** Saves one bank account in the user's profile; also used in place when a refund has no account to go to. */
export function BankAccountForm({onSaved, onCancel}: {
    onSaved: (account: UserBankAccount) => void;
    onCancel?: () => void;
}) {
    const {t} = useI18n();
    const {add} = useBankAccountMutations();
    const id = useId();
    const [fields, setFields] = useState<BankAccountFields>(EMPTY_BANK_ACCOUNT);
    const [errors, setErrors] = useState<BankAccountErrors>({});

    const submit = (event: FormEvent) => {
        event.preventDefault();
        const found = validateBankAccount(fields, t);
        setErrors(found);
        if (Object.keys(found).length > 0) return;
        add.mutate(fields, {
            onSuccess: account => {
                setFields(EMPTY_BANK_ACCOUNT);
                onSaved(account);
            },
            onError: error => setErrors((error as { fields?: BankAccountErrors }).fields ?? {}),
        });
    };
    const set = (name: keyof BankAccountFields) => (event: { target: { value: string } }) =>
        setFields(current => ({...current, [name]: event.target.value}));
    const shownInField = Object.values(errors).some(Boolean);

    return (
        <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-3" aria-label={t('bankAccounts.add')}>
            <FormField id={`${id}-bank`} label={t('bankAccounts.bankName')} required error={errors.bankName}>
                <Input id={`${id}-bank`} list={`${id}-banks`} value={fields.bankName} maxLength={120} autoComplete="off"
                       aria-invalid={Boolean(errors.bankName)} onChange={set('bankName')}/>
                <datalist id={`${id}-banks`}>
                    {VIETNAM_BANKS.map(bank => <option key={bank} value={bank}/>)}
                </datalist>
            </FormField>
            <FormField id={`${id}-number`} label={t('bankAccounts.accountNumber')} required error={errors.accountNumber}>
                <Input id={`${id}-number`} value={fields.accountNumber} maxLength={29} inputMode="numeric" autoComplete="off"
                       aria-invalid={Boolean(errors.accountNumber)} onChange={set('accountNumber')}/>
            </FormField>
            <FormField id={`${id}-holder`} label={t('bankAccounts.accountHolder')} required error={errors.accountHolder}>
                <Input id={`${id}-holder`} value={fields.accountHolder} maxLength={120} autoComplete="off" className="uppercase"
                       aria-invalid={Boolean(errors.accountHolder)} onChange={set('accountHolder')}/>
            </FormField>
            {add.error && !shownInField && (
                <Alert variant="error" className="sm:col-span-3">{readableErrorText(add.error.message)}</Alert>
            )}
            <div className="flex flex-wrap gap-2 sm:col-span-3">
                <Button type="submit" size="sm" isLoading={add.isPending}>{t('bankAccounts.save')}</Button>
                {onCancel && (
                    <Button type="button" size="sm" variant="outline" onClick={onCancel} disabled={add.isPending}>
                        {t('common.cancel')}
                    </Button>
                )}
            </div>
        </form>
    );
}
