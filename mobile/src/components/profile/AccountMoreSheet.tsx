import React, {useState} from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useRouter} from 'expo-router';
import {
    ALargeSmall,
    ChevronRight,
    Languages,
    ShieldAlert,
    ShieldCheck,
    UserRound,
    X,
    type LucideIcon,
} from 'lucide-react-native';
import {AppText, GlassSurface, ScaledText, Screen, styles as ui} from '@/components/ui';
import {GlassSelectCards, type GlassOption} from '@/components/ui/GlassSelect';
import {NotificationModulePrefsCard} from '@/components/notification/NotificationModulePrefsCard';
import {AccountFooterActions} from '@/components/profile/AccountFooterActions';
import {AccountRow} from '@/components/profile/AccountScreen';
import {PushDeviceCard} from '@/components/profile/PushDeviceCard';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {TEXT_SIZES, useTextSize, type TextSize} from '@/providers/TextSizeContext';
import {localeMetaMap, supportedLocales, type SupportedLocale} from '@/shared/i18n/config';
import {canUsePortal} from '@/shared/utils/portal';
import {colors, font, radius, spacing} from '@/styles/tokens';

function SettingsPickerRow<T extends string>({
    icon: Icon,
    label,
    value,
    options,
    onChange,
}: {
    icon: LucideIcon;
    label: string;
    value: T;
    options: GlassOption<T>[];
    onChange: (next: T) => void;
}) {
    const {t} = useI18n();
    const [open, setOpen] = useState(false);
    const current = options.find(opt => opt.value === value) ?? options[0];

    return (
        <>
            <Pressable
                onPress={() => setOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`${label}: ${current?.label ?? ''}`}
                accessibilityState={{expanded: open}}
                style={({pressed}) => [styles.pickerRow, pressed && styles.pressed]}>
                <View style={styles.pickerLeft}>
                    <View style={styles.pickerIcon}>
                        <Icon size={17} color={colors.primary}/>
                    </View>
                    <AppText variant="body" style={styles.pickerLabel} numberOfLines={1}>
                        {label}
                    </AppText>
                </View>
                <View style={styles.pickerRight}>
                    <ScaledText numberOfLines={1} style={styles.pickerValue}>
                        {current?.label ?? ''}
                    </ScaledText>
                    <ChevronRight size={17} color={colors.muted} strokeWidth={1.5}/>
                </View>
            </Pressable>

            <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
                <View style={styles.backdrop}>
                    <Pressable
                        style={styles.backdropDismiss}
                        accessibilityRole="button"
                        accessibilityLabel={t('common.close')}
                        onPress={() => setOpen(false)}
                    />
                    <GlassSurface style={styles.sheet} fallback={styles.sheetFallback}>
                        <SafeAreaView edges={['bottom']} style={styles.sheetInner}>
                            <View style={styles.grabber}/>
                            <View style={styles.sheetHeader}>
                                <AppText variant="title" style={styles.flex} numberOfLines={1}>
                                    {label}
                                </AppText>
                                <Pressable
                                    onPress={() => setOpen(false)}
                                    hitSlop={8}
                                    accessibilityRole="button"
                                    accessibilityLabel={t('common.close')}
                                    style={({pressed}) => [styles.closeBtn, pressed && styles.pressed]}>
                                    <X size={18} color={colors.slateDark} strokeWidth={1.5}/>
                                </Pressable>
                            </View>
                            <ScrollView contentContainerStyle={styles.sheetScroll} showsVerticalScrollIndicator={false}>
                                <GlassSelectCards<T>
                                    value={value}
                                    options={options}
                                    columns={1}
                                    onChange={next => {
                                        onChange(next);
                                        setOpen(false);
                                    }}
                                />
                            </ScrollView>
                        </SafeAreaView>
                    </GlassSurface>
                </View>
            </Modal>
        </>
    );
}

/**
 * Unified iOS 26 Liquid Glass Settings hub:
 * Every setting follows the same left-label / right-value or toggle pattern.
 */
