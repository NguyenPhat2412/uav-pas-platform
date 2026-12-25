import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Save, X} from 'lucide-react-native';
import {Button, ChipGroup, TextField} from '@/components/ui';
import {useBankAccountMutations} from '@/hooks/useProfile';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {EMPTY_BANK_ACCOUNT, validateBankAccount, VIETNAM_BANKS} from '@/shared/forms/bank-account-form';
import type {BankAccountErrors, BankAccountFields, UserBankAccount} from '@/shared/types/profile.types';
import {spacing} from '@/styles/tokens';

const COMMON_BANKS = VIETNAM_BANKS.slice(0, 8).map(bank => ({value: bank as string, label: bank as string}));

/** Saves one bank account; used in the profile and in place when a refund has no account to go to. */
export function BankAccountForm({onSaved, onCancel}: { onSaved: (account: UserBankAccount) => void; onCancel?: () => void }) {
    const {t} = useI18n();
    const toast = useToast();
    const {add} = useBankAccountMutations();
    const [fields, setFields] = useState<BankAccountFields>(EMPTY_BANK_ACCOUNT);
    const [errors, setErrors] = useState<BankAccountErrors>({});
    const set = (name: keyof BankAccountFields) => (value: string) => setFields(current => ({...current, [name]: value}));

    const save = () => {
        const found = validateBankAccount(fields, t);
        setErrors(found);
        if (Object.keys(found).length > 0) return;
        add.mutate(fields, {
            onSuccess: onSaved,
            onError: error => {
                const refused = (error as { fields?: BankAccountErrors }).fields;
                if (refused) setErrors(refused);
                else toast.show(error.message, 'error');
            },
        });
    };

    return (
        <View style={styles.stack}>
            <ChipGroup options={COMMON_BANKS} value={fields.bankName} onChange={set('bankName')}/>
            <TextField label={t('bankAccounts.bankName')} value={fields.bankName} onChangeText={set('bankName')} error={errors.bankName} maxLength={120}/>
            <TextField label={t('bankAccounts.accountNumber')} value={fields.accountNumber} onChangeText={set('accountNumber')} error={errors.accountNumber} keyboardType="numbers-and-punctuation" maxLength={29}/>
            <TextField label={t('bankAccounts.accountHolder')} value={fields.accountHolder} onChangeText={set('accountHolder')} error={errors.accountHolder} autoCapitalize="characters" maxLength={120}/>
            <View style={styles.row}>
                {onCancel ? <Button label={t('common.cancel')} size="sm" tone="secondary" icon={X} disabled={add.isPending} onPress={onCancel} style={styles.flex}/> : null}
                <Button label={t('bankAccounts.save')} size="sm" icon={Save} loading={add.isPending} onPress={save} style={styles.flex}/>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    stack: {gap: spacing.sm},
    row: {flexDirection: 'row', gap: spacing.sm},
    flex: {flex: 1},
});
