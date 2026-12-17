import React, {forwardRef} from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import Constants from 'expo-constants';
import MapView, {type MapViewProps} from 'react-native-maps';
import {MapPin} from 'lucide-react-native';
import {ScaledText} from '@/components/ui';
import {colors, font, radius, spacing} from '@/styles/tokens';

function hasAndroidGoogleMapsKey(): boolean {
    if (Platform.OS !== 'android') return true;
    return Boolean(
        (Constants.expoConfig?.android as {config?: {googleMaps?: {apiKey?: string}}} | undefined)
            ?.config?.googleMaps?.apiKey?.trim(),
    );
}

/**
 * Prevents Android native `IllegalStateException: API key not found` crashes on APK builds
 * created without a Google Maps Android API key while keeping full native MapView on iOS
 * and on Android builds configured with `EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY`.
 */
export const SafeMapView = forwardRef<MapView, MapViewProps>(function SafeMapView(props, ref) {
    if (!hasAndroidGoogleMapsKey()) {
        const reg = props.initialRegion ?? props.region;
        const hasCoords = Boolean(
            reg && Number.isFinite(reg.latitude) && Number.isFinite(reg.longitude),
        );
        return (
            <View style={[styles.fallback, props.style]}>
                <MapPin size={22} color={colors.primary} strokeWidth={1.5}/>
                {hasCoords && reg ? (
                    <ScaledText style={styles.coords}>
                        {reg.latitude.toFixed(5)}, {reg.longitude.toFixed(5)}
                    </ScaledText>
                ) : null}
            </View>
        );
    }
    return <MapView ref={ref} {...props}/>;
});

const styles = StyleSheet.create({
    fallback: {
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.xs,
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        padding: spacing.md,
    },
    coords: {
        fontSize: font.caption,
        fontWeight: '600',
        color: colors.muted,
    },
});
