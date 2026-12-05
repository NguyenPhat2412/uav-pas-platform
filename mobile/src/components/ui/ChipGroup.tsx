import React, {useCallback, useEffect, useRef} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {GlassSurface, liquidGlass} from './Glass';
import {colors, font, radius, spacing} from '@/styles/tokens';
import {useTextScale} from '@/providers/TextSizeContext';
import {Text, type StyleProp, type TextProps, type TextStyle} from 'react-native';

function scaledFont(style: StyleProp<TextStyle>, scale: number): TextStyle | null {
    if (scale === 1) return null;
    const {fontSize, lineHeight} = StyleSheet.flatten(style) ?? {};
    return {
        ...(fontSize ? {fontSize: Math.round(fontSize * scale)} : null),
        ...(lineHeight ? {lineHeight: Math.round(lineHeight * scale)} : null),
    };
}

function ChipLabel({style, ...props}: TextProps) {
    const scale = useTextScale();
    return <Text {...props} style={[style, scaledFont(style, scale)]}/>;
}

/** Selectable chips (scrollable row with auto-scroll to active chip, or wrapped inside cards when wrap is true). */
export function ChipGroup<T extends string>({options, value, onChange, wrap = false}: {
    options: { value: T; label: string }[]; value: T; onChange: (value: T) => void; wrap?: boolean;
}) {
    const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const layoutsRef = useRef<Record<string, { x: number; width: number }>>({});

    const scrollActiveIntoView = useCallback((targetValue: string, animated: boolean) => {
        if (wrap) return;
        const pos = layoutsRef.current[targetValue];
        if (!pos) return;
        scrollRef.current?.scrollTo({x: Math.max(0, pos.x - 24), animated});
    }, [wrap]);

    useEffect(() => {
        scrollActiveIntoView(value, true);
    }, [value, scrollActiveIntoView]);

    const items = options.map(option => {
        const active = option.value === value;
        return (
            <Pressable
                key={option.value}
                onLayout={event => {
                    layoutsRef.current[option.value] = {
                        x: event.nativeEvent.layout.x,
                        width: event.nativeEvent.layout.width,
                    };
                    if (option.value === value && !wrap) scrollActiveIntoView(option.value, false);
                }}
                onPress={() => onChange(option.value)}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityState={{selected: active}}>
                <GlassSurface
                    interactive
                    tint={active ? colors.slateDark : colors.slateLight}
                    style={[styles.chip, wrap && styles.chipWrapItem, liquidGlass && styles.chipGlass]}
                    fallback={active ? styles.chipActive : undefined}>
                    <ChipLabel numberOfLines={1} style={[styles.chipText, active && styles.chipTextActive]}>
                        {option.label}
                    </ChipLabel>
                </GlassSurface>
            </Pressable>
        );
    });

    if (wrap) return <View style={styles.chipsWrap}>{items}</View>;
    return (
        <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {items}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    chips: {gap: spacing.sm, paddingVertical: spacing.xxs},
    chipsWrap: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs},
    chip: {
        borderRadius: radius.control, borderWidth: 1, borderColor: colors.inputBorder, backgroundColor: colors.surface,
        paddingHorizontal: spacing.md, paddingVertical: spacing.sm, maxWidth: '100%',
    },
    chipWrapItem: {paddingHorizontal: spacing.md, paddingVertical: spacing.xs6},
    chipActive: {backgroundColor: colors.slateDark, borderColor: colors.slateDark},
    chipGlass: {borderWidth: 0, backgroundColor: 'transparent', borderRadius: 999},
    chipText: {fontSize: font.small, color: colors.text, fontWeight: '500', flexShrink: 1},
    chipTextActive: {color: colors.white},
});
