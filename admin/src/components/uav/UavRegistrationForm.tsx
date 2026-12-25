'use client';

import {useState} from 'react';
import {Alert, Button, Input} from '@/components/ui';
import {RequiredMark} from '@/components/shared/RequiredMark';
import {ErrorNotice} from '@/components/data/WorkspaceState';
import {parseTakeoffWeight, uavFieldErrors} from '@/forms/uav-form';
import {useUavMutations} from '@/hooks/useUavs';
import {useI18n} from '@/providers/I18nContext';
import type {Uav} from '@/types/resources';

/** Registration number and weight of an existing UAV; without them the backend refuses take-off. */
export function UavRegistrationForm({uav, onSaved}: {uav: Uav; onSaved: () => unknown}) {
    const {t} = useI18n();
    const {update} = useUavMutations();
    const [number, setNumber] = useState(uav.registrationNumber ?? '');
    const [weight, setWeight] = useState(uav.maxTakeoffWeightKg != null ? String(uav.maxTakeoffWeightKg) : '');
    const weightKg = parseTakeoffWeight(weight);
    const fieldErrors = uavFieldErrors(update.error);
    const missing = !uav.registrationNumber || uav.maxTakeoffWeightKg == null;

    return (
        <form
            className="grid gap-3"
            onSubmit={async event => {
                event.preventDefault();
                if (update.isPending || !number.trim() || weightKg == null) return;
                try {
                    await update.mutateAsync({
                        id: uav.id,
                        model: uav.model,
                        serialNumber: uav.serialNumber,
                        manufacturer: uav.manufacturer,
                        registrationNumber: number.trim(),
                        maxTakeoffWeightKg: weightKg,
                    });
                    await onSaved();
                } catch { /* shown below */
                }
            }}
        >
            {missing && <Alert variant="warning" className="py-2.5 text-xs">{t('opsAssets.uav.registrationMissing')}</Alert>}
            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700" htmlFor="uav-edit-registration">{t('opsAssets.uav.registrationNumber')}<RequiredMark/></label>
                    <Input id="uav-edit-registration" aria-required maxLength={40} error={fieldErrors?.registrationNumber} value={number} onChange={e => setNumber(e.target.value)}/>
                </div>
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700" htmlFor="uav-edit-weight">{t('opsAssets.uav.maxTakeoffWeight')}<RequiredMark/></label>
                    <Input id="uav-edit-weight" aria-required type="number" min="0.001" step="0.001" error={fieldErrors?.maxTakeoffWeightKg} value={weight} onChange={e => setWeight(e.target.value)}/>
                </div>
                <Button type="submit" size="sm" disabled={update.isPending || !number.trim() || weightKg == null}>
                    {t('opsAssets.uav.saveRegistration')}
                </Button>
            </div>
            {update.error && !fieldErrors && <ErrorNotice error={update.error}/>}
        </form>
    );
}
