import React from 'react';
import {Image, Pressable, StyleSheet, View, type ImageSourcePropType} from 'react-native';
import {useRouter} from 'expo-router';
import {ChevronRight, FolderKanban, MapPin, Navigation} from 'lucide-react-native';
import {AppText, Card} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {colors, radius, spacing} from '@/styles/tokens';

const PROMO_THUMB = require('../../../assets/services/service-ortho-2d-map.webp') as ImageSourcePropType;

/**
 * Compact visual "Gói theo dự án" Shopee-style promo card on Home.
 */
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
                    <View style={styles.titleRow}>
                        <AppText variant="title" style={styles.title} numberOfLines={1}>
                            {t('mobile.overnight.projectPromoTitle')}
                        </AppText>
                        <ChevronRight size={17} color={colors.primary}/>
                    </View>
                    <AppText variant="caption" style={styles.sub} numberOfLines={2}>
                        {t('mobile.overnight.projectPromoSub')}
                    </AppText>
                    <View style={styles.stepsRow}>
                        <View style={styles.stepPill}>
                            <FolderKanban size={11} color={colors.primary}/>
                            <AppText variant="caption" style={styles.stepText} numberOfLines={1}>
                                {t('mobile.overnight.projectPromoStep1')}
                            </AppText>
                        </View>
                        <View style={styles.stepPill}>
                            <MapPin size={11} color={colors.primary}/>
                            <AppText variant="caption" style={styles.stepText} numberOfLines={1}>
                                {t('mobile.overnight.projectPromoStep2')}
                            </AppText>
                        </View>
                        <View style={styles.stepPill}>
                            <Navigation size={11} color={colors.primary}/>
                            <AppText variant="caption" style={styles.stepText} numberOfLines={1}>
                                {t('mobile.overnight.projectPromoStep3')}
                            </AppText>
                        </View>
                    </View>
                </View>
            </Pressable>
        </Card>
    );
}

const styles = StyleSheet.create({
    card: {
        padding: spacing.sm,
        borderColor: colors.primarySoftBorder,
        backgroundColor: colors.brandSoftBg,
    },
    inner: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
    thumb: {width: 82, height: 82, borderRadius: radius.control, backgroundColor: colors.slateLight},
    titleRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4},
    title: {color: colors.text, fontWeight: '700', flex: 1},
    sub: {color: colors.textSecondary, marginTop: 2, lineHeight: 16},
    stepsRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 6},
    stepPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: 6,
        paddingVertical: 3,
        borderRadius: 6,
        backgroundColor: colors.surface,
    },
    stepText: {color: colors.slateDark, fontSize: 10.5, fontWeight: '600'},
    flex: {flex: 1},
    pressed: {opacity: 0.78},
});
