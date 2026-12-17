import React, {useState} from 'react';
import {
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    useWindowDimensions,
    View,
    type ImageSourcePropType,
} from 'react-native';
import {useRouter} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {CloudSun, LogIn, MessageCircle, Search, ShieldCheck} from 'lucide-react-native';
import {UserAvatar} from '@/components/profile/UserAvatar';
import {AppLogo} from '@/components/shared/BrandMark';
import {AppText, Badge, CONTENT_WIDTH, ScaledText} from '@/components/ui';
import {BrandGradientBox} from '@/components/ui/BrandGradientBox';
import {usePublicSupportSession} from '@/hooks/usePublicSupportMobile';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {cleanEntityName} from '@/utils/clean-text';
import {colors, font, iconStroke, radius, spacing} from '@/styles/tokens';

const HERO_IMAGES: readonly ImageSourcePropType[] = [
    require('../../../assets/hero/uav-hero-1.webp') as ImageSourcePropType,
    require('../../../assets/hero/uav-hero-2.webp') as ImageSourcePropType,
    require('../../../assets/hero/uav-hero-3.webp') as ImageSourcePropType,
];

/**
 * Shopee-style crimson commerce top header (greeting + weather/bell + search bar)
 * paired with a swipeable 3-slide commercial UAV photo carousel.
 */
