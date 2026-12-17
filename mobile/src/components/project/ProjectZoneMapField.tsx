import React, {useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import type MapView from 'react-native-maps';
import {Marker, Polygon} from 'react-native-maps';
import {SafeMapView} from '@/components/map/SafeMapView';
import {LocateFixed, RotateCcw} from 'lucide-react-native';
import {AppText, Badge, Button, FieldLabel} from '@/components/ui';
import {useDeviceLocation} from '@/hooks/useDeviceLocation';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {
    circleToGeoJsonPolygon,
    geoJsonPolygonToVertices,
    verticesToGeoJsonPolygon,
} from '@/shared/forms/project-form';
import {airspaceMapTone, colors, radius, spacing} from '@/styles/tokens';

/**
 * Interactive Apple Map polygon / GPS flight-zone picker producing `areaGeoJson`
 * for both Project boundaries and the 3-step Project Subscription wizard.
 */
export function ProjectZoneMapField({
    label,
    required = false,
    optional = false,
    value,
    onChange,
}: {
    label: string;
    required?: boolean;
    optional?: boolean;
    value?: string | null;
    onChange: (nextGeoJson: string) => void;
}) {
    const {t} = useI18n();
    const toast = useToast();
    const location = useDeviceLocation();
    const mapRef = useRef<MapView | null>(null);
    const [draftPoints, setDraftPoints] = useState<[number, number][]>([]);
    const vertices = geoJsonPolygonToVertices(value);
    const activeVertices = vertices.length > 0 ? vertices : draftPoints;
    const coords = activeVertices.map(([latitude, longitude]) => ({latitude, longitude}));

    const center =
        coords[0] ?? {
            latitude: location.point.lat,
            longitude: location.point.lng,
        };

    const handleTapMap = (latitude: number, longitude: number) => {
        const next: [number, number][] = [...activeVertices, [latitude, longitude]];
        if (next.length >= 3) {
            setDraftPoints([]);
            onChange(verticesToGeoJsonPolygon(next));
        } else {
            setDraftPoints(next);
        }
    };

    const handleUseMyGps = async () => {
        const found = await location.locate();
        if (!found) {
            toast.show(t('weather.workspace.locateDenied'), 'error');
            return;
        }
        setDraftPoints([]);
        onChange(circleToGeoJsonPolygon(found.lat, found.lng, 220));
        mapRef.current?.animateToRegion(
            {latitude: found.lat, longitude: found.lng, latitudeDelta: 0.015, longitudeDelta: 0.015},
            300,
        );
        toast.show(t('mobile.shop.gpsAppliedToast'), 'info');
    };

    return (
        <View style={styles.wrap}>
            <View style={styles.headerRow}>
                <FieldLabel label={label} required={required} optional={optional}/>
                {coords.length > 0 ? (
                    <Badge
                        label={t('mobile.overnight.polygonPointsCount', {count: coords.length})}
                        background={colors.primaryLight}
                        color={colors.primary}
                    />
                ) : null}
            </View>
            <AppText variant="caption">{t('mobile.overnight.drawAreaHint')}</AppText>
            {draftPoints.length > 0 && draftPoints.length < 3 ? (
                <AppText variant="caption" style={styles.warn}>{t('mobile.sync.subDraftPointsWarning')}</AppText>
            ) : null}

            <View style={styles.mapFrame}>
                <SafeMapView
                    ref={mapRef}
                    style={styles.map}
                    initialRegion={{
                        latitude: center.latitude,
                        longitude: center.longitude,
                        latitudeDelta: 0.015,
                        longitudeDelta: 0.015,
                    }}
                    onPress={event => {
                        const {latitude, longitude} = event.nativeEvent.coordinate;
                        handleTapMap(latitude, longitude);
                    }}>
                    {coords.length >= 3 ? (
                        <Polygon
                            coordinates={coords}
                            strokeColor={airspaceMapTone.CORRIDOR.stroke}
                            fillColor={airspaceMapTone.CORRIDOR.fill}
                            strokeWidth={1.5}
                        />
                    ) : null}
                    {coords.map((pt, idx) => (
                        <Marker
                            key={`${pt.latitude}-${pt.longitude}-${idx}`}
                            coordinate={pt}
                            pinColor={colors.primary}
                        />
                    ))}
                </SafeMapView>
            </View>

            <View style={styles.btnRow}>
                <Button
                    size="sm"
                    tone="secondary"
                    icon={LocateFixed}
                    loading={location.locating}
                    label={t('mobile.shop.useMyGpsBtn')}
                    onPress={() => void handleUseMyGps()}
                    style={styles.flex}
                />
                {coords.length > 0 ? (
                    <Button
                        size="sm"
                        tone="ghost"
                        icon={RotateCcw}
                        label={t('mobile.overnight.clearPolygonBtn')}
                        onPress={() => {
                            setDraftPoints([]);
                            onChange('');
                        }}
                    />
                ) : null}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {gap: spacing.xs},
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.xs,
    },
    mapFrame: {
        height: 210,
        borderRadius: radius.card,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.slateLight,
    },
    map: {flex: 1},
    btnRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    warn: {color: colors.warning, fontWeight: '600'},
    flex: {flex: 1},
});
