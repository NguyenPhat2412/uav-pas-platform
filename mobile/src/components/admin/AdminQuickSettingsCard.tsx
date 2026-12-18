import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Save, Settings2} from 'lucide-react-native';
import {AppText, Badge, Button, Card, EmptyState, ErrorState, LoadingState, TextField} from '@/components/ui';
import {
    useAdminMarketplaceMutations,
    useAdminPlatformSettings,
} from '@/hooks/useAdminMarketplaceMobile';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {extractActionableError} from '@/shared/forms/marketplace-forms';
import {displayLabel} from '@/shared/lib/presentation';
import {colors, spacing} from '@/styles/tokens';

export function AdminSettingsTabContent() {
    const {t} = useI18n();
    const toast = useToast();
    const settingsQuery = useAdminPlatformSettings();
    const mutations = useAdminMarketplaceMutations();
    const [drafts, setDrafts] = useState<Record<string, string>>({});

    if (settingsQuery.isPending) return <LoadingState/>;
    if (settingsQuery.isError) {
        return (
            <ErrorState
                message={extractActionableError(settingsQuery.error, t('mobile.provider.saveError'))}
                retryLabel={t('common.retry')}
                onRetry={() => void settingsQuery.refetch()}
            />
        );
    }
    const rows = (settingsQuery.data ?? []).filter(
        s => s.category === 'MARKETPLACE' || s.category === 'BILLING',
    );
    if (!rows.length) {
        return <EmptyState icon={Settings2} message={t('mobile.adminQuick.settings.empty')}/>;
    }

    const saveSetting = (key: string, nextValue: string) =>
        mutations.updateSetting.mutate(
            {key, value: nextValue},
            {
                onSuccess: () => {
                    setDrafts(prev => {
                        const next = {...prev};
                        delete next[key];
                        return next;
                    });
                    toast.show(t('mobile.adminQuick.settings.savedToast'), 'success');
                },
                onError: err => toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
            },
        );

    return (
        <>
            {rows.map(item => {
                const value = drafts[item.configKey] ?? item.configValue;
                const isBool = item.valueType === 'BOOLEAN';
                const busy = mutations.updateSetting.isPending && mutations.updateSetting.variables?.key === item.configKey;
                return (
                    <Card key={item.configKey}>
                        <View style={styles.rowBetween}>
                            <AppText variant="small" style={styles.bold}>
                                {item.description || item.configKey}
                            </AppText>
                            <Badge
                                label={displayLabel(item.category)}
                                background={colors.slateLight}
                                color={colors.slateDark}
                            />
                        </View>
                        {item.description ? <AppText variant="caption">{item.configKey}</AppText> : null}
                        {isBool ? (
                            <Button
                                size="sm"
                                tone={value === 'true' ? 'primary' : 'secondary'}
                                loading={busy}
                                label={value === 'true' ? t('mobile.sync.settingEnabled') : t('mobile.sync.settingDisabled')}
                                onPress={() => saveSetting(item.configKey, value === 'true' ? 'false' : 'true')}
                            />
                        ) : (
                            <View style={styles.row}>
                                <View style={styles.flex}>
                                    <TextField
                                        label={displayLabel(item.valueType)} required
                                        value={value}
                                        onChangeText={txt => setDrafts(prev => ({...prev, [item.configKey]: txt}))}
                                    />
                                </View>
                                <Button
                                    size="sm"
                                    icon={Save}
                                    loading={busy}
                                    label={t('common.save')}
                                    onPress={() => saveSetting(item.configKey, value.trim())}
                                />
                            </View>
                        )}
                    </Card>
                );
            })}
        </>
    );
}

const styles = StyleSheet.create({
    row: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    rowBetween: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs},
    bold: {fontWeight: '600', color: colors.text, flex: 1},
    flex: {flex: 1},
});
