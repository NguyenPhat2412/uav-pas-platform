import React from 'react';
import {Pressable, StyleSheet, TextInput, View} from 'react-native';
import {Search, SlidersHorizontal, X} from 'lucide-react-native';
import {ScaledText} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {colors, font, radius, spacing} from '@/styles/tokens';

/** Single unified 44px search + filter pill aligned flush with the mobile frame. */
export function ServicesSearchBar({
    keyword,
    onChangeKeyword,
    filtersExpanded,
    activeFilterCount,
    onToggleFilters,
}: {
    keyword: string;
    onChangeKeyword: (value: string) => void;
    filtersExpanded: boolean;
    activeFilterCount: number;
    onToggleFilters: () => void;
}) {
    const {t} = useI18n();
    const filterActive = filtersExpanded || activeFilterCount > 0;

    return (
        <View style={styles.searchBar}>
            <Search size={16} color={colors.muted} strokeWidth={1.5}/>
            <TextInput
                value={keyword}
                onChangeText={onChangeKeyword}
                placeholder={t('mobile.marketplace.searchPlaceholder')}
                placeholderTextColor={colors.muted}
                returnKeyType="search"
                accessibilityLabel={t('mobile.marketplace.searchPlaceholder')}
                style={styles.searchInput}
            />
            {keyword.length > 0 ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('common.close')}
                    hitSlop={8}
                    onPress={() => onChangeKeyword('')}
                    style={({pressed}) => [styles.clearBtn, pressed && styles.pressed]}>
                    <X size={14} color={colors.muted} strokeWidth={1.5}/>
                </Pressable>
            ) : null}
            <View style={styles.divider}/>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('mobile.shop.filterToggleBtn')}
                onPress={onToggleFilters}
                style={({pressed}) => [styles.filterChip, filterActive && styles.filterChipActive, pressed && styles.pressed]}>
                <SlidersHorizontal size={14} color={filterActive ? colors.white : colors.slateDark} strokeWidth={1.5}/>
                <ScaledText numberOfLines={1} style={[styles.filterText, filterActive && styles.filterTextActive]}>
                    {activeFilterCount > 0
                        ? `${t('mobile.shop.filterToggleBtn')} (${activeFilterCount})`
                        : t('mobile.shop.filterToggleBtn')}
                </ScaledText>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    searchBar: {
        width: '100%',
        height: 44,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: colors.inputBorder,
        paddingLeft: spacing.sm,
        paddingRight: spacing.xs,
        gap: spacing.xs,
        overflow: 'hidden',
    },
    searchInput: {
        flex: 1,
        minWidth: 0,
        height: 42,
        fontSize: font.small,
        color: colors.text,
        paddingVertical: 0,
    },
    clearBtn: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: colors.slateLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    divider: {width: StyleSheet.hairlineWidth, height: 22, backgroundColor: colors.border},
    filterChip: {
        height: 34,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.control - 2,
        backgroundColor: colors.slateLight,
    },
    filterChipActive: {backgroundColor: colors.primary},
    filterText: {fontSize: 12, fontWeight: '600', color: colors.slateDark},
    filterTextActive: {color: colors.white},
    pressed: {opacity: 0.72},
});
