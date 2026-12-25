import React, {useEffect, useRef, useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {RefreshCw, RotateCw, ShieldCheck, WifiOff, Wrench} from 'lucide-react-native';
import {AppBackground} from '@/components/layout/AppBackground';
import {BrandMark} from '@/components/shared/BrandMark';
import {CuteUavMascot} from '@/components/shared/CuteUavMascot';
import {AppText, Badge, Button, Card, CONTENT_WIDTH} from '@/components/ui';
import {useNetworkStatus, type OfflineReason} from '@/hooks/useNetworkStatus';
import {useI18n} from '@/providers/I18nContext';
import {colors, radius, spacing} from '@/styles/tokens';

const RETRY_SECONDS = 30;

export interface ConnectionLostScreenProps {
    mode?: OfflineReason;
    checking?: boolean;
    onRetry: () => void;
    onDismiss?: () => void;
    onSignOut?: () => void;
}

/**
 * Full-screen notice for a phone without network, or a server that is being upgraded or not answering
 * (modes "server" and "maintenance"), which tries again by itself every 30 seconds.
 */
export function ConnectionLostScreen({
    mode = 'network',
    checking = false,
    onRetry,
    onDismiss,
    onSignOut,
}: ConnectionLostScreenProps) {
    const {t} = useI18n();
    const insets = useSafeAreaInsets();

    const upgrading = mode !== 'network';
    const ModeIcon = upgrading ? Wrench : WifiOff;
    const [secondsLeft, setSecondsLeft] = useState(RETRY_SECONDS);
    const onRetryRef = useRef(onRetry);
    useEffect(() => {
        onRetryRef.current = onRetry;
    }, [onRetry]);

    // Offline needs no countdown: the phone announces when the network is back.
    useEffect(() => {
        if (!upgrading) return;
        let endsAt = Date.now() + RETRY_SECONDS * 1000;
        const timer = setInterval(() => {
            if (Date.now() >= endsAt) {
                endsAt = Date.now() + RETRY_SECONDS * 1000;
                onRetryRef.current();
            }
            setSecondsLeft(Math.ceil((endsAt - Date.now()) / 1000));
        }, 1000);
        return () => clearInterval(timer);
    }, [upgrading]);

    return (
        <View style={styles.root} accessibilityRole="alert" accessibilityLiveRegion="assertive">
            <AppBackground/>
            <ScrollView
                contentContainerStyle={[
                    styles.scroll,
                    {paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl},
                ]}
                bounces={false}>
                <View style={styles.column}>
                    <View style={styles.header}>
                        <BrandMark/>
                        <View style={styles.badgeWrap}>
                            <Badge
                                icon={ModeIcon}
                                label={t(upgrading ? 'errorPage.maintenanceBadge' : 'mobile.status.offlineBadge')}
                                background={upgrading ? colors.warningLight : colors.dangerLight}
                                color={upgrading ? colors.warning : colors.danger}
                            />
                        </View>
                    </View>

                    <Card style={styles.heroCard}>
                        <CuteUavMascot mood={upgrading ? 'upgrading' : 'lost'}/>

                        <View style={styles.copyBlock}>
                            <AppText variant="heading" style={styles.center}>
                                {t(upgrading ? 'errorPage.maintenanceTitle' : 'mobile.status.networkLostTitle')}
                            </AppText>
                            <AppText variant="small" style={styles.center}>
                                {t(upgrading ? 'errorPage.maintenanceDetail' : 'mobile.status.networkLostDetail')}
                            </AppText>
                        </View>

                        <View style={styles.checkList}>
                            <View style={styles.checkRow}>
                                <View style={styles.checkIcon}>
                                    <ModeIcon size={15} color={colors.primary}/>
                                </View>
                                <AppText variant="small" style={styles.flex}>
                                    {upgrading
                                        ? t('mobile.status.retryIn', {seconds: secondsLeft})
                                        : t('mobile.status.checkWifi')}
                                </AppText>
                            </View>
                            <View style={styles.checkRow}>
                                <View style={styles.checkIcon}>
                                    <ShieldCheck size={15} color={colors.primary} strokeWidth={1.5}/>
                                </View>
                                <AppText variant="small" style={styles.flex}>
                                    {t('mobile.status.sessionProtected')}
                                </AppText>
                            </View>
                            <View style={styles.checkRow}>
                                <View style={styles.checkIcon}>
                                    <RefreshCw size={15} color={colors.primary} strokeWidth={1.5}/>
                                </View>
                                <AppText variant="small" style={styles.flex}>
                                    {t('mobile.status.autoSync')}
                                </AppText>
                            </View>
                        </View>

                        <View style={styles.actions}>
                            <Button
                                icon={RotateCw}
                                label={t('mobile.status.reconnectButton')}
                                loading={checking}
                                onPress={onRetry}
                            />
                            {onDismiss ? (
                                <Button
                                    tone="secondary"
                                    size="sm"
                                    label={t('mobile.status.viewCachedButton')}
                                    onPress={onDismiss}
                                />
                            ) : null}
                            {onSignOut ? (
                                <Button
                                    tone="ghost"
                                    size="sm"
                                    label={t('common.logout')}
                                    onPress={onSignOut}
                                />
                            ) : null}
                        </View>
                    </Card>
                </View>
            </ScrollView>
        </View>
    );
}

/** Global root overlay that automatically presents ConnectionLostScreen whenever connectivity drops. */
export function GlobalOfflineScreen() {
    const {isOffline, reason, dismissed, checking, recheck, dismiss} = useNetworkStatus();

    if (!isOffline || dismissed) return null;

    return (
        <View style={styles.overlay}>
            <ConnectionLostScreen
                mode={reason}
                checking={checking}
                onRetry={() => void recheck()}
                onDismiss={dismiss}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    root: {flex: 1, backgroundColor: colors.canvas},
    overlay: {...StyleSheet.absoluteFill, zIndex: 999},
    scroll: {flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.lg},
    column: {width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center', gap: spacing.lg},
    header: {alignItems: 'center', gap: spacing.sm},
    badgeWrap: {alignSelf: 'center', alignItems: 'center'},
    heroCard: {
        borderTopWidth: 3,
        borderTopColor: colors.primary,
        padding: spacing.xl,
        gap: spacing.lg,
    },
    copyBlock: {gap: spacing.xs, alignItems: 'center'},
    center: {textAlign: 'center'},
    checkList: {
        backgroundColor: colors.slateLight,
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing.md,
        gap: spacing.sm,
    },
    checkRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
    checkIcon: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
    },
    flex: {flex: 1},
    actions: {gap: spacing.sm},
});
