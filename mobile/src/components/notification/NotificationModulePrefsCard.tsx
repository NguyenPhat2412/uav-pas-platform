import React from 'react';
import {StyleSheet, Switch, View} from 'react-native';
import {Bell, Lock} from 'lucide-react-native';
import {AppText, GlassSurface, ScaledText, styles as ui} from '@/components/ui';
import {
    useUserNotificationPreferenceActions,
    useUserNotificationPreferences,
} from '@/hooks/useNotifications';
import {
    pickLocalizedModuleCopy,
    toUpdateUserPreferencePayload,
} from '@/shared/forms/notification-policy-form';
import type {UserNotificationModulePreference} from '@/shared/types/notification.types';
import {canUsePortal} from '@/shared/utils/portal';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {colors, radius, spacing} from '@/styles/tokens';

const INTERNAL_ONLY_MODULES = new Set(['STORAGE', 'MAINTENANCE']);

/**
 * Clean iOS 26 Liquid Glass notification settings card:
 * Label on the left, single ON/OFF switch on the right (zero technical channel jargon).
 */
export function NotificationModulePrefsCard() {
    const {t, locale} = useI18n();
    const {activePortal, user} = useAuth();
    const toast = useToast();
    const query = useUserNotificationPreferences();
    const {updatePreference} = useUserNotificationPreferenceActions();

    const allRows = query.data ?? [];
    const showInternal = activePortal === 'operations' && canUsePortal(user?.role, 'operations');
    const filtered = showInternal
        ? allRows
        : allRows.filter(row => !INTERNAL_ONLY_MODULES.has(row.moduleCode.toUpperCase()));
    const rows = filtered.length > 0 ? filtered : allRows;

    const toggleRow = (row: UserNotificationModulePreference, enabled: boolean) => {
        updatePreference.mutate(
            {
                moduleCode: row.moduleCode,
                payload: toUpdateUserPreferencePayload(row, {muted: !enabled}),
            },
            {
                onSuccess: () => toast.show(t('notificationCenter.savedPref'), 'success'),
                onError: err =>
                    toast.show(
                        err instanceof Error ? err.message : t('notificationsShared.loadError'),
                        'error',
                    ),
            },
        );
    };

    if (rows.length === 0) return null;

    return (
        <GlassSurface style={styles.glassCard} fallback={[ui.card, styles.glassCard]}>
            <View style={styles.header}>
                <Bell size={18} color={colors.primary} strokeWidth={1.5}/>
                <AppText variant="title" style={styles.headerTitle} numberOfLines={1}>
                    {t('nav.notifications')}
                </AppText>
            </View>

            <View style={styles.list}>
                {rows.map((row, index) => {
                    const copy = pickLocalizedModuleCopy(row, locale);
                    const isLast = index === rows.length - 1;
                    const disabled = !row.moduleEnabled || row.mandatory || updatePreference.isPending;
                    return (
                        <View
                            key={row.moduleCode}
                            style={[styles.row, !isLast && styles.rowBorder]}
                        >
                            <View style={styles.rowLeft}>
                                <AppText variant="body" style={styles.rowTitle} numberOfLines={1}>
                                    {copy.name}
                                </AppText>
                                {row.mandatory ? (
                                    <View style={styles.mandatoryBadge}>
                                        <Lock size={10} color={colors.primary} strokeWidth={1.5}/>
                                        <ScaledText style={styles.mandatoryText} numberOfLines={1}>
                                            {t('notificationCenter.mandatoryBadge')}
                                        </ScaledText>
                                    </View>
                                ) : null}
                            </View>
                            <Switch
                                accessibilityLabel={copy.name}
                                value={!row.muted && row.moduleEnabled}
                                disabled={disabled}
                                onValueChange={val => toggleRow(row, val)}
                                trackColor={{false: colors.border, true: colors.primary}}
                            />
                        </View>
                    );
                })}
            </View>
        </GlassSurface>
    );
}

const styles = StyleSheet.create({
    glassCard: {
        borderRadius: radius.card,
        padding: spacing.md,
        gap: spacing.sm,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    headerTitle: {
        flex: 1,
        fontSize: 16,
        fontWeight: '600',
    },
    list: {
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
    row: {
        minHeight: 50,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
        paddingVertical: spacing.xs6,
    },
    rowBorder: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.border,
    },
    rowLeft: {
        flex: 1,
        minWidth: 0,
        gap: 3,
    },
    rowTitle: {
        fontSize: 14.5,
        fontWeight: '500',
        color: colors.text,
    },
    mandatoryBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 3,
        paddingHorizontal: spacing.xs6,
        paddingVertical: 1,
        borderRadius: radius.control,
        backgroundColor: colors.primaryLight,
    },
    mandatoryText: {
        fontSize: 10.5,
        fontWeight: '600',
        color: colors.primary,
    },
});
