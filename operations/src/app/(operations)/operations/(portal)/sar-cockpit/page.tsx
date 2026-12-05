'use client';

import {SarCockpitPanel} from '@/components/sar/SarCockpitPanel';
import {OperationsPage} from '@/components/layout/OperationsPage';
import {PlanUpgradeGate} from '@/components/shared/PlanUpgradeGate';

export default function SarCockpitPage() {
    return (
        <OperationsPage
            permission="MISSION_VIEW"
            activeResource="sar-cockpit"
        >
            <PlanUpgradeGate requiredPlan="PRO" featureKey="featureSarCockpit" requiresSarAi>
                <SarCockpitPanel/>
            </PlanUpgradeGate>
        </OperationsPage>
    );
}
