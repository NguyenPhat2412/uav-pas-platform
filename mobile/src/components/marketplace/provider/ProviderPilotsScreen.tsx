import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Award, Plane, Plus, Trash2, UserCheck, X} from 'lucide-react-native';
import {
    AppText,
    Badge,
    Button,
    Card,
    EmptyState,
    ErrorState,
    LoadingState,
    Screen,
    SectionTitle,
    TextField,
    useConfirmDestructive,
} from '@/components/ui';
import {ExpiryDateField} from '@/components/marketplace/provider/ExpiryDateField';
import {GlassSelectField, type GlassOption} from '@/components/ui/GlassSelect';
import {
    useMyProviderFleet,
    useMyProviderPilots,
    useProviderStudioMutations,
    type ProviderPilotStatus,
} from '@/hooks/useProviderStudio';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {extractActionableError} from '@/shared/forms/marketplace-forms';
import {expiryState} from '@/shared/lib/credential-expiry';
import type {PilotLicenseClass} from '@/shared/types/marketplace.types';
import {cleanEntityName} from '@/utils/clean-text';
import {colors, spacing} from '@/styles/tokens';

function pilotBadgeColors(status: ProviderPilotStatus) {
    if (status === 'IN_FLIGHT') return {bg: colors.slateDark, fg: colors.white};
    if (status === 'MAINTENANCE') return {bg: colors.warningLight, fg: colors.warning};
    if (status === 'OFF_DUTY') return {bg: colors.slateLight, fg: colors.slateDark};
    return {bg: colors.primaryLight, fg: colors.primary};
}

/**
 * Fleet Control Engineers CRUD Screen (`/api/v1/marketplace/provider/pilots`,
 * S1-mobile.md #7 & CONTRACT.md §3).
 */
