'use client';

import {MissionList} from '@/components/mission/MissionList';
import {useMissions} from '@/hooks/useOperationsMissions';
import {OperationsPage} from '@/components/layout/OperationsPage';
import {useI18n} from '@/providers/I18nContext';

function DispatchMissionsContent() {
    const {missions, isLoading, error, reload} = useMissions();
    const {t} = useI18n();
    return (
        <MissionList
            label={t('opsMissions.dispatch.listTitle')}
            missions={missions}
            loading={isLoading}
            error={error}
            showCustomer
            onRefresh={() => void reload()}
        />
    );
}

export default function DispatchMissionsPage() {
    return (
        <OperationsPage permission="MISSION_VIEW_ALL" activeResource="dispatch">
            <DispatchMissionsContent/>
        </OperationsPage>
    );
}
