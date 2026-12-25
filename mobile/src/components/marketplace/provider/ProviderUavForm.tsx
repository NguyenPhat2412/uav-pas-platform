import React, {useState} from 'react';
import {Plus} from 'lucide-react-native';
import {Button, Card, SectionTitle, TextField} from '@/components/ui';
import {useProviderStudioMutations} from '@/hooks/useProviderStudio';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {extractActionableError, initialUavForm} from '@/shared/forms/marketplace-forms';

/** Registers a drone; without a registration number and weight the backend refuses to fly it. */
export function ProviderUavForm() {
    const {t} = useI18n();
    const toast = useToast();
    const mutations = useProviderStudioMutations();
    const [uavForm, setUavForm] = useState(initialUavForm);
    // Kept as text so a half-typed decimal ("1." or "1,") survives.
    const [weight, setWeight] = useState('');

    const submitUav = () => {
        const weightKg = Number(weight.trim().replace(',', '.'));
        if (!uavForm.model.trim() || !uavForm.serialNumber.trim() || !uavForm.registrationNumber.trim() || !(weightKg > 0)) {
            toast.show(t('mobile.provider.uavFieldsRequired'), 'error');
            return;
        }
        mutations.registerUav.mutate(
            {
                model: uavForm.model.trim(),
                serialNumber: uavForm.serialNumber.trim(),
                manufacturer: uavForm.manufacturer.trim() || 'DJI Enterprise',
                registrationNumber: uavForm.registrationNumber.trim(),
                maxTakeoffWeightKg: weightKg,
            },
            {
                onSuccess: () => {
                    setUavForm(initialUavForm());
                    setWeight('');
                    toast.show(t('mobile.provider.uavAddedToast'), 'success');
                },
                onError: err =>
                    toast.show(
                        extractActionableError(err, t('mobile.provider.saveError')),
                        'error',
                    ),
            },
        );
    };

    return (
        <Card>
            <SectionTitle title={t('mobile.provider.addUavTitle')}/>
            <TextField
                label={t('mobile.provider.uavModelLabel')} required
                placeholder="M350 / M3E"
                value={uavForm.model}
                onChangeText={val => setUavForm(prev => ({...prev, model: val}))}
            />
            <TextField
                label={t('mobile.provider.serialLabel')} required
                autoCapitalize="characters"
                value={uavForm.serialNumber}
                onChangeText={val =>
                    setUavForm(prev => ({...prev, serialNumber: val}))
                }
            />
            <TextField
                label={t('mobile.provider.manufacturerLabel')} required
                value={uavForm.manufacturer}
                onChangeText={val =>
                    setUavForm(prev => ({...prev, manufacturer: val}))
                }
            />
            <TextField
                label={t('mobile.provider.registrationLabel')} required
                autoCapitalize="characters"
                maxLength={40}
                value={uavForm.registrationNumber}
                onChangeText={val => setUavForm(prev => ({...prev, registrationNumber: val}))}
            />
            <TextField
                label={t('mobile.provider.weightLabel')} required
                keyboardType="decimal-pad"
                value={weight}
                onChangeText={setWeight}
            />
            <Button
                icon={Plus}
                loading={mutations.registerUav.isPending}
                label={t('mobile.provider.addUavBtn')}
                onPress={submitUav}
            />
        </Card>
    );
}