export function ProviderPilotsScreen() {
    const {t, formatDate} = useI18n();
    const toast = useToast();
    const pilotsQuery = useMyProviderPilots();
    const fleetQuery = useMyProviderFleet();
    const mutations = useProviderStudioMutations();
    const confirmDestructive = useConfirmDestructive();

    const [showForm, setShowForm] = useState(false);
    const [pullRefreshing, setPullRefreshing] = useState(false);
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [licenseNumber, setLicenseNumber] = useState('');
    const [licenseClass, setLicenseClass] = useState<PilotLicenseClass | ''>('');
    const [licenseExpiresOn, setLicenseExpiresOn] = useState('');
    const [specialization, setSpecialization] = useState('');
    const [assignedUavId, setAssignedUavId] = useState('');

    const uavs = fleetQuery.data?.uavs ?? [];
    const uavOptions: GlassOption<string>[] = [
        {value: '', label: t('mobile.provider.autoUavOption'), icon: Plane},
        ...uavs.map(u => ({
            value: String(u.id),
            label: u.model,
            description: `SN: ${u.serialNumber}`,
            icon: Plane,
        })),
    ];

    const submitPilot = () => {
        if (!fullName.trim()) {
            toast.show(t('mobile.sync.pilotNameRequired'), 'error');
            return;
        }
        if (!licenseNumber.trim()) {
            toast.show(t('mobile.sync.pilotLicenseRequired'), 'error');
            return;
        }
        if (!licenseClass || !licenseExpiresOn) {
            toast.show(t('mobile.provider.licenseClassRequired'), 'error');
            return;
        }
        mutations.createPilot.mutate(
            {
                fullName: fullName.trim(),
                phone: phone.trim() || undefined,
                email: email.trim() || undefined,
                licenseNumber: licenseNumber.trim(),
                licenseClass,
                licenseExpiresOn,
                specialization: specialization.trim() || undefined,
                assignedUavId: assignedUavId ? Number(assignedUavId) : undefined,
                status: 'AVAILABLE',
            },
            {
                onSuccess: () => {
                    setShowForm(false);
                    setFullName('');
                    setPhone('');
                    setEmail('');
                    setLicenseNumber('');
                    setLicenseClass('');
                    setLicenseExpiresOn('');
                    setSpecialization('');
                    setAssignedUavId('');
                    toast.show(t('mobile.overnight.pilotSavedToast'), 'success');
                },
                onError: err =>
                    toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error'),
            },
        );
    };

    const pilots = pilotsQuery.data ?? [];

    const handleRefresh = async () => {
        setPullRefreshing(true);
        try {
            await pilotsQuery.refetch();
        } finally {
            setPullRefreshing(false);
        }
    };

    return (
        <Screen
            onRefresh={() => void handleRefresh()}
            refreshing={pullRefreshing}>
            <Button
                icon={showForm ? X : Plus}
                tone={showForm ? 'secondary' : 'primary'}
                label={showForm ? t('common.cancel') : t('mobile.overnight.addPilotBtn')}
                onPress={() => setShowForm(prev => !prev)}
            />

            {showForm ? (
                <Card>
                    <SectionTitle title={t('mobile.overnight.addPilotBtn')}/>
                    <TextField
                        label={t('mobile.overnight.pilotNameLabel')}
                        required
                        value={fullName}
                        onChangeText={setFullName}
                    />
                    <TextField
                        label={t('mobile.overnight.pilotPhoneLabel')}
                        optional
                        keyboardType="phone-pad"
                        value={phone}
                        onChangeText={setPhone}
                    />
                    <TextField
                        label={t('mobile.overnight.pilotEmailLabel')}
                        optional
                        keyboardType="email-address"
                        autoCapitalize="none"
                        value={email}
                        onChangeText={setEmail}
                    />
                    <AppText variant="caption">{t('mobile.provider.ownEmailHint')}</AppText>
                    <TextField
                        label={t('mobile.overnight.pilotLicenseLabel')}
                        required
                        autoCapitalize="characters"
                        value={licenseNumber}
                        onChangeText={setLicenseNumber}
                    />
                    <GlassSelectField<PilotLicenseClass | ''>
                        label={t('mobile.provider.licenseClassLabel')}
                        required
                        sheetTitle={t('mobile.provider.licenseClassLabel')}
                        value={licenseClass}
                        options={[
                            {value: 'A', label: t('mobile.provider.licenseClassA'), description: t('mobile.provider.licenseClassADesc'), icon: Award},
                            {value: 'B', label: t('mobile.provider.licenseClassB'), description: t('mobile.provider.licenseClassBDesc'), icon: Award},
                        ]}
                        onChange={setLicenseClass}
                    />
                    <ExpiryDateField label={t('mobile.provider.expiryLabel')} value={licenseExpiresOn} onChange={setLicenseExpiresOn}/>
                    <TextField
                        label={t('mobile.overnight.pilotSpecLabel')}
                        optional
                        value={specialization}
                        onChangeText={setSpecialization}
                    />
                    <GlassSelectField<string>
                        label={t('mobile.provider.assignUavLabel')}
                        optional
                        sheetTitle={t('mobile.provider.assignUavLabel')}
                        value={assignedUavId}
                        options={uavOptions}
                        onChange={setAssignedUavId}
                    />
                    <Button
                        icon={UserCheck}
                        loading={mutations.createPilot.isPending}
                        label={t('common.save')}
                        onPress={submitPilot}
                    />
                </Card>
            ) : null}

            <SectionTitle title={`${t('mobile.overnight.pilotsScreenTitle')} (${pilots.length})`}/>

            {pilotsQuery.isPending && !pilots.length ? (
                <LoadingState/>
            ) : pilotsQuery.isError && !pilots.length ? (
                <ErrorState
                    message={t('mobile.overnight.pilotsLoadError')}
                    retryLabel={t('common.retry')}
                    onRetry={() => void pilotsQuery.refetch()}
                />
            ) : pilots.length === 0 ? (
                <EmptyState
                    icon={UserCheck}
                    message={t('mobile.overnight.noPilotsYet')}
                    action={
                        <Button
                            size="sm"
                            icon={Plus}
                            label={t('mobile.overnight.addPilotBtn')}
                            onPress={() => setShowForm(true)}
                        />
                    }
                />
            ) : (
                pilots.map(pilot => {
                    const tone = pilotBadgeColors(pilot.status);
                    const expiry = expiryState(pilot.licenseExpiresOn);
                    return (
                        <Card key={pilot.id}>
                            <View style={styles.rowBetween}>
                                <AppText variant="title" style={styles.flex} numberOfLines={1}>
                                    {cleanEntityName(pilot.fullName)}
                                </AppText>
                                <Badge
                                    label={
                                        pilot.status === 'AVAILABLE' || String(pilot.status) === 'ACTIVE'
                                            ? t('mobile.sync.pilotStatusAvailable')
                                            : pilot.status === 'IN_FLIGHT'
                                              ? t('mobile.sync.pilotStatusInFlight')
                                              : pilot.status === 'MAINTENANCE'
                                                ? t('mobile.sync.pilotStatusMaintenance')
                                                : t('mobile.sync.pilotStatusOffDuty')
                                    }
                                    background={tone.bg}
                                    color={tone.fg}
                                />
                            </View>
                            {pilot.licenseNumber ? (
                                <View style={styles.metaRow}>
                                    <Award size={14} color={colors.primary} strokeWidth={1.5}/>
                                    <AppText variant="caption" numberOfLines={1}>
                                        {pilot.licenseNumber}
                                        {pilot.specialization ? ` · ${pilot.specialization}` : ''}
                                    </AppText>
                                </View>
                            ) : null}
                            {expiry && pilot.licenseClass ? (
                                <AppText variant="caption" style={expiry === 'OK' ? undefined : styles.danger}>
                                    {t(`mobile.provider.licenseClass${pilot.licenseClass}`)}
                                    {' · '}
                                    {t(`mobile.provider.expiry.${expiry}`, {date: formatDate(pilot.licenseExpiresOn!, {dateStyle: 'medium'})})}
                                </AppText>
                            ) : (
                                <AppText variant="caption" style={styles.danger}>{t('mobile.provider.licenseMissing')}</AppText>
                            )}
                            {pilot.assignedUavModel ? (
                                <View style={styles.metaRow}>
                                    <Plane size={14} color={colors.slate} strokeWidth={1.5}/>
                                    <AppText variant="caption" numberOfLines={1}>
                                        {cleanEntityName(pilot.assignedUavModel)}
                                    </AppText>
                                </View>
                            ) : null}
                            {pilot.status !== 'IN_FLIGHT' ? (
                                <Button
                                    size="sm"
                                    tone="ghost"
                                    icon={Trash2}
                                    loading={
                                        mutations.deletePilot.isPending &&
                                        mutations.deletePilot.variables === pilot.id
                                    }
                                    label={t('mobile.provider.deleteDocBtn')}
                                    onPress={() =>
                                        confirmDestructive(t('mobile.provider.deletePilotConfirmTitle'), cleanEntityName(pilot.fullName), () =>
                                            mutations.deletePilot.mutate(pilot.id, {
                                                onSuccess: () =>
                                                    toast.show(t('mobile.overnight.pilotDeletedToast'), 'info'),
                                                onError: err =>
                                                    toast.show(
                                                        extractActionableError(err, t('mobile.provider.saveError')),
                                                        'error',
                                                    ),
                                            }),
                                        )
                                    }
                                />
                            ) : null}
                        </Card>
                    );
                })
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    rowBetween: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs},
    metaRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs6},
    flex: {flex: 1},
    danger: {color: colors.danger},
});