export function AccountMoreSheet() {
    const {t, locale, setLocale} = useI18n();
    const {status, user, can, switchPortal} = useAuth();
    const {size, setSize} = useTextSize();
    const router = useRouter();
    const isSignedIn = status === 'signed-in';
    const canAdminQuick =
        isSignedIn &&
        canUsePortal(user?.role, 'operations') &&
        (can('USER_MANAGE') ||
            can('USER_VIEW') ||
            can('MARKETPLACE_MODERATE') ||
            can('PAYOUT_MANAGE') ||
            (can('DASHBOARD_VIEW') && can('MISSION_VIEW_ALL')));

    const navigateFromSheet = (path: '/customer/profile' | '/customer/security') => {
        if (router.canDismiss()) router.dismiss();
        router.push(path);
    };

    const openAdminQuick = async () => {
        if (router.canDismiss()) router.dismiss();
        await switchPortal('operations');
        router.replace('/operations/admin-quick');
    };

    const localeOptions: GlassOption<SupportedLocale>[] = supportedLocales.map(code => ({
        value: code,
        label: `${localeMetaMap[code].flag} ${localeMetaMap[code].nativeName}`,
    }));

    const textSizeOptions: GlassOption<TextSize>[] = TEXT_SIZES.map(step => ({
        value: step.value,
        label: t(`mobile.account.textSizes.${step.value}`),
    }));

    return (
        <Screen>
            {isSignedIn && (
                <GlassSurface style={styles.listGlassCard} fallback={[ui.card, styles.listGlassCard]}>
                    <AccountRow
                        icon={UserRound}
                        label={t('mobile.account.tiles.profile')}
                        onPress={() => navigateFromSheet('/customer/profile')}
                    />
                    <View style={styles.divider}/>
                    <AccountRow
                        icon={ShieldCheck}
                        label={t('mobile.account.tiles.security')}
                        onPress={() => navigateFromSheet('/customer/security')}
                    />
                    {canAdminQuick && (
                        <>
                            <View style={styles.divider}/>
                            <AccountRow
                                icon={ShieldAlert}
                                label={t('mobile.adminQuick.entryLabel')}
                                onPress={() => void openAdminQuick()}
                            />
                        </>
                    )}
                </GlassSurface>
            )}

            <GlassSurface style={styles.listGlassCard} fallback={[ui.card, styles.listGlassCard]}>
                <SettingsPickerRow<SupportedLocale>
                    icon={Languages}
                    label={t('common.language')}
                    value={locale}
                    options={localeOptions}
                    onChange={setLocale}
                />
                <View style={styles.divider}/>
                <SettingsPickerRow<TextSize>
                    icon={ALargeSmall}
                    label={t('mobile.account.textSize')}
                    value={size}
                    options={textSizeOptions}
                    onChange={setSize}
                />
            </GlassSurface>

            {isSignedIn && <PushDeviceCard/>}

            {isSignedIn && <NotificationModulePrefsCard/>}

            {isSignedIn && <AccountFooterActions/>}
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: {flex: 1},
    listGlassCard: {borderRadius: radius.card, paddingVertical: spacing.xs, paddingHorizontal: spacing.md},
    divider: {height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 48},
    pickerRow: {
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
        paddingVertical: spacing.xs,
    },
    pickerLeft: {flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1, minWidth: 0},
    pickerIcon: {
        width: 36,
        height: 36,
        borderRadius: radius.control,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pickerLabel: {fontSize: 15, fontWeight: '500', color: colors.text},
    pickerRight: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs, maxWidth: '52%'},
    pickerValue: {fontSize: font.small, fontWeight: '600', color: colors.muted},
    pressed: {opacity: 0.72},
    backdrop: {flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlayDark},
    backdropDismiss: {flex: 1},
    sheet: {borderTopLeftRadius: radius.card + 8, borderTopRightRadius: radius.card + 8, maxHeight: '72%'},
    sheetFallback: {backgroundColor: colors.surface},
    sheetInner: {paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.md},
    grabber: {alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: colors.inputBorder},
    sheetHeader: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
    closeBtn: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: colors.slateLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sheetScroll: {paddingBottom: spacing.sm},
});
