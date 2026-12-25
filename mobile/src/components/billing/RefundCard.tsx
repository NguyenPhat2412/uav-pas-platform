import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {CheckCircle2, Circle} from 'lucide-react-native';
import {BankAccountForm} from '@/components/profile/BankAccountForm';
import {AppText, Button} from '@/components/ui';
import {useChooseRefundAccount, useMissionRefund} from '@/hooks/useCustomerBilling';
import {useBankAccounts} from '@/hooks/useProfile';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {shortBankAccount} from '@/shared/forms/bank-account-form';
import type {Mission} from '@/shared/types/mission.types';
import {colors, radius, spacing} from '@/styles/tokens';

/** Shows a cancelled order's owner how much comes back and lets them pick which saved account receives it. */
export function RefundCard({mission}: { mission: Pick<Mission, 'id' | 'billingStatus'> }) {
    const {t, formatCurrency, formatDate} = useI18n();
    const toast = useToast();
    const owed = mission.billingStatus === 'REFUND_PENDING' || mission.billingStatus === 'REFUNDED';
    const query = useMissionRefund(mission.id, mission.billingStatus, owed);
    const refund = query.data;
    const pending = refund?.status === 'PENDING';
    const accounts = useBankAccounts(pending);
    const choose = useChooseRefundAccount();
    const [adding, setAdding] = useState(false);

    if (!owed) return null;
    if (query.isError) return <Button label={t('common.retry')} size="sm" tone="secondary" onPress={() => void query.refetch()}/>;
    if (!refund) return null;
    const target = refund.bankName && refund.bankAccountNumber ? shortBankAccount(refund.bankName, refund.bankAccountNumber) : null;

    if (!pending) {
        return (
            <View style={[styles.box, styles.done]}>
                <AppText style={styles.strong}>{t('refunds.done', {amount: formatCurrency(refund.amountVnd)})}</AppText>
                {target ? <AppText variant="small">{t('refunds.sentTo', {account: target})}</AppText> : null}
                <AppText variant="caption">
                    {t('refunds.reference', {reference: refund.bankReference ?? '—', time: refund.processedAt ? formatDate(refund.processedAt) : '—'})}
                </AppText>
            </View>
        );
    }

    const saved = accounts.data ?? [];
    const pick = (bankAccountId: number) => choose.mutate({refundId: refund.id, bankAccountId}, {
        onSuccess: () => toast.show(t('refunds.accountSaved'), 'success'),
        onError: error => toast.show(error.message, 'error'),
    });
    const isTarget = (bankName: string, number: string) => refund.bankName === bankName && refund.bankAccountNumber === number;
    const listed = saved.some(account => isTarget(account.bankName, account.accountNumber));

    return (
        <View style={styles.box}>
            <AppText style={styles.strong}>{t('refunds.title', {amount: formatCurrency(refund.amountVnd)})}</AppText>
            <AppText variant="caption">{t(target ? 'refunds.hint' : 'refunds.chooseHint')}</AppText>
            {accounts.isError ? <Button label={t('common.retry')} size="sm" tone="secondary" onPress={() => void accounts.refetch()}/> : null}
            {saved.map(account => {
                const checked = isTarget(account.bankName, account.accountNumber);
                const Icon = checked ? CheckCircle2 : Circle;
                return (
                    <Pressable
                        key={account.id}
                        accessibilityRole="radio"
                        accessibilityState={{checked, disabled: choose.isPending}}
                        disabled={choose.isPending || checked}
                        onPress={() => pick(account.id)}
                        style={[styles.option, checked && styles.optionChecked]}>
                        <Icon size={18} color={checked ? colors.primary : colors.muted}/>
                        <View style={styles.flex}>
                            <AppText style={styles.strong}>{account.bankName} · {account.accountNumber}</AppText>
                            <AppText variant="caption">{account.accountHolder}</AppText>
                        </View>
                    </Pressable>
                );
            })}
            {target && accounts.isSuccess && !listed ? <AppText variant="caption">{t('refunds.sendingTo', {account: target})}</AppText> : null}
            {adding || (accounts.isSuccess && saved.length === 0) ? (
                <BankAccountForm
                    onCancel={saved.length > 0 ? () => setAdding(false) : undefined}
                    onSaved={account => {
                        setAdding(false);
                        pick(account.id);
                    }}
                />
            ) : accounts.isSuccess && saved.length < 5 ? (
                <Button label={t('refunds.otherAccount')} size="sm" tone="ghost" onPress={() => setAdding(true)}/>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    box: {gap: spacing.sm, padding: spacing.md, borderRadius: radius.control, borderWidth: 1, borderColor: colors.amberBorder, backgroundColor: colors.amberLight},
    done: {borderColor: colors.emeraldBorder, backgroundColor: colors.emeraldLight},
    option: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.control, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface},
    optionChecked: {borderColor: colors.primary},
    flex: {flex: 1},
    strong: {fontWeight: '600'},
});
