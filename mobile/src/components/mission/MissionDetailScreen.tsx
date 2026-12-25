import React, {useState} from 'react';
import {Alert, Linking, Platform, Pressable, StyleSheet, View} from 'react-native';
import {useLocalSearchParams, useRouter} from 'expo-router';
import {Marker} from 'react-native-maps';
import {SafeMapView} from '@/components/map/SafeMapView';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import {AlertTriangle, Camera, CalendarClock, Copy, Download, FileText, ImagePlus, MapPin, Navigation, Pencil, Send, XCircle} from 'lucide-react-native';
import {AppText, Button, Card, EmptyState, ErrorState, LoadingState, Screen, SectionTitle} from '@/components/ui';
import {CustomerHandoverReviewCard} from '@/components/mission/CustomerHandoverReviewCard';
import {MissionStatusBadge} from '@/components/mission/MissionBits';
import {MissionAirspaceCard, MissionProgress, MissionSiteWeather} from '@/components/mission/MissionDetailBits';
import {MissionPermitCard} from '@/components/mission/MissionPermitCard';
import {MobileMission3DReplayCard} from '@/components/mission/MobileMission3DReplayCard';
import {MobileMissionInspectionReportCard} from '@/components/mission/MobileMissionInspectionReportCard';
import {MobileMissionMarketplaceCard} from '@/components/mission/MobileMissionMarketplaceCard';
import {fromLocalIso, withStart} from '@/forms/mission-draft';
import {useMissionAirspaceCheck} from '@/hooks/useAirspace';
import {useMissionActions, useMissionDetail} from '@/hooks/useCustomerMissions';
import {useMediaDownload, useMissionUpload} from '@/hooks/useMissionUpload';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {canEditMission, missionFormError, missionFormFromDetail} from '@/shared/forms/mission-form';
import {canCancelCustomerOrder} from '@/shared/forms/project-form';
import {eventNote, eventTitle, missionHint, terminalStatuses} from '@/shared/lib/presentation';
import {formatFileSize} from '@/shared/lib/format';
import {canCancel} from '@/utils/status';
import {isFinitePoint} from '@/utils/map-shapes';
import {colors, radius, spacing} from '@/styles/tokens';

