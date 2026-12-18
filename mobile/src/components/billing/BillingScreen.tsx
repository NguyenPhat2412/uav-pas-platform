import React, {useEffect, useRef, useState} from 'react';
import {Alert, Pressable, StyleSheet, View} from 'react-native';
import {useLocalSearchParams, useRouter} from 'expo-router';
import {CheckCircle2, ChevronDown, ChevronRight, ChevronUp, Crown, Gauge, MessageCircle, Receipt, Wallet} from 'lucide-react-native';
import {AppText, Badge, Button, Card, ChipGroup, EmptyState, ErrorState, LoadingState, Screen} from '@/components/ui';
import {useBilling, useBillingActions} from '@/hooks/useCustomerBilling';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {escrowStatusLabel} from '@/shared/forms/marketplace-forms';
import {planName} from '@/shared/lib/presentation';
import type {InvoiceStatus, ServicePlan} from '@/shared/types/customer';
import {signInErrorText} from '@/forms/sign-in-flow';
import {colors, radius, spacing} from '@/styles/tokens';

const INVOICE_TONE: Record<InvoiceStatus, { background: string; color: string }> = {
    PAID: {background: colors.slateDark, color: colors.white},
    PENDING: {background: colors.primaryLight, color: colors.primary},
    FAILED: {background: colors.dangerLight, color: colors.danger},
    CANCELLED: {background: colors.slateLight, color: colors.textSecondary},
    EXPIRED: {background: colors.slateLight, color: colors.textSecondary},
};

