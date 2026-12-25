import React, {useState} from 'react';
import {Alert, StyleSheet, View} from 'react-native';
import {Plus, Trash2} from 'lucide-react-native';
import {BankAccountForm} from '@/components/profile/BankAccountForm';
import {AppText, Button, Card, SectionTitle} from '@/components/ui';
import {useBankAccountMutations, useBankAccounts} from '@/hooks/useProfile';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {shortBankAccount} from '@/shared/forms/bank-account-form';
import type {UserBankAccount} from '@/shared/types/profile.types';
import {colors, spacing} from '@/styles/tokens';

/** Bank accounts that receive refunds; the default one is used unless the customer picks another for an order. */
export function BankAccountsCard() {
    const {t} = useI18n();
    const toast = useToast();
    const query = useBankAccounts();
    const {makeDefault, remove} = useBankAccountMutations();
    const [adding, setAdding] = useState(false);
    const accounts = query.data ?? [];
    const fail = (error: Error) => toast.show(error.message, 'error');
    const confirmRemove = (account: UserBankAccount) => Alert.alert(
        t('bankAccounts.remove'),
        t('bankAccounts.removeConfirm', {account: shortBankAccount(account.bankName, account.accountNumber)}),
        [
            {text: t('common.cancel'), style: 'cancel'},
            {text: t('bankAccounts.remove'), style: 'destructive', onPress: () => remove.mutate(account.id, {onError: fail})},
        ],
    );

    return (
        <Card>
            <SectionTitle
                title={t('bankAccounts.title')}
                action={!adding && query.isSuccess && accounts.length < 5
                    ? <Button label={t('bankAccounts.add')} size="sm" tone="secondary" icon={Plus} onPress={() => setAdding(true)}/>
                    : null}
            />
            <AppText variant="caption">{t('bankAccounts.hint')}</AppText>
            {query.isError ? (
                <Button label={t('common.retry')} size="sm" tone="secondary" onPress={() => void query.refetch()}/>
            ) : null}
            {accounts.map(account => (
                <View key={account.id} style={styles.item}>
                    <View style={styles.flex}>
                        <AppText style={styles.strong}>{account.bankName} · {account.accountNumber}</AppText>
                        <AppText variant="caption">
                            {account.accountHolder}{account.defaultAccount ? ` · ${t('bankAccounts.default')}` : ''}
                        </AppText>
                    </View>
                    {account.defaultAccount ? null : (
                        <Button label={t('bankAccounts.makeDefault')} size="sm" tone="ghost" disabled={makeDefault.isPending} onPress={() => makeDefault.mutate(account.id, {onError: fail})}/>
                    )}
                    <Button label={t('bankAccounts.remove')} size="sm" tone="ghost" icon={Trash2} disabled={remove.isPending} onPress={() => confirmRemove(account)}/>
                </View>
            ))}
            {query.isSuccess && accounts.length === 0 && !adding ? <AppText variant="small">{t('bankAccounts.empty')}</AppText> : null}
            {adding ? (
                <BankAccountForm
                    onCancel={() => setAdding(false)}
                    onSaved={() => {
                        setAdding(false);
                        toast.show(t('bankAccounts.saved'), 'success');
                    }}
                />
            ) : null}
        </Card>
    );
}

const styles = StyleSheet.create({
    item: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border},
    flex: {flex: 1, minWidth: 180},
    strong: {fontWeight: '600'},
});
