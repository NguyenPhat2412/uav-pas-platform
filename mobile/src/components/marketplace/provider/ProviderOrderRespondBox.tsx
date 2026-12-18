import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {CheckCircle2, Plane, UserCheck, XCircle} from 'lucide-react-native';
import {Button, TextField, useConfirmDestructive} from '@/components/ui';
import {GlassSelectField, type GlassOption} from '@/components/ui/GlassSelect';
import type {ProviderOrderRespondInput, ProviderPilot} from '@/hooks/useProviderStudio';
import {useI18n} from '@/providers/I18nContext';
import type {ProviderUav} from '@/shared/types/marketplace.types';
import {cleanEntityName} from '@/utils/clean-text';
import {spacing} from '@/styles/tokens';

/**
 * Accept / decline box on PENDING_PROVIDER orders
 * (`POST /api/v1/marketplace/provider/orders/{missionId}/respond`). The optional pilot must be an
 * AVAILABLE provider pilot; left empty, the fleet owner becomes the operator.
 */
export function ProviderOrderRespondBox({
    uavs,
    pilots,
    responding,
    onRespond,
}: {
    uavs: ProviderUav[];
    pilots: ProviderPilot[];
    responding: boolean;
    onRespond: (payload: ProviderOrderRespondInput) => void;
}) {
    const {t} = useI18n();
    const confirmDestructive = useConfirmDestructive();
    const [uavId, setUavId] = useState('');
    const [pilotId, setPilotId] = useState('');
    const [note, setNote] = useState('');

    const uavOptions: GlassOption<string>[] = [
        {value: '', label: t('mobile.provider.autoUavOption'), icon: Plane},
        ...uavs
            .filter(u => u.status !== 'MAINTENANCE' && u.status !== 'INACTIVE')
            .map(u => ({
                value: String(u.id),
                label: u.serialNumber,
                description: cleanEntityName(u.model),
                icon: Plane,
            })),
    ];
    const pilotOptions: GlassOption<string>[] = [
        {value: '', label: t('mobile.provider.ownerPilotOption'), icon: UserCheck},
        ...pilots
            .filter(p => p.status === 'AVAILABLE')
            .map(p => ({
                value: String(p.id),
                label: [cleanEntityName(p.fullName), p.licenseNumber].filter(Boolean).join(' · '),
                icon: UserCheck,
            })),
    ];
    const responseNote = note.trim() || undefined;

    return (
        <View style={styles.stack}>
            <GlassSelectField<string>
                label={t('mobile.provider.assignUavLabel')} optional
                sheetTitle={t('mobile.provider.assignUavLabel')}
                value={uavId}
                options={uavOptions}
                onChange={setUavId}
                showTriggerDescription
            />
            <GlassSelectField<string>
                label={t('mobile.overnight.assignPilotLabel')} optional
                sheetTitle={t('mobile.overnight.assignPilotLabel')}
                value={pilotId}
                options={pilotOptions}
                onChange={setPilotId}
            />
            <TextField
                label={t('missionForm.notes')} optional
                placeholder={t('mobile.provider.orderNotePlaceholder')}
                value={note}
                onChangeText={setNote}
            />
            <View style={styles.row}>
                <Button
                    size="sm"
                    icon={CheckCircle2}
                    style={styles.flex}
                    loading={responding}
                    label={t('mobile.provider.acceptOrderBtn')}
                    onPress={() =>
                        onRespond({
                            accept: true,
                            uavId: uavId ? Number(uavId) : undefined,
                            pilotId: pilotId ? Number(pilotId) : undefined,
                            responseNote,
                        })
                    }
                />
                <Button
                    size="sm"
                    tone="danger"
                    icon={XCircle}
                    style={styles.flex}
                    disabled={responding}
                    label={t('mobile.provider.declineOrderBtn')}
                    onPress={() =>
                        confirmDestructive(
                            t('mobile.sync.orderDeclineConfirmTitle'),
                            t('mobile.sync.orderDeclineConfirmBody'),
                            () => onRespond({accept: false, responseNote}),
                        )
                    }
                />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    stack: {gap: spacing.xs, paddingTop: spacing.xs},
    row: {flexDirection: 'row', gap: spacing.xs},
    flex: {flex: 1},
});
