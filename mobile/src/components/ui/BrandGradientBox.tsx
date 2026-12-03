import React, {useState, type ReactNode} from 'react';
import {StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle} from 'react-native';
import Svg, {Defs, LinearGradient, Rect, Stop} from 'react-native-svg';
import {brandGradient, colors} from '@/styles/tokens';

/**
 * Native SVG linear gradient container measured via onLayout so it stretches
 * pixel-perfectly edge-to-edge on iOS Fabric without SVG percentage clipping.
 */
export function BrandGradientBox({
    variant = 'brand',
    style,
    children,
}: {
    variant?: 'brand' | 'scrim';
    style?: StyleProp<ViewStyle>;
    children?: ReactNode;
}) {
    const [size, setSize] = useState({w: 0, h: 0});
    const id = variant === 'brand' ? 'uav-brand-grad' : 'uav-scrim-grad';
    const onLayout = (e: LayoutChangeEvent) => {
        const w = Math.ceil(e.nativeEvent.layout.width);
        const h = Math.ceil(e.nativeEvent.layout.height);
        if (w !== size.w || h !== size.h) setSize({w, h});
    };

    return (
        <View onLayout={onLayout} style={[styles.wrap, variant === 'brand' && styles.brandBg, style]}>
            {size.w > 0 && size.h > 0 ? (
                <Svg style={StyleSheet.absoluteFill} width={size.w} height={size.h} pointerEvents="none">
                    <Defs>
                        {variant === 'brand' ? (
                            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
                                <Stop offset="0" stopColor={brandGradient[0]}/>
                                <Stop offset="0.55" stopColor={brandGradient[1]}/>
                                <Stop offset="1" stopColor={brandGradient[2]}/>
                            </LinearGradient>
                        ) : (
                            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                                <Stop offset="0" stopColor={colors.slate900} stopOpacity="0"/>
                                <Stop offset="0.4" stopColor={colors.slate900} stopOpacity="0.5"/>
                                <Stop offset="1" stopColor={colors.slate900} stopOpacity="0.88"/>
                            </LinearGradient>
                        )}
                    </Defs>
                    <Rect x="0" y="0" width={size.w} height={size.h} fill={`url(#${id})`}/>
                </Svg>
            ) : null}
            {children}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {overflow: 'hidden'},
    brandBg: {backgroundColor: colors.primary},
});