export function MarketplaceSearchHero() {
    const {t, formatDate} = useI18n();
    const {status, user} = useAuth();
    const {unreadCount} = usePublicSupportSession(false);
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const {width} = useWindowDimensions();
    const [activeSlide, setActiveSlide] = useState(0);
    const [frameWidth, setFrameWidth] = useState(0);
    const slideWidth =
        frameWidth > 0
            ? frameWidth
            : Math.max(260, Math.min(width, CONTENT_WIDTH) - spacing.lg * 2);

    const slides = [
        {
            key: 's1',
            image: HERO_IMAGES[0],
            title: t('mobile.overnight.slide1Title'),
            sub: t('mobile.overnight.slide1Sub'),
        },
        {
            key: 's2',
            image: HERO_IMAGES[1],
            title: t('mobile.overnight.slide2Title'),
            sub: t('mobile.overnight.slide2Sub'),
        },
        {
            key: 's3',
            image: HERO_IMAGES[2],
            title: t('mobile.overnight.slide3Title'),
            sub: t('mobile.overnight.slide3Sub'),
        },
    ];

    return (
        <View style={styles.wrap}>
            <View style={[styles.cleanHeader, {paddingTop: insets.top + spacing.sm}]}>
                <View style={styles.topBar}>
                    {status === 'signed-in' ? (
                        <View style={styles.identityRow} accessibilityRole="header">
                            <UserAvatar size={32}/>
                            <View style={styles.flex}>
                                <AppText variant="caption" style={styles.headerSub} numberOfLines={1}>
                                    {t('mobile.home.greeting').replace(/,$/, '')} ·{' '}
                                    {formatDate(new Date(), {weekday: 'short', day: 'numeric', month: 'numeric'})}
                                </AppText>
                                <AppText variant="title" style={styles.headerTitle} numberOfLines={1}>
                                    {cleanEntityName(user?.fullName || user?.username || '')}
                                </AppText>
                            </View>
                        </View>
                    ) : (
                        <View style={styles.identityRow} accessibilityRole="header">
                            <View style={styles.logoTile}>
                                <AppLogo size={26}/>
                            </View>
                            <View style={styles.flex}>
                                <AppText variant="caption" style={styles.headerSub} numberOfLines={1}>
                                    {t('mobile.shop.guestHeaderSub')}
                                </AppText>
                                <AppText
                                    variant="title"
                                    style={styles.headerTitle}
                                    numberOfLines={1}
                                    adjustsFontSizeToFit
                                    minimumFontScale={0.78}>
                                    {t('mobile.shop.guestHeaderTitle')}
                                </AppText>
                            </View>
                        </View>
                    )}

                    <View style={styles.headerActions}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('mobile.nav.weather')}
                            onPress={() => router.push('/customer/weather')}
                            style={({pressed}) => [styles.ghostBtn, pressed && styles.pressed]}>
                            <CloudSun size={18} color={colors.textSecondary} strokeWidth={iconStroke}/>
                        </Pressable>

                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('mobile.nav.support')}
                            onPress={() => router.push('/customer/support')}
                            style={({pressed}) => [styles.ghostBtn, pressed && styles.pressed]}>
                            <MessageCircle size={18} color={colors.textSecondary} strokeWidth={iconStroke}/>
                            {unreadCount > 0 ? (
                                <View style={styles.bellBadge}>
                                    <ScaledText style={styles.bellBadgeText} numberOfLines={1}>
                                        {unreadCount > 99 ? '99+' : unreadCount}
                                    </ScaledText>
                                </View>
                            ) : null}
                        </Pressable>

                        {status !== 'signed-in' ? (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={t('mobile.shop.signInShort')}
                                onPress={() => router.push('/login')}
                                style={({pressed}) => [styles.signInPill, pressed && styles.pressed]}>
                                <LogIn size={13} color={colors.white} strokeWidth={iconStroke}/>
                                <ScaledText style={styles.signInText} numberOfLines={1}>
                                    {t('mobile.shop.signInShort')}
                                </ScaledText>
                            </Pressable>
                        ) : null}
                    </View>
                </View>

                <Pressable
                    accessibilityRole="search"
                    accessibilityLabel={t('mobile.marketplace.searchPlaceholder')}
                    onPress={() => router.navigate('/customer/services')}
                    style={({pressed}) => [styles.searchBar, pressed && styles.pressed]}>
                    <Search size={15} color={colors.muted} strokeWidth={iconStroke}/>
                    <AppText variant="small" style={styles.searchPlaceholder} numberOfLines={1}>
                        {t('mobile.marketplace.searchPlaceholder')}
                    </AppText>
                    <View style={styles.searchCta}>
                        <ScaledText style={styles.searchCtaText} numberOfLines={1}>
                            {t('mobile.nav.explore')}
                        </ScaledText>
                    </View>
                </Pressable>
            </View>

            <View style={styles.carouselPad}>
                <View
                    style={styles.carouselFrame}
                    onLayout={event => {
                        const next = Math.round(event.nativeEvent.layout.width);
                        if (next > 0 && next !== frameWidth) setFrameWidth(next);
                    }}>
                    <ScrollView
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        onMomentumScrollEnd={event => {
                            const idx = Math.round(event.nativeEvent.contentOffset.x / slideWidth);
                            setActiveSlide(Math.max(0, Math.min(slides.length - 1, idx)));
                        }}>
                        {slides.map(slide => (
                            <Pressable
                                key={slide.key}
                                accessibilityRole="button"
                                accessibilityLabel={slide.title}
                                onPress={() => router.navigate('/customer/services')}
                                style={[styles.slide, {width: slideWidth}]}>
                                <Image
                                    source={slide.image}
                                    style={styles.slideImage}
                                    resizeMode="cover"
                                    accessibilityLabel={slide.title}
                                />
                                <BrandGradientBox variant="scrim" style={styles.slideOverlay}>
                                    <Badge
                                        icon={ShieldCheck}
                                        label={t('mobile.shop.mallBadge')}
                                        background={colors.primary}
                                        color={colors.white}
                                    />
                                    <AppText variant="title" style={styles.slideTitle} numberOfLines={2}>
                                        {slide.title}
                                    </AppText>
                                    <AppText variant="caption" style={styles.slideSub} numberOfLines={1}>
                                        {slide.sub}
                                    </AppText>
                                </BrandGradientBox>
                            </Pressable>
                        ))}
                    </ScrollView>
                    <View style={styles.dotsRow}>
                        {slides.map((slide, idx) => (
                            <View
                                key={slide.key}
                                style={[styles.dot, idx === activeSlide && styles.dotActive]}
                            />
                        ))}
                    </View>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {width: '100%'},
    cleanHeader: {
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.md,
        gap: spacing.md,
        backgroundColor: colors.canvas,
    },
    topBar: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm},
    identityRow: {flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1},
    logoTile: {
        width: 32,
        height: 32,
        borderRadius: radius.control,
        backgroundColor: colors.surfaceSubtle,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerSub: {color: colors.muted, fontSize: font.caption, lineHeight: 15},
    headerTitle: {color: colors.text, fontSize: font.title, fontWeight: '600', letterSpacing: -0.2, lineHeight: 20},
    headerActions: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    ghostBtn: {
        width: 34,
        height: 34,
        borderRadius: radius.control,
        alignItems: 'center',
        justifyContent: 'center',
    },
    bellBadge: {
        position: 'absolute',
        top: 1,
        right: 1,
        minWidth: 16,
        height: 16,
        borderRadius: 8,
        paddingHorizontal: 3,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    bellBadgeText: {color: colors.white, fontSize: 9.5, fontWeight: '600'},
    signInPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        paddingHorizontal: 10,
        height: 30,
        borderRadius: 15,
        backgroundColor: colors.primary,
    },
    signInText: {color: colors.white, fontSize: 12, fontWeight: '600'},
    searchBar: {
        minHeight: 38,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingLeft: spacing.md,
        paddingRight: 4,
        borderRadius: 10,
        backgroundColor: colors.surfaceSubtle,
    },
    searchPlaceholder: {flex: 1, color: colors.muted, fontSize: 13},
    searchCta: {
        paddingHorizontal: 11,
        paddingVertical: 5,
        borderRadius: 7,
        backgroundColor: colors.primary,
    },
    searchCtaText: {color: colors.white, fontSize: 12, fontWeight: '600'},
    carouselPad: {paddingHorizontal: spacing.lg},
    carouselFrame: {
        borderRadius: radius.card,
        overflow: 'hidden',
        backgroundColor: colors.slate900,
    },
    slide: {height: 164, justifyContent: 'flex-end'},
    slideImage: {...StyleSheet.absoluteFill, width: '100%', height: '100%'},
    slideOverlay: {
        paddingHorizontal: 14,
        paddingTop: 28,
        paddingBottom: 12,
        gap: 3,
    },
    slideTitle: {color: colors.white, fontSize: font.title, fontWeight: '600', letterSpacing: -0.2},
    slideSub: {color: colors.headerSubWhite, fontSize: font.caption},
    dotsRow: {
        position: 'absolute',
        bottom: 10,
        right: spacing.md,
        flexDirection: 'row',
        gap: 4,
    },
    dot: {width: 5, height: 5, borderRadius: 2.5, backgroundColor: colors.overlayLight},
    dotActive: {width: 14, backgroundColor: colors.white},
    flex: {flex: 1},
    pressed: {opacity: 0.72},
});
