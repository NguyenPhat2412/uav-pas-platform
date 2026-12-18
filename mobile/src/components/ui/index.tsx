import {SkeletonList} from './Skeleton';
import {FieldLabel} from './FieldLabel';
import React, {type ComponentType, createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';
import {
    ActivityIndicator, Alert, Keyboard, KeyboardAvoidingView, Platform, Pressable, RefreshControl,
    ScrollView, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextProps, TextStyle, View, ViewStyle,
} from 'react-native';
import {SafeAreaView, useSafeAreaInsets, type Edge} from 'react-native-safe-area-context';
import {usePathname} from 'expo-router';
import {AlertTriangle, Eye, EyeOff, Inbox, type LucideIcon} from 'lucide-react-native';
import {GlassSurface, liquidGlass} from './Glass';
import {cardShadow, colors, font, iconStroke, radius, spacing} from '@/styles/tokens';
import {AppBackground} from '@/components/layout/AppBackground';
import {OfflineBanner} from '@/components/shared/OfflineBanner';
import {useI18n} from '@/providers/I18nContext';
import {useTextScale} from '@/providers/TextSizeContext';

export {FieldLabel, GlassSurface, liquidGlass};
export {ChipGroup} from './ChipGroup';

/** Widest a content column grows (phones use the full width; iPad and landscape centre it). */
export const CONTENT_WIDTH = 640;

type TextVariant = 'display' | 'heading' | 'title' | 'body' | 'small' | 'caption';

const TEXT: Record<TextVariant, TextStyle> = {
    display: {fontSize: font.display, lineHeight: 32, fontWeight: '600', letterSpacing: -0.4, color: colors.text},
    heading: {fontSize: font.heading, lineHeight: 24, fontWeight: '600', letterSpacing: -0.25, color: colors.text},
    title: {fontSize: font.title, lineHeight: 21, fontWeight: '600', letterSpacing: -0.15, color: colors.text},
    body: {fontSize: font.body, lineHeight: 21, fontWeight: '400', color: colors.text},
    small: {fontSize: font.small, lineHeight: 18, fontWeight: '400', color: colors.textSecondary},
    caption: {fontSize: font.caption, lineHeight: 16, fontWeight: '400', color: colors.muted},
};

/** fontSize and lineHeight of a style times the in-app text size (Account → Cỡ chữ); nothing to add at the normal size. */
function scaledFont(style: StyleProp<TextStyle>, scale: number): TextStyle | null {
    if (scale === 1) return null;
    const {fontSize, lineHeight} = StyleSheet.flatten(style) ?? {};
    return {
        ...(fontSize ? {fontSize: Math.round(fontSize * scale)} : null),
        ...(lineHeight ? {lineHeight: Math.round(lineHeight * scale)} : null),
    };
}

/** Every piece of text in the app goes through here (or AppText), so the text size setting reaches it. */
export function ScaledText({style, ...props}: TextProps) {
    const scale = useTextScale();
    return <Text {...props} style={[style, scaledFont(style, scale)]}/>;
}

export function AppText({variant = 'body', style, children, numberOfLines, selectable, adjustsFontSizeToFit, minimumFontScale}: {
    variant?: TextVariant; style?: StyleProp<TextStyle>; children: ReactNode;
    numberOfLines?: number; selectable?: boolean; adjustsFontSizeToFit?: boolean; minimumFontScale?: number;
}) {
    return (
        <ScaledText style={[TEXT[variant], style]} numberOfLines={numberOfLines} selectable={selectable}
                    adjustsFontSizeToFit={adjustsFontSizeToFit} minimumFontScale={minimumFontScale}>{children}</ScaledText>
    );
}

/** Native stack screen with pull-to-refresh, centred max-width column, and keyboard auto-reveal. */
const KeyboardReveal = createContext<{ reveal: () => void; anchor: React.RefObject<React.ComponentRef<typeof View> | null> } | null>(null);

/** Wraps a form submit button so Screen keeps it visible above the keyboard while typing. */
export function KeyboardAnchor({children}: { children: ReactNode }) {
    const screen = useContext(KeyboardReveal);
    return <View ref={screen?.anchor} collapsable={false}>{children}</View>;
}

export function Screen({children, onRefresh, refreshing = false, scroll = true, edges = [], contentStyle, maxWidth = CONTENT_WIDTH, onScrollOffset}: {
    children: ReactNode;
    onRefresh?: () => void;
    refreshing?: boolean;
    scroll?: boolean;
    edges?: Edge[];
    contentStyle?: StyleProp<ViewStyle>;
    maxWidth?: number;
    onScrollOffset?: (y: number) => void;
}) {
    const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const anchor = useRef<React.ComponentRef<typeof View>>(null);
    const scrolled = useRef(0);
    const insets = useSafeAreaInsets();
    const pathname = usePathname();
    const isTabRoot = /^\/(customer|operations)\/(?:\(tabs\)\/)?(home|missions|services|notifications|account|sar|fleet|weather)\/?$/.test(pathname);
    const top = edges.includes('top') ? insets.top : 0;
    const reveal = useCallback(() => {
        requestAnimationFrame(() => {
            const field = TextInput.State.currentlyFocusedInput();
            const keyboard = Keyboard.metrics();
            const target = anchor.current;
            if (!field || !keyboard || !target || !Keyboard.isVisible()) return;
            target.measureInWindow((_x, y, _width, height) => field.measureInWindow((_fx, fieldY) => {
                const hidden = y + height + spacing.md - keyboard.screenY;
                const room = fieldY - 28 - top - spacing.sm;
                const by = Math.min(hidden, room);
                if (by > 0) scrollRef.current?.scrollTo({y: scrolled.current + by, animated: true});
            }));
        });
    }, [top]);
    useEffect(() => {
        const shown = Keyboard.addListener('keyboardDidShow', reveal);
        return () => shown.remove();
    }, [reveal]);
    const keyboardReveal = useMemo(() => ({reveal, anchor}), [reveal]);
    const effectiveEdges = isTabRoot || edges.includes('bottom') ? edges : [...edges, 'bottom' as const];
    const bottomPad = (isTabRoot ? insets.bottom : 0) + spacing.xxl;
    useEffect(() => {
        if (typeof __DEV__ === 'undefined' || !__DEV__) return;
        const g = globalThis as { __uavScrollRefs?: Record<string, typeof scrollRef>; __uavScrollBottom?: boolean };
        (g.__uavScrollRefs ??= {})[pathname] = scrollRef;
        const timer = g.__uavScrollBottom
            ? setTimeout(() => scrollRef.current?.scrollToEnd({animated: false}), 250)
            : null;
        return () => {
            if (timer) clearTimeout(timer);
            if (g.__uavScrollRefs?.[pathname] === scrollRef) delete g.__uavScrollRefs[pathname];
        };
    }, [pathname]);
    const effectiveMaxWidth = (typeof __DEV__ !== 'undefined' && __DEV__ && (globalThis as { __uavDevMaxWidth?: number | null }).__uavDevMaxWidth) || maxWidth;
    const column = (
        <View style={[styles.column, {maxWidth: effectiveMaxWidth}, contentStyle]}>
            <OfflineBanner/>
            {children}
        </View>
    );
    return (
        <SafeAreaView edges={effectiveEdges} style={styles.screen}>
            <AppBackground/>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' && !scroll ? 'padding' : undefined} style={styles.flex}>
                {scroll ? (
                    <ScrollView
                        ref={scrollRef}
                        onContentSizeChange={() => {
                            if (typeof __DEV__ !== 'undefined' && __DEV__ && (globalThis as { __uavScrollBottom?: boolean }).__uavScrollBottom) {
                                scrollRef.current?.scrollToEnd({animated: false});
                            }
                        }}
                        onScroll={event => {
                            const y = event.nativeEvent.contentOffset.y;
                            scrolled.current = y;
                            onScrollOffset?.(y);
                        }}
                        scrollEventThrottle={16}
                        contentInsetAdjustmentBehavior={isTabRoot ? 'automatic' : 'never'}
                        automaticallyAdjustsScrollIndicatorInsets={isTabRoot}
                        directionalLockEnabled
                        alwaysBounceHorizontal={false}
                        showsHorizontalScrollIndicator={false}
                        automaticallyAdjustKeyboardInsets
                        contentContainerStyle={[styles.content, {paddingBottom: bottomPad}]}
                        keyboardShouldPersistTaps="handled"
                        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary}/> : undefined}>
                        <KeyboardReveal.Provider value={keyboardReveal}>{column}</KeyboardReveal.Provider>
                    </ScrollView>
                ) : column}
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

export function Card({children, style, onPress, accessibilityLabel}: {
    children: ReactNode;
    style?: StyleProp<ViewStyle>;
    onPress?: () => void;
    accessibilityLabel?: string;
}) {
    if (!onPress) return <View style={[styles.card, style]}>{children}</View>;
    return (
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
                   style={({pressed}) => [styles.card, pressed && styles.pressed, style]}>
            {children}
        </Pressable>
    );
}

type ButtonTone = 'primary' | 'secondary' | 'ghost' | 'danger';

const BUTTON: Record<ButtonTone, { background: string; text: string; border: string }> = {
    primary: {background: colors.primary, text: colors.white, border: colors.primary},
    secondary: {background: colors.surface, text: colors.text, border: colors.inputBorder},
    ghost: {background: 'transparent', text: colors.primary, border: 'transparent'},
    danger: {background: colors.danger, text: colors.white, border: colors.danger},
};

export function Button({label, onPress, tone = 'primary', size = 'md', loading = false, disabled = false, icon: Icon, style}: {
    label: string; onPress: () => void; tone?: ButtonTone; size?: 'md' | 'sm';
    loading?: boolean; disabled?: boolean; icon?: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>; style?: StyleProp<ViewStyle>;
}) {
    const palette = BUTTON[tone];
    const inactive = disabled || loading;
    const compact = size === 'sm';
    return (
        <Pressable
            onPress={onPress} disabled={inactive} accessibilityRole="button" accessibilityLabel={label}
            accessibilityState={{disabled: inactive, busy: loading}}
            style={({pressed}) => [styles.button, compact && styles.buttonSm, {backgroundColor: palette.background, borderColor: palette.border},
                inactive && styles.disabled, pressed && styles.pressed, style]}>
            {loading ? <ActivityIndicator size="small" color={palette.text}/> : Icon ? <Icon size={compact ? 14 : 16} color={palette.text} strokeWidth={iconStroke}/> : null}
            <ScaledText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={[styles.buttonText, compact && styles.buttonTextSm, {color: palette.text}]}>{label}</ScaledText>
        </Pressable>
    );
}

export function TextField({label, required, optional, error, hint, style, ...input}: TextInputProps & {
    label?: string; required?: boolean; optional?: boolean; error?: string | null; hint?: string;
}) {
    const scale = useTextScale();
    const {t} = useI18n();
    const screen = useContext(KeyboardReveal);
    const secure = !!input.secureTextEntry;
    const [hidden, setHidden] = useState(true);
    const [focused, setFocused] = useState(false);
    const EyeIcon = hidden ? Eye : EyeOff;
    return (
        <View style={[styles.field, style as StyleProp<ViewStyle>]}>
            <FieldLabel label={label} required={required} optional={optional}/>
            <View>
                <TextInput
                    placeholderTextColor={colors.muted}
                    accessibilityLabel={label || input.placeholder}
                    {...input}
                    secureTextEntry={secure && hidden}
                    onFocus={event => {
                        setFocused(true);
                        input.onFocus?.(event);
                        screen?.reveal();
                    }}
                    onBlur={event => {
                        setFocused(false);
                        input.onBlur?.(event);
                    }}
                    style={[styles.input, scaledFont(styles.input, scale), input.multiline && styles.multiline,
                        secure && styles.inputSecure, focused && styles.inputFocused, !!error && styles.inputError]}
                />
                {secure && (
                    <Pressable onPress={() => setHidden(value => !value)} style={styles.eye} accessibilityRole="button"
                               accessibilityLabel={t(hidden ? 'authShared.showPassword' : 'authShared.hidePassword')}>
                        <EyeIcon size={17} color={colors.muted} strokeWidth={iconStroke}/>
                    </Pressable>
                )}
            </View>
            {error ? <ScaledText style={styles.error} accessibilityRole="alert">{error}</ScaledText>
                : hint ? <ScaledText style={styles.hint}>{hint}</ScaledText> : null}
        </View>
    );
}

export function Badge({label, background = colors.slateLight, color = colors.slateDark, icon: Icon}: {
    label: string;
    background?: string;
    color?: string;
    icon?: LucideIcon;
}) {
    return (
        <View style={[styles.badge, {backgroundColor: background}]}>
            {Icon && <Icon size={12} color={color} strokeWidth={iconStroke}/>}
            <ScaledText style={[styles.badgeText, {color}]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>{label}</ScaledText>
        </View>
    );
}

export function SectionTitle({title, action}: { title: string; action?: ReactNode }) {
    return (
        <View style={styles.sectionTitle}>
            <AppText variant="title" style={styles.sectionTitleText}>{title}</AppText>
            {action}
        </View>
    );
}

export {ListingGridSkeleton, Skeleton, SkeletonList} from './Skeleton';

/** First-load placeholder: card-shaped skeletons instead of a spinner; the label stays for screen readers. */
export function LoadingState({label}: { label?: string }) {
    return <SkeletonList label={label}/>;
}

export function ErrorState({message, retryLabel, onRetry}: { message: string; retryLabel?: string; onRetry?: () => void }) {
    return (
        <View style={styles.state} accessibilityRole="alert">
            <AlertTriangle size={24} color={colors.danger} strokeWidth={iconStroke}/>
            <AppText variant="small" style={styles.center}>{message}</AppText>
            {onRetry && retryLabel ? <Button label={retryLabel} tone="secondary" onPress={onRetry}/> : null}
        </View>
    );
}

export function EmptyState({message, icon: Icon = Inbox, action}: { message: string; icon?: LucideIcon; action?: ReactNode }) {
    return (
        <View style={styles.state}>
            <Icon size={26} color={colors.muted} strokeWidth={iconStroke}/>
            <AppText variant="small" style={styles.center}>{message}</AppText>
            {action}
        </View>
    );
}

/** Huỷ / Xoá prompt to show before a delete the user cannot undo. */
export function useConfirmDestructive() {
    const {t} = useI18n();
    return (title: string, message: string, onConfirm: () => void) =>
        Alert.alert(title, message, [
            {text: t('common.cancel'), style: 'cancel'},
            {text: t('mobile.provider.deleteDocBtn'), style: 'destructive', onPress: onConfirm},
        ]);
}

export const styles = StyleSheet.create({
    flex: {flex: 1},
    screen: {flex: 1, backgroundColor: colors.canvas, overflow: 'hidden'},
    // Cards sit on the gradient; a hairline keeps them distinct without heavy shadows.
    content: {flexGrow: 1, padding: spacing.md, paddingBottom: spacing.xxl},
    column: {width: '100%', alignSelf: 'center', gap: spacing.md},
    card: {
        backgroundColor: colors.surface, borderRadius: radius.card, padding: 14, borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border, gap: spacing.sm, overflow: 'hidden', ...cardShadow,
    },
    pressed: {opacity: 0.72},
    disabled: {opacity: 0.5},
    button: {
        minHeight: 40, borderRadius: radius.control, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing.md,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    },
    buttonSm: {minHeight: 32, paddingHorizontal: 10, paddingVertical: spacing.xs, gap: spacing.xs6},
    buttonText: {fontSize: font.body, fontWeight: '500', flexShrink: 1},
    buttonTextSm: {fontSize: font.small, fontWeight: '500'},
    field: {gap: spacing.xs},
    label: {fontSize: font.small, fontWeight: '500', color: colors.text},
    input: {
        minHeight: 38, borderRadius: radius.control, borderWidth: 1, borderColor: colors.inputBorder, backgroundColor: colors.surface,
        paddingHorizontal: 11, fontSize: font.body, color: colors.text,
    },
    inputFocused: {borderColor: colors.primary},
    inputSecure: {paddingRight: 40},
    eye: {position: 'absolute', right: 0, top: 0, bottom: 0, width: 40, alignItems: 'center', justifyContent: 'center'},
    multiline: {minHeight: 76, paddingTop: spacing.sm, textAlignVertical: 'top'},
    inputError: {borderColor: colors.danger},
    error: {fontSize: font.caption, color: colors.danger},
    hint: {fontSize: font.caption, color: colors.muted},
    badge: {flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', borderRadius: radius.control, paddingHorizontal: 10, paddingVertical: spacing.xs, maxWidth: '100%'},
    badgeText: {fontSize: font.caption, fontWeight: '600'},
    sectionTitle: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm},
    sectionTitleText: {flexShrink: 1},
    state: {alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.xl, backgroundColor: colors.glassSurface, borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border},
    center: {textAlign: 'center'},
});
