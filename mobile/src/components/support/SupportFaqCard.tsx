import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {ChevronDown, ChevronUp, HelpCircle} from 'lucide-react-native';
import {AppText, Card, SectionTitle} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {colors, spacing} from '@/styles/tokens';

/**
 * Shopee Help-Center style 1-tap expandable FAQ block for quick self-service answers.
 */
export function SupportFaqCard() {
    const {t} = useI18n();
    const [openIdx, setOpenIdx] = useState<number | null>(null);

    const faqs = [
        {q: t('mobile.shop.supportFaqQ1'), a: t('mobile.shop.supportFaqA1')},
        {q: t('mobile.shop.supportFaqQ2'), a: t('mobile.shop.supportFaqA2')},
        {q: t('mobile.shop.supportFaqQ3'), a: t('mobile.shop.supportFaqA3')},
        {q: t('mobile.shop.supportFaqQ4'), a: t('mobile.shop.supportFaqA4')},
    ];

    return (
        <Card style={styles.card}>
            <View style={styles.headRow}>
                <HelpCircle size={18} color={colors.primary} strokeWidth={1.5}/>
                <SectionTitle title={t('mobile.shop.supportFaqTitle')}/>
            </View>
            {faqs.map((item, idx) => {
                const expanded = openIdx === idx;
                const Icon = expanded ? ChevronUp : ChevronDown;
                return (
                    <View key={item.q} style={[styles.item, idx > 0 && styles.divider]}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={item.q}
                            accessibilityState={{expanded}}
                            onPress={() => setOpenIdx(expanded ? null : idx)}
                            style={({pressed}) => [styles.trigger, pressed && styles.pressed]}>
                            <AppText variant="small" style={styles.question}>
                                {item.q}
                            </AppText>
                            <Icon size={16} color={colors.muted}/>
                        </Pressable>
                        {expanded ? (
                            <AppText variant="caption" style={styles.answer}>
                                {item.a}
                            </AppText>
                        ) : null}
                    </View>
                );
            })}
        </Card>
    );
}

const styles = StyleSheet.create({
    card: {gap: spacing.xs},
    headRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    item: {paddingVertical: spacing.xs6, gap: spacing.xs6},
    divider: {borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border},
    trigger: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm},
    question: {flex: 1, color: colors.text, fontWeight: '600'},
    answer: {color: colors.textSecondary, lineHeight: 18},
    pressed: {opacity: 0.72},
});
