import React, {useState} from 'react';
import {Linking, StyleSheet, Switch, View} from 'react-native';
import {ExternalLink, Smartphone} from 'lucide-react-native';
import {AppText, Button, GlassSurface, styles as ui} from '@/components/ui';
import {useNotifications} from '@/hooks/useNotifications';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {signInErrorText} from '@/forms/sign-in-flow';
import {colors, radius, spacing} from '@/styles/tokens';

/** Clean iOS 26 Liquid Glass device notification switch (label left, toggle right). */
export function PushDeviceCard() {
    const {t} = useI18n();
    const toast = useToast();
    const {savedPushEndpoint, registerPushDevice, unregisterPushDevice} = useNotifications();
    const [permissionDenied, setPermissionDenied] = useState(false);
    const active = !!savedPushEndpoint;
    const busy = registerPushDevice.isPending || unregisterPushDevice.isPending;

    const handleRegister = () => {
        setPermissionDenied(false);
        registerPushDevice.mutate(
            {},
            {
                onSuccess: () => toast.show(t('mobile.push.registered'), 'success'),
                onError: error => {
                    if ((error as { code?: string } | null)?.code === 'PUSH_PERMISSION_DENIED') {
                        setPermissionDenied(true);
                        toast.show(t('mobile.push.permissionDenied'), 'error');
                        return;
                    }
                    toast.show(signInErrorText(error, t), 'error');
                },
            },
        );
    };

    const handleUnregister = () => {
        unregisterPushDevice.mutate(undefined, {
            onSuccess: () => toast.show(t('mobile.push.unregistered'), 'info'),
            onError: error => toast.show(signInErrorText(error, t), 'error'),
        });
    };

    return (
        <GlassSurface style={styles.glassCard} fallback={[ui.card, styles.glassCard]}>
            <View style={styles.row}>
                <Smartphone size={18} color={colors.primary} strokeWidth={1.5}/>
                <AppText variant="body" numberOfLines={1} style={styles.title}>
                    {t('mobile.push.title')}
                </AppText>
                <Switch
                    value={active}
                    onValueChange={on => (on ? handleRegister() : handleUnregister())}
                    disabled={busy}
                    trackColor={{false: colors.border, true: colors.primary}}
                    accessibilityLabel={t('mobile.push.title')}
                />
            </View>
            {permissionDenied && !active && (
                <View style={styles.deniedRow}>
                    <AppText variant="caption" style={styles.deniedText} numberOfLines={2}>
                        {t('mobile.push.permissionDenied')}
                    </AppText>
                    <Button
                        size="sm"
                        tone="secondary"
                        icon={ExternalLink}
                        label={t('mobile.push.openSettings')}
                        onPress={() => void Linking.openSettings()}
                    />
                </View>
            )}
        </GlassSurface>
    );
}

const styles = StyleSheet.create({
    glassCard: {borderRadius: radius.card, padding: spacing.md, gap: spacing.xs},
    row: {minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
    title: {flex: 1, fontSize: 15, fontWeight: '600', color: colors.text},
    deniedRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
        padding: spacing.sm,
        borderRadius: radius.control,
        backgroundColor: colors.warningLight,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.warning,
    },
    deniedText: {flex: 1, color: colors.warning},
});
