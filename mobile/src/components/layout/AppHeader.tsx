import React from 'react';
import {ActivityIndicator, Pressable, StyleSheet, View} from 'react-native';
import {router, usePathname, type NativeStackHeaderProps} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ChevronLeft, X, type LucideIcon} from 'lucide-react-native';
import {AppBackground} from '@/components/layout/AppBackground';
import {ScaledText} from '@/components/ui';
import {useOptionalAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {resolvePortalEntryHref} from '@/utils/portal-routing';
import {colors, font, iconStroke} from '@/styles/tokens';

const SHEETS = new Set(['modal', 'formSheet', 'pageSheet', 'fullScreenModal']);

/** A round icon button for headerRight (notifications, locate…), same look as the back button; `count` shows unread items. */
export function HeaderIconButton({icon: Icon, label, onPress, count = 0, loading = false}: {
    icon: LucideIcon;
    label: string;
    onPress: () => void;
    count?: number;
    loading?: boolean;
}) {
    return (
        <Pressable onPress={onPress} disabled={loading} hitSlop={8} accessibilityRole="button"
                   accessibilityLabel={count > 0 ? `${label} (${count})` : label}
                   style={({pressed}) => [styles.iconBtn, pressed && styles.roundPressed]}>
            {loading
                ? <ActivityIndicator color={colors.primary}/>
                : <Icon size={18} color={colors.text} strokeWidth={iconStroke}/>}
            {count > 0 && <View style={styles.count}><ScaledText style={styles.countText}>{count > 99 ? '99+' : count}</ScaledText></View>}
        </Pressable>
    );
}

/**
 * The app's header. It is opaque and sits below the status bar / Dynamic Island, so content never scrolls under the
 * title or the back button. Left: a round back button (✕ on a sheet); centre: the title; right: the screen's
 * headerRight. A tab root (headerBackVisible: false, headerTitleAlign: 'left') shows a bold left-aligned title and no
 * button. Opened without history (a deep link), back goes to the home tab.
 */
export function AppHeader({back, options, route, navigation}: NativeStackHeaderProps) {
    const insets = useSafeAreaInsets();
    const pathname = usePathname();
    const isCustomer = pathname.startsWith('/customer');
    const activePortal = useOptionalAuth()?.activePortal ?? 'customer';
    const {t} = useI18n();
    const sheet = SHEETS.has(options.presentation ?? '');
    const title = typeof options.headerTitle === 'string' ? options.headerTitle : options.title ?? route.name;
    // A screen may draw its own title (the home greeting); it fills the title slot.
    const customTitle = typeof options.headerTitle === 'function'
        ? options.headerTitle({children: title, tintColor: colors.text})
        : null;
    const right = options.headerRight?.({tintColor: colors.primary, canGoBack: !!back});
    const root = options.headerBackVisible === false;
    const leftTitle = options.headerTitleAlign === 'left';

    const leave = () => {
        if (navigation.canGoBack()) navigation.goBack();
        else router.replace(resolvePortalEntryHref(activePortal));
    };
    const Icon = sheet ? X : ChevronLeft;
    const label = sheet ? t('common.close') : t('common.back');

    const row = (
        <View style={[styles.row, sheet && styles.rowSheet]}>
            {!root && (
                <View style={styles.side}>
                    <Pressable onPress={leave} hitSlop={8} accessibilityRole="button" accessibilityLabel={label}
                               style={({pressed}) => [styles.iconBtn, pressed && styles.roundPressed]}>
                        <Icon size={sheet ? 18 : 20} color={colors.text} strokeWidth={iconStroke}/>
                    </Pressable>
                </View>
            )}
            {customTitle ? <View style={styles.customTitle}>{customTitle}</View>
                : (
                    <ScaledText
                        style={[styles.title, leftTitle && styles.titleLeft]}
                        numberOfLines={1}
                        accessibilityRole="header">
                        {title}
                    </ScaledText>
                )}
            <View style={[styles.side, styles.sideRight, root && leftTitle && styles.sideAuto]}>{right}</View>
        </View>
    );

    return (
        // Fixed opaque minimalist header bar with hairline divider.
        <View
            style={[
                styles.bar,
                isCustomer && styles.barCustomer,
                {paddingTop: sheet ? 12 : insets.top},
            ]}>
            {!isCustomer && <AppBackground/>}
            {row}
        </View>
    );
}

const styles = StyleSheet.create({
    // Opaque & pinned header bar so scrolling content never bleeds through the top or top corners.
    bar: {
        backgroundColor: colors.canvas,
        zIndex: 20,
        overflow: 'hidden',
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.border,
    },
    barCustomer: {backgroundColor: colors.canvas},
    row: {height: 46, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8},
    rowSheet: {paddingHorizontal: 16},
    // Equal side slots keep the title centred whatever sits on the right.
    side: {minWidth: 36, alignItems: 'flex-start', justifyContent: 'center'},
    sideRight: {alignItems: 'flex-end'},
    iconBtn: {width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center'},
    roundPressed: {opacity: 0.65, backgroundColor: colors.slateLight},
    sideAuto: {minWidth: 0},
    customTitle: {flex: 1, justifyContent: 'center', paddingLeft: 2},
    count: {
        position: 'absolute', top: 0, right: -2, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 4,
        backgroundColor: colors.primary, borderWidth: 1.5, borderColor: colors.canvas, alignItems: 'center', justifyContent: 'center',
    },
    countText: {color: colors.white, fontSize: 10, fontWeight: '600'},
    title: {flex: 1, textAlign: 'center', fontSize: font.title, fontWeight: '600', letterSpacing: -0.15, color: colors.text},
    titleLeft: {textAlign: 'left', fontSize: font.heading, fontWeight: '600', letterSpacing: -0.25, paddingLeft: 2},
});
