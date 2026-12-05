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
import {cardShadow, colors, radius, spacing} from '@/styles/tokens';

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
        <View style={[styles.wrap, {marginTop: -(insets.top + spacing.lg)}]}>
            <BrandGradientBox
                variant="brand"
                style={[styles.brandHeader, {paddingTop: insets.top + spacing.md}]}>
                <View style={styles.topBar}>
                    {status === 'signed-in' ? (
                        <View style={styles.identityRow} accessibilityRole="header">
                            <View style={styles.avatarRing}>
                                <UserAvatar size={34}/>
                            </View>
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
                                <AppLogo size={28}/>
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
                            style={({pressed}) => [styles.circleBtn, pressed && styles.pressed]}>
                            <CloudSun size={18} color={colors.white}/>
                        </Pressable>

                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('mobile.nav.support')}
                            onPress={() => router.push('/customer/support')}
                            style={({pressed}) => [styles.circleBtn, pressed && styles.pressed]}>
                            <MessageCircle size={18} color={colors.white}/>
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
                                <LogIn size={13} color={colors.primary}/>
                                <ScaledText style={styles.signInText} numberOfLines={1}>
                                    {t('mobile.shop.signInShort')}
                                </ScaledText>
                            </Pressable>
                        ) : null}
                    </View>
                </View>

                <Pressable
                    accessibilityRole="search"
                    accessibilityLabel={t('mobile.shop.searchFakePlaceholder')}
                    onPress={() => router.navigate('/customer/services')}
                    style={({pressed}) => [styles.searchBar, pressed && styles.pressed]}>
                    <Search size={17} color={colors.primary}/>
                    <AppText variant="small" style={styles.searchPlaceholder} numberOfLines={1}>
                        {t('mobile.shop.searchFakePlaceholder')}
                    </AppText>
                    <View style={styles.searchCta}>
                        <ScaledText style={styles.searchCtaText} numberOfLines={1}>
                            {t('mobile.nav.explore')}
                        </ScaledText>
                    </View>
                </Pressable>
            </BrandGradientBox>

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
    wrap: {marginHorizontal: -spacing.lg, marginTop: -spacing.lg},
    brandHeader: {
        paddingHorizontal: spacing.lg,
        paddingBottom: 42,
        gap: spacing.md,
        borderBottomLeftRadius: 22,
        borderBottomRightRadius: 22,
    },
    topBar: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm},
    identityRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1},
    avatarRing: {borderWidth: 1.5, borderColor: colors.headerBorderWhite, borderRadius: 20, padding: 1},
    logoTile: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerSub: {color: colors.headerSubWhite, fontSize: 11.5},
    headerTitle: {color: colors.white, fontWeight: '700'},
    headerActions: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    circleBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: colors.overlayLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    bellBadge: {
        position: 'absolute',
        top: -2,
        right: -3,
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        paddingHorizontal: spacing.xs,
        backgroundColor: colors.white,
        alignItems: 'center',
        justifyContent: 'center',
    },
    bellBadgeText: {color: colors.primary, fontSize: 10, fontWeight: '800'},
    signInPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        paddingHorizontal: 10,
        height: 34,
        borderRadius: 17,
        backgroundColor: colors.white,
    },
    signInText: {color: colors.primary, fontSize: 12, fontWeight: '700'},
    searchBar: {
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingLeft: spacing.md,
        paddingRight: 5,
        borderRadius: 22,
        backgroundColor: colors.surface,
        ...cardShadow,
    },
    searchPlaceholder: {flex: 1, color: colors.muted, fontSize: 13},
    searchCta: {
        paddingHorizontal: spacing.md,
        paddingVertical: 7,
        borderRadius: 18,
        backgroundColor: colors.primary,
    },
    searchCtaText: {color: colors.white, fontSize: 12, fontWeight: '700'},
    carouselPad: {paddingHorizontal: spacing.lg, marginTop: -28},
    carouselFrame: {
        borderRadius: radius.sheet,
        overflow: 'hidden',
        backgroundColor: colors.slate900,
        ...cardShadow,
    },
    slide: {height: 176, justifyContent: 'flex-end'},
    slideImage: {...StyleSheet.absoluteFill, width: '100%', height: '100%'},
    slideOverlay: {
        paddingHorizontal: spacing.md,
        paddingTop: 28,
        paddingBottom: spacing.md,
        gap: 3,
    },
    slideTitle: {color: colors.white, fontWeight: '700'},
    slideSub: {color: colors.headerSubWhite},
    dotsRow: {
        position: 'absolute',
        bottom: 10,
        right: spacing.md,
        flexDirection: 'row',
        gap: 5,
    },
    dot: {width: 6, height: 6, borderRadius: 3, backgroundColor: colors.overlayLight},
    dotActive: {width: 18, backgroundColor: colors.white},
    flex: {flex: 1},
    pressed: {opacity: 0.8},
});