export function BillingScreen() {
    const {t, formatCurrency, formatDate, formatNumber} = useI18n();
    const toast = useToast();
    const router = useRouter();
    const params = useLocalSearchParams<{plan?: string}>();
    const requestedPlan = params.plan?.trim().toUpperCase() || null;
    const {quota, invoices, plans, lastSettledInvoice} = useBilling();
    const {subscribe} = useBillingActions();
    const announcedSettlement = useRef<string | null>(null);

    useEffect(() => {
        if (!lastSettledInvoice || lastSettledInvoice.status !== 'PAID') return;
        const key = `${lastSettledInvoice.invoiceId}:${lastSettledInvoice.timestamp}`;
        if (announcedSettlement.current === key) return;
        announcedSettlement.current = key;
        toast.show(t('mobile.billing.paidConfirmed', {code: lastSettledInvoice.invoiceCode}), 'success');
    }, [lastSettledInvoice, t, toast]);

    const choosePlan = (plan: ServicePlan) => Alert.alert(planName(plan.name), t('mobile.billing.subscribeQuestion', {price: formatCurrency(plan.price)}), [
        {text: t('common.cancel'), style: 'cancel'},
        {
            text: t('common.confirm'), onPress: () => subscribe.mutate(plan.code, {
                onSuccess: invoice => {
                    if (invoice) router.push({pathname: '/customer/invoices/[id]', params: {id: String(invoice.id)}});
                    else toast.show(t('mobile.billing.planApplied'), 'success');
                },
                onError: error => toast.show(signInErrorText(error, t), 'error'),
            }),
        },
    ]);

    const [refreshing, setRefreshing] = useState(false);
    const [tabSelection, setTabSelection] = useState<{plan: string | null; tab: 'INVOICES' | 'PLANS'}>(() => ({
        plan: requestedPlan,
        tab: requestedPlan ? 'PLANS' : 'INVOICES',
    }));
    const tab = tabSelection.plan === requestedPlan ? tabSelection.tab : (requestedPlan ? 'PLANS' : 'INVOICES');
    const setTab = (next: 'INVOICES' | 'PLANS') => setTabSelection({plan: requestedPlan, tab: next});
    const [expandedPlanId, setExpandedPlanId] = useState<number | null>(null);
    const handleRefresh = async () => {
        setRefreshing(true);
        try {
            await Promise.all([quota.refetch(), invoices.refetch(), plans.refetch()]);
        } finally {
            setRefreshing(false);
        }
    };
    const current = quota.data;
    const percent = current && current.flightHoursLimit > 0 ? Math.min(100, Math.round(current.flightHoursUsed / current.flightHoursLimit * 100)) : 0;
    const paidInvoices = (invoices.data?.content ?? []).filter(inv => inv.status === 'PAID');
    const paidTotal = paidInvoices.reduce((sum, inv) => sum + Number(inv.amount ?? 0), 0);
    const latestPaid = paidInvoices[0] ?? null;

    return (
        <Screen refreshing={refreshing} onRefresh={() => void handleRefresh()}>
            <Card>
                <View style={styles.row}>
                    <Gauge size={20} color={colors.primary} strokeWidth={1.5}/>
                    <AppText variant="title" style={styles.flex}>{t('billingPage.currentPlan')}</AppText>
                    {current && <Badge label={planName(current.planName)}/>}
                </View>
                {quota.isPending ? <LoadingState/>
                    : quota.isError ? <ErrorState message={t('billingPage.loadError')} retryLabel={t('common.retry')} onRetry={() => void quota.refetch()}/>
                    : !current ? <AppText variant="small">{t('dashboard.analytics.noQuota')}</AppText> : (
                    <>
                        <AppText variant="display">{formatNumber(current.flightHoursUsed)}<AppText variant="title"> {t('billingPage.hoursTotal', {limit: current.flightHoursLimit})}</AppText></AppText>
                        <View style={styles.bar}><View style={[styles.barFill, {width: `${percent}%`}, percent >= 90 && styles.barDanger]}/></View>
                        <AppText variant="small">{t('billingPage.remaining', {hours: formatNumber(current.flightHoursRemaining)})}</AppText>
                        <AppText variant="caption">{t('billingPage.cycleEnds', {date: formatDate(current.cycleEnd, {dateStyle: 'medium'})})}</AppText>
                    </>
                )}
            </Card>

            {paidInvoices.length > 0 ? (
                <Card>
                    <View style={styles.row}>
                        <Wallet size={18} color={colors.primary} strokeWidth={1.5}/>
                        <View style={styles.flex}>
                            <AppText variant="caption">
                                {t('mobile.billing.paidTotalTitle')} · {t('mobile.billing.paidCountLabel', {count: paidInvoices.length})}
                            </AppText>
                            <AppText variant="title" style={styles.paidTotalValue}>
                                {formatCurrency(paidTotal)}
                            </AppText>
                            {latestPaid ? (
                                <AppText variant="caption" numberOfLines={1}>
                                    {latestPaid.code} · {formatCurrency(latestPaid.amount)}
                                </AppText>
                            ) : null}
                        </View>
                    </View>
                </Card>
            ) : null}

            {lastSettledInvoice?.status === 'PAID' ? (
                <Card style={styles.settledCard}>
                    <View style={styles.row}>
                        <CheckCircle2 size={20} color={colors.primary} strokeWidth={1.5}/>
                        <AppText variant="small" style={styles.settledText}>
                            {t('mobile.billing.paidConfirmed', {code: lastSettledInvoice.invoiceCode})}
                        </AppText>
                    </View>
                </Card>
            ) : null}

            <ChipGroup<'INVOICES' | 'PLANS'>
                value={tab}
                onChange={setTab}
                options={[
                    {value: 'INVOICES', label: t('billingPage.invoiceHistory')},
                    {value: 'PLANS', label: t('billingPage.plans')},
                ]}
            />

            {tab === 'INVOICES' ? (
                <>
                    {invoices.isPending ? <LoadingState/>
                        : invoices.isError ? <ErrorState message={t('billingPage.loadError')} retryLabel={t('common.retry')} onRetry={() => void invoices.refetch()}/>
                            : !invoices.data?.content.length ? <EmptyState icon={Receipt} message={t('billingPage.noInvoices')}/>
                                : invoices.data.content.map(invoice => {
                                    const tone = INVOICE_TONE[invoice.status] ?? INVOICE_TONE.PENDING;
                                    return (
                                        <Card
                                            key={invoice.id}
                                            onPress={() =>
                                                router.push({
                                                    pathname: '/customer/invoices/[id]',
                                                    params: {
                                                        id: String(invoice.id),
                                                        ...(invoice.missionId ? {missionId: String(invoice.missionId)} : {}),
                                                    },
                                                })
                                            }>
                                            <View style={styles.row}>
                                                <AppText variant="caption" style={styles.code} numberOfLines={1}>{invoice.code}</AppText>
                                                <Badge label={t(`billingPage.status.${invoice.status}`)} background={tone.background} color={tone.color}/>
                                            </View>
                                            {invoice.escrowStatus && invoice.escrowStatus !== 'NONE' ? (
                                                <View style={styles.escrowRow}>
                                                    <Badge
                                                        label={escrowStatusLabel(invoice.escrowStatus)}
                                                        background={invoice.escrowStatus === 'DISPUTED' ? colors.dangerLight : colors.primaryLight}
                                                        color={invoice.escrowStatus === 'DISPUTED' ? colors.danger : colors.primary}
                                                    />
                                                </View>
                                            ) : null}
                                            <View style={styles.row}>
                                                <View style={styles.flex}>
                                                    <AppText numberOfLines={1}>{invoice.missionTitle || planName(invoice.planName) || invoice.notes || invoice.code}</AppText>
                                                    {invoice.providerDisplayName ? (
                                                        <AppText variant="caption">{invoice.providerDisplayName}</AppText>
                                                    ) : null}
                                                    <AppText variant="caption">{t('billingPage.dueDate')}: {formatDate(invoice.dueDate, {dateStyle: 'medium'})}</AppText>
                                                </View>
                                                <AppText variant="title">{formatCurrency(invoice.amount)}</AppText>
                                                <ChevronRight size={18} color={colors.muted} strokeWidth={1.5}/>
                                            </View>
                                        </Card>
                                    );
                                })}

                    <Button
                        label={t('mobile.billing.contactSupportButton')}
                        tone="secondary"
                        icon={MessageCircle}
                        onPress={() => router.push('/customer/support')}
                    />
                </>
            ) : plans.isPending ? <LoadingState label={t('billingPage.loadingPlans')}/>
                : plans.isError ? <ErrorState message={t('billingPage.loadError')} retryLabel={t('common.retry')} onRetry={() => void plans.refetch()}/>
                : !plans.data?.length ? <EmptyState message={t('billingPage.noPlans')}/>
                    : plans.data.filter(plan => plan.active).map(plan => {
                        const codeUpper = plan.code.toUpperCase();
                        const isCurrent = current?.planCode === plan.code;
                        const isHighlighted = !isCurrent && Boolean(requestedPlan) && codeUpper === requestedPlan;
                        const isExpanded = isHighlighted || expandedPlanId === plan.id;
                        const ToggleIcon = isExpanded ? ChevronUp : ChevronDown;
                        const benefits = [
                            t('mobile.billing.benefitHours', {limit: plan.maxMonthlyFlightHours}),
                            t('mobile.billing.benefitConcurrent', {count: plan.maxConcurrentUavs}),
                            ...(codeUpper !== 'FREE' ? [t('mobile.billing.benefitAnalytics')] : []),
                            ...(codeUpper === 'ENTERPRISE' || codeUpper.includes('ENT') ? [t('mobile.billing.benefitRental')] : []),
                            ...(plan.allowSarAi ? [t('mobile.billing.benefitSarAi')] : []),
                        ];
                        return (
                            <Card key={plan.id} style={isHighlighted ? styles.highlightedPlan : isCurrent ? styles.currentPlan : undefined}>
                                {isHighlighted ? (
                                    <View style={styles.highlightBadgeRow}>
                                        <Badge
                                            icon={Crown}
                                            label={t('planGate.unlockBadge', {plan: plan.code})}
                                            background={colors.primaryLight}
                                            color={colors.primary}
                                        />
                                    </View>
                                ) : null}
                                <View style={styles.row}>
                                    <AppText variant="title" style={styles.flex}>{planName(plan.name)}</AppText>
                                    <AppText variant="title">{formatCurrency(plan.price)}</AppText>
                                </View>
                                <AppText variant="small">{t('billingPage.hoursTotal', {limit: plan.maxMonthlyFlightHours})} · {t('billingPage.concurrentMissions')} {plan.maxConcurrentUavs}</AppText>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityState={{expanded: isExpanded}}
                                    onPress={() => setExpandedPlanId(prev => (prev === plan.id ? null : plan.id))}
                                    style={({pressed}) => [styles.planToggle, pressed && styles.pressed]}>
                                    <AppText variant="caption" style={styles.planToggleText}>
                                        {isExpanded ? t('mobile.billing.hidePlanDetails') : t('mobile.billing.planDetailsToggle')}
                                    </AppText>
                                    <ToggleIcon size={15} color={colors.primary}/>
                                </Pressable>
                                {isExpanded ? (
                                    <View style={styles.planBenefits}>
                                        {benefits.map(item => (
                                            <View key={item} style={styles.benefitRow}>
                                                <CheckCircle2 size={14} color={colors.primary} strokeWidth={1.5}/>
                                                <AppText variant="caption" style={styles.benefitText}>{item}</AppText>
                                            </View>
                                        ))}
                                    </View>
                                ) : null}
                                {!isCurrent && <Button label={isHighlighted ? t('planGate.upgradeCta', {plan: plan.code}) : t('mobile.billing.choosePlan')} tone={isHighlighted ? 'primary' : 'secondary'} icon={isHighlighted ? Crown : undefined} loading={subscribe.isPending && subscribe.variables === plan.code}
                                                       onPress={() => choosePlan(plan)}/>}
                            </Card>
                        );
                    })}
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: {flex: 1},
    row: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
    escrowRow: {flexDirection: 'row', alignItems: 'center'},
    code: {fontWeight: '600', letterSpacing: 0.5, flex: 1},
    bar: {height: 8, borderRadius: 4, backgroundColor: colors.slateLight, overflow: 'hidden'},
    barFill: {height: 8, borderRadius: 4, backgroundColor: colors.primary},
    barDanger: {backgroundColor: colors.danger},
    currentPlan: {borderColor: colors.primary, borderWidth: 1.5, borderRadius: radius.card},
    highlightedPlan: {borderColor: colors.primary, borderWidth: 1.5, backgroundColor: colors.primaryLight, borderRadius: radius.card},
    highlightBadgeRow: {flexDirection: 'row', alignItems: 'center'},
    settledCard: {borderColor: colors.primary, backgroundColor: colors.primaryLight},
    settledText: {flex: 1, fontWeight: '600', color: colors.primary},
    paidTotalValue: {color: colors.primary, fontWeight: '700'},
    planToggle: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start', paddingVertical: spacing.xxs},
    planToggleText: {color: colors.primary, fontWeight: '600'},
    planBenefits: {
        backgroundColor: colors.surface,
        borderRadius: radius.control,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
        padding: spacing.sm,
        gap: spacing.xs,
    },
    benefitRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    benefitText: {flex: 1, color: colors.slateDark},
    pressed: {opacity: 0.72},
});
