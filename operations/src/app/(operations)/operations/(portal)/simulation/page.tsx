'use client';

import {SimulationConsole} from '@/components/simulation/SimulationConsole';
import {OperationsPage} from '@/components/layout/OperationsPage';
import {PlanUpgradeGate} from '@/components/shared/PlanUpgradeGate';

export default function SimulationPage() {
    return (
        <OperationsPage
            permission="UAV_VIEW"
            activeResource="simulation"
        >
            <PlanUpgradeGate requiredPlan="PRO" featureKey="featureSimulation" requiresSarAi>
                <SimulationConsole/>
            </PlanUpgradeGate>
        </OperationsPage>
    );
}
