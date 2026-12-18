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
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ChevronLeft, Share2, type LucideIcon} from 'lucide-react-native';
import {CONTENT_WIDTH, ScaledText} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {colors, spacing} from '@/styles/tokens';

/**
 * Shopee-style full-bleed swipeable product photo gallery with floating circular Back/Share buttons
 * and a `1/3` counter badge.
 */
export function ListingHeroGallery({
    gallery,
    title,
    fallbackIcon: FallbackIcon,
    onBack,
    onShare,
}: {
    gallery: ImageSourcePropType[];
    title: string;
    fallbackIcon: LucideIcon;
    onBack: () => void;
    onShare: () => void;
}) {
    const {t} = useI18n();
    const insets = useSafeAreaInsets();
    const {width} = useWindowDimensions();
    const [photoIdx, setPhotoIdx] = useState(0);
    const galleryWidth = Math.min(width, CONTENT_WIDTH);

    return (
        <View style={styles.galleryBleed}>
            {gallery.length > 0 ? (
                <ScrollView
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    onMomentumScrollEnd={e => {
                        const idx = Math.round(e.nativeEvent.contentOffset.x / galleryWidth);
                        setPhotoIdx(Math.max(0, Math.min(gallery.length - 1, idx)));
                    }}>
                    {gallery.map((src, idx) => (
                        <Image
                            key={idx}
                            source={src}
                            style={[styles.galleryImg, {width: galleryWidth}]}
                            resizeMode="cover"
                            accessibilityLabel={`${title} ${idx + 1}`}
                        />
                    ))}
                </ScrollView>
            ) : (
                <View style={styles.coverFallback}>
                    <FallbackIcon size={48} color={colors.primary} strokeWidth={1.5}/>
                </View>
            )}

            <View style={[styles.floatingNav, {top: insets.top + 8}]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('common.back')}
                    onPress={onBack}
                    style={({pressed}) => [styles.floatBtn, pressed && styles.pressed]}>
                    <ChevronLeft size={22} color={colors.white} strokeWidth={1.5}/>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('mobile.overnight.reportShareBtn')}
                    onPress={onShare}
                    style={({pressed}) => [styles.floatBtn, pressed && styles.pressed]}>
                    <Share2 size={18} color={colors.white} strokeWidth={1.5}/>
                </Pressable>
            </View>

            {gallery.length > 1 ? (
                <View style={styles.counterPill}>
                    <ScaledText style={styles.counterText}>
                        {photoIdx + 1}/{gallery.length}
                    </ScaledText>
                </View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    galleryBleed: {marginHorizontal: -spacing.lg, marginTop: -spacing.lg, backgroundColor: colors.slate900},
    galleryImg: {height: 290},
    coverFallback: {height: 260, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryLight},
    floatingNav: {
        position: 'absolute',
        left: spacing.md,
        right: spacing.md,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    floatBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: colors.overlayPill,
        alignItems: 'center',
        justifyContent: 'center',
    },
    counterPill: {
        position: 'absolute',
        right: spacing.md,
        bottom: 24,
        paddingHorizontal: 10,
        paddingVertical: spacing.xs,
        borderRadius: 12,
        backgroundColor: colors.overlayPill,
    },
    counterText: {color: colors.white, fontSize: 11.5, fontWeight: '600'},
    pressed: {opacity: 0.75},
});