export function MissionDetailScreen() {
    const {t, formatDate, formatNumber} = useI18n();
    const {user, can} = useAuth();
    const toast = useToast();
    const router = useRouter();
    const {id} = useLocalSearchParams<{ id: string }>();
    const missionId = Number(id);
    const validId = Number.isSafeInteger(missionId) && missionId > 0;
    const {detail, timeline, media} = useMissionDetail(validId ? missionId : 0);
    const actions = useMissionActions();
    const upload = useMissionUpload(validId ? missionId : 0);
    const download = useMediaDownload();
    const mission = detail.data;
    const airspace = useMissionAirspaceCheck(mission);
    const [refreshing, setRefreshing] = useState(false);
    const [nowMs, setNowMs] = useState(() => Date.now());

    if (!validId) {
        return <Screen><ErrorState message={t('mobile.sync.invalidLinkError')} retryLabel={t('mobile.sync.goBackBtn')} onRetry={() => router.back()}/></Screen>;
    }
    if (detail.isLoading) return <Screen><LoadingState label={t('missionDetail.loading')}/></Screen>;
    if (detail.isError || !mission) {
        return <Screen><ErrorState message={t('missionDetail.loadError')} retryLabel={t('common.retry')} onRetry={() => void detail.refetch()}/></Screen>;
    }

    const owned = mission.customerId === user?.id;
    const staffCanManage = can('MISSION_VIEW_ALL') || can('MISSION_CONFIRM');
    const editable = canEditMission(mission, user?.id, can('MISSION_UPDATE'));
    const cancellable = (owned || staffCanManage) && (canCancel(mission.status) || canCancelCustomerOrder(mission.status)) && can('MISSION_CANCEL');
    const canClone = owned && can('MISSION_CREATE');
    const finished = terminalStatuses.includes(mission.status);
    const isDeliveredOrDone = mission.status === 'DELIVERED' || mission.status === 'COMPLETED' || mission.status === 'REVIEWED';
    const canUpload = owned && !finished && can('MISSION_MEDIA_UPLOAD');
    const hasPoint = isFinitePoint(mission.latitude, mission.longitude);
    const parsedStart = fromLocalIso(mission.startTime);
    const isPastSchedule = editable && !!parsedStart && parsedStart.getTime() <= nowMs;
    const showPermitCard =
        (mission.permit != null && mission.permit.status !== 'NOT_REQUIRED') ||
        !!mission.flightPlan?.permitSupport ||
        !!airspace.data?.requiresPermit;
    const showPostFlightReport = mission.status === 'IN_PROGRESS' || mission.status === 'IN_FLIGHT' || isDeliveredOrDone;
    const submitting = actions.submit.isPending || actions.update.isPending;

    const fail = (error: unknown) => toast.show(missionFormError(error, t), 'error');
    const goEdit = () => router.push({pathname: '/customer/mission/[id]/edit', params: {id: String(mission.id)}});

    const rescheduleAndSubmit = async () => {
        try {
            const now = new Date();
            const nextStart = new Date(
                now.getFullYear(), now.getMonth(), now.getDate() + 1,
                parsedStart?.getHours() ?? 8, parsedStart?.getMinutes() ?? 0,
            );
            const data = withStart(missionFormFromDetail(mission), nextStart);
            await actions.update.mutateAsync({id: mission.id, data, expectedVersion: mission.version});
            await actions.submit.mutateAsync(mission.id);
            toast.show(t('mobile.missions.submitted'), 'success');
        } catch (error) {
            fail(error);
        }
    };

    const submit = () => {
        if (isPastSchedule) {
            Alert.alert(t('mobile.missions.pastStartTitle'), t('mobile.missions.pastStartPrompt'), [
                {text: t('mobile.missions.rescheduleAndSubmit'), onPress: () => void rescheduleAndSubmit()},
                {text: t('mobile.missions.editManually'), onPress: goEdit},
                {text: t('common.cancel'), style: 'cancel'},
            ]);
            return;
        }
        actions.submit.mutate(mission.id, {onSuccess: () => toast.show(t('mobile.missions.submitted'), 'success'), onError: fail});
    };

    const cancel = () => Alert.alert(t('missionDetail.cancelQuestion'), t(mission.billingStatus === 'PAID' ? 'refunds.cancelPromise' : 'missionDetail.cancelWarning'), [
        {text: t('missionDetail.keepRequest'), style: 'cancel'},
        {
            text: t('missionDetail.confirmCancel'),
            style: 'destructive',
            onPress: () => actions.cancel.mutate(mission.id, {
                onSuccess: cancelled => toast.show(
                    cancelled?.billingStatus === 'REFUND_PENDING'
                        ? t('mobile.sync.missionCancelledRefundToast')
                        : t('mobile.sync.missionCancelledToast'),
                    'info',
                ),
                onError: fail,
            }),
        },
    ]);

    const handleRefresh = async () => {
        setRefreshing(true);
        setNowMs(Date.now());
        try { await Promise.all([detail.refetch(), timeline.refetch(), media.refetch(), airspace.refetch()]); }
        finally { setRefreshing(false); }
    };

    const pick = async (source: 'camera' | 'library', role: 'INPUT' | 'DOCUMENT' = 'INPUT', onUploaded?: (mediaId: number) => void) => {
        if (upload.isPending) return;
        try {
            let file: {uri: string; name: string; contentType: string; size: number} | null = null;
            if (role === 'DOCUMENT' && source === 'library') {
                const picked = await DocumentPicker.getDocumentAsync({type: ['application/pdf', 'image/*'], copyToCacheDirectory: true});
                const asset = picked.canceled ? null : picked.assets?.[0];
                if (asset) file = {uri: asset.uri, name: asset.name || `${mission.code}-permit.pdf`, contentType: asset.mimeType || 'application/pdf', size: asset.size ?? 0};
            } else {
                const permission = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
                if (!permission.granted) { toast.show(t('mobile.files.permissionDenied'), 'error'); return; }
                const opts: ImagePicker.ImagePickerOptions = {mediaTypes: ['images'], quality: 0.85};
                const result = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
                const asset = result.canceled ? null : result.assets[0];
                if (asset) {
                    const contentType = asset.mimeType ?? 'image/jpeg';
                    file = {uri: asset.uri, name: asset.fileName ?? `${mission.code}-${Date.now()}.${contentType.split('/')[1] ?? 'jpg'}`, contentType, size: asset.fileSize ?? 0};
                }
            }
            if (!file) return;
            upload.mutate({file, mediaRole: role}, {
                onSuccess: created => { onUploaded?.(created.media.id); toast.show(t('mobile.files.uploaded'), 'success'); },
                onError: error => toast.show(error instanceof Error ? error.message : t('mobile.files.uploadFailed'), 'error'),
            });
        } catch (error) {
            toast.show(error instanceof Error ? error.message : t('mobile.files.uploadFailed'), 'error');
        }
    };

    const open = (mediaId: number) => download.mutate(mediaId, {
        onSuccess: signed => void WebBrowser.openBrowserAsync(signed.url),
        onError: () => toast.show(t('missionDetail.downloadError'), 'error'),
    });

    const openMaps = () => {
        const label = encodeURIComponent(mission.locationName || mission.code);
        const url = Platform.OS === 'ios'
            ? `maps:?q=${label}&ll=${mission.latitude},${mission.longitude}`
            : `geo:${mission.latitude},${mission.longitude}?q=${mission.latitude},${mission.longitude}(${label})`;
        void Linking.openURL(url);
    };

    return (
        <Screen onRefresh={() => void handleRefresh()} refreshing={refreshing}>
            <Card>
                <View style={styles.row}>
                    <AppText variant="caption" style={styles.code}>{mission.code}</AppText>
                    <MissionStatusBadge status={mission.status}/>
                </View>
                <AppText variant="heading">{mission.title}</AppText>
                <MissionProgress mission={mission}/>
                <AppText variant="small">{missionHint(mission.status)}</AppText>
                {mission.status !== 'CANCELLED' && mission.status !== 'REJECTED' && ( // never flew: nothing to track
                    <Button
                        size="sm"
                        icon={Navigation}
                        label={t('mobile.overnight.trackFlightBtn')}
                        onPress={() => router.push({pathname: '/customer/orders/[id]/tracking', params: {id: String(mission.id)}})}
                    />
                )}

                {(editable || cancellable || canClone) && (
                    <View style={styles.actionSection}>
                        {editable && (
                            <View style={styles.actionRow}>
                                <Button size="sm" label={t('mobile.missions.submitAction')} icon={Send} loading={submitting} onPress={submit} style={styles.actionPrimary}/>
                                <Button size="sm" label={t('mobile.missions.edit')} icon={Pencil} tone="secondary" onPress={goEdit} style={styles.actionSecondary}/>
                            </View>
                        )}
                        {(canClone || cancellable) && (
                            <View style={styles.actionRow}>
                                {canClone && (
                                    <Button
                                        size="sm"
                                        label={actions.clone.isPending ? t('mobile.missions.cloningAction') : t('mobile.missions.cloneAction')}
                                        icon={Copy}
                                        tone="secondary"
                                        loading={actions.clone.isPending}
                                        onPress={() => actions.clone.mutate(mission.id, {
                                            onSuccess: cloned => {
                                                toast.show(t('capabilities.clone.successToast', {code: cloned.code}), 'success');
                                                router.push({pathname: '/customer/mission/[id]', params: {id: String(cloned.id)}});
                                            },
                                            onError: fail,
                                        })}
                                        style={styles.flex}
                                    />
                                )}
                                {cancellable && (
                                    <Button size="sm" label={t('mobile.missions.cancelShort')} icon={XCircle} tone="ghost"
                                            loading={actions.cancel.isPending} onPress={cancel} style={styles.cancelBtn}/>
                                )}
                            </View>
                        )}
                    </View>
                )}
            </Card>

            <Card>
                <View style={styles.meta}>
                    <CalendarClock size={16} color={colors.muted} strokeWidth={1.5}/>
                    <View style={styles.flex}>
                        <AppText variant="caption">{t('missionDetail.plannedStart')}</AppText>
                        <AppText>{formatDate(mission.startTime)} → {formatDate(mission.expectedEndTime, {timeStyle: 'short'})}</AppText>
                    </View>
                </View>
                {isPastSchedule && (
                    <Pressable onPress={submit} accessibilityRole="button" style={styles.pastNotice}>
                        <AlertTriangle size={15} color={colors.primary} strokeWidth={1.5}/>
                        <AppText variant="caption" style={styles.pastNoticeText}>{t('mobile.missions.pastStartWarning')}</AppText>
                    </Pressable>
                )}
                <View style={styles.meta}>
                    <MapPin size={16} color={colors.muted} strokeWidth={1.5}/>
                    <View style={styles.flex}>
                        <AppText variant="caption">{t('missionForm.location')}</AppText>
                        <AppText>{mission.locationName || '—'}</AppText>
                    </View>
                </View>
                {hasPoint && (
                    <Pressable onPress={openMaps} accessibilityRole="button" accessibilityLabel={t('mobile.missions.openMaps')} style={styles.map}>
                        <SafeMapView style={StyleSheet.absoluteFill} pointerEvents="none" scrollEnabled={false} zoomEnabled={false}
                                 initialRegion={{latitude: mission.latitude!, longitude: mission.longitude!, latitudeDelta: 0.02, longitudeDelta: 0.02}}>
                            <Marker coordinate={{latitude: mission.latitude!, longitude: mission.longitude!}} pinColor={colors.primary}/>
                        </SafeMapView>
                    </Pressable>
                )}
                {mission.description ? <AppText variant="small">{mission.description}</AppText> : null}
            </Card>

            <MobileMissionMarketplaceCard mission={mission} owned={owned}/>

            <MissionAirspaceCard result={airspace.data}/>

            {showPermitCard && (
                <MissionPermitCard
                    mission={mission} mediaItems={media.data} onOpenScan={open} uploadScanLoading={upload.isPending}
                    onUploadScan={canUpload ? onUploaded => void pick('library', 'DOCUMENT', onUploaded) : undefined}
                    upsertLoading={actions.upsertPermit.isPending}
                    onUpsert={(data, onDone) =>
                        actions.upsertPermit.mutate({id: mission.id, data}, {
                            onSuccess: () => {
                                onDone();
                                toast.show(t('mobile.permit.savedToast'), 'success');
                            },
                            onError: fail,
                        })
                    }
                />
            )}

            {!finished && <MissionSiteWeather mission={mission}/>}

            <MobileMission3DReplayCard missionId={mission.id} portal="customer"/>

            {showPostFlightReport && <MobileMissionInspectionReportCard missionId={mission.id} portal="customer" onOpenMedia={open}/>}

            {owned && isDeliveredOrDone && (
                <CustomerHandoverReviewCard
                    key={mission.id}
                    missionId={mission.id}
                    isMarketplace={Boolean(mission.providerId || mission.listingId || mission.subscriptionId)}
                />
            )}

            {can('MISSION_MEDIA_VIEW') && (
                <Card>
                    <SectionTitle title={isDeliveredOrDone ? t('mobile.overnight.handoverFilesTitle') : t('mobile.files.title')}/>
                    {canUpload && (
                        <View style={styles.actionRow}>
                            <Button size="sm" label={t('mobile.files.camera')} icon={Camera} tone="secondary" disabled={upload.isPending} onPress={() => void pick('camera')} style={styles.flex}/>
                            <Button size="sm" label={t('mobile.files.library')} icon={ImagePlus} tone="secondary" loading={upload.isPending} onPress={() => void pick('library')} style={styles.flex}/>
                        </View>
                    )}
                    {media.isLoading ? <LoadingState/>
                        : !media.data?.length ? <EmptyState icon={FileText} message={isDeliveredOrDone ? t('mobile.overnight.noHandoverFiles') : t('mobile.files.empty')}/>
                            : media.data.map(item => (
                                <Pressable key={item.id} onPress={() => open(item.media.id)} accessibilityRole="button" style={styles.file}>
                                    <FileText size={18} color={colors.slate} strokeWidth={1.5}/>
                                    <View style={styles.flex}>
                                        <AppText numberOfLines={1}>{item.media.originalName}</AppText>
                                        <AppText variant="caption">{formatFileSize(item.media.size, formatNumber)} · {item.createdAt ? formatDate(item.createdAt, {dateStyle: 'short'}) : ''}</AppText>
                                    </View>
                                    <Download size={18} color={colors.primary} strokeWidth={1.5}/>
                                </Pressable>
                            ))}
                </Card>
            )}

            {can('MISSION_TIMELINE_VIEW') && (
                <Card>
                    <SectionTitle title={t('mobile.missions.history')}/>
                    {timeline.isLoading ? <LoadingState/>
                        : !timeline.data?.length ? <EmptyState message={t('mobile.missions.noHistory')}/>
                            : [...timeline.data].reverse().map(event => (
                                <View key={event.id} style={styles.event}>
                                    <View style={styles.dot}/>
                                    <View style={styles.flex}>
                                        <AppText>{eventTitle(event)}</AppText>
                                        {eventNote(event) ? <AppText variant="small">{eventNote(event)}</AppText> : null}
                                        {event.createdAt ? <AppText variant="caption">{formatDate(event.createdAt)}</AppText> : null}
                                    </View>
                                </View>
                            ))}
                </Card>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    row: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap'},
    code: {fontWeight: '600', letterSpacing: 0.5},
    actionSection: {marginTop: spacing.xs, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: spacing.xs},
    actionRow: {flexDirection: 'row', gap: spacing.xs, alignItems: 'center'},
    actionPrimary: {flex: 2},
    actionSecondary: {flex: 1},
    cancelBtn: {borderColor: colors.border, borderWidth: 1, backgroundColor: colors.surface},
    flex: {flex: 1},
    meta: {flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start'},
    pastNotice: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xs, paddingHorizontal: spacing.sm,
        borderRadius: radius.control, backgroundColor: colors.primaryLight,
    },
    pastNoticeText: {flex: 1, color: colors.primary, fontWeight: '600'},
    map: {height: 152, borderRadius: radius.control, overflow: 'hidden', marginTop: spacing.xs},
    file: {flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm},
    event: {flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.xs},
    dot: {width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: spacing.xs6},
});
