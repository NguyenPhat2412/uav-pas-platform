import React from 'react';
import {Image, Pressable, StyleSheet, View, type ImageSourcePropType} from 'react-native';
import {useRouter} from 'expo-router';
import {ChevronRight} from 'lucide-react-native';
import {AppText, Card} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {colors, radius, spacing} from '@/styles/tokens';

const PROMO_THUMB = require('../../../assets/services/service-ortho-2d-map.webp') as ImageSourcePropType;

/** Compact 2-line "Gói theo dự án" promo banner in strict 60-30-10 palette. */
export function ProjectPackagePromoCard() {
    const {t} = useI18n();
    const router = useRouter();

    return (
        <Card style={styles.card}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('mobile.overnight.projectPromoTitle')}
                onPress={() => router.navigate('/customer/missions')}
                style={({pressed}) => [styles.inner, pressed && styles.pressed]}>
                <Image
                    source={PROMO_THUMB}
                    style={styles.thumb}
                    resizeMode="cover"
                    accessibilityLabel={t('mobile.overnight.projectPromoTitle')}
                />
                <View style={styles.flex}>
                    <AppText variant="title" style={styles.title} numberOfLines={1}>
                        {t('mobile.overnight.projectPromoTitle')}
                    </AppText>
                    <AppText variant="caption" style={styles.stepsLine} numberOfLines={1}>
                        {t('mobile.overnight.projectPromoStep1')} · {t('mobile.overnight.projectPromoStep2')} · {t('mobile.overnight.projectPromoStep3')}
                    </AppText>
                </View>
                <ChevronRight size={18} color={colors.primary} strokeWidth={1.5}/>
            </Pressable>
        </Card>
    );
}

const styles = StyleSheet.create({
    card: {padding: spacing.sm, borderColor: colors.primarySoftBorder, backgroundColor: colors.primaryLight},
    inner: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
    thumb: {width: 56, height: 56, borderRadius: radius.control, backgroundColor: colors.slateLight},
    title: {color: colors.text, fontWeight: '600'},
    stepsLine: {color: colors.slateDark, marginTop: spacing.xxs, fontWeight: '500'},
    flex: {flex: 1},
    pressed: {opacity: 0.78},
});
