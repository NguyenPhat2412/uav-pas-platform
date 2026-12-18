import {PlanUpgradeGate} from '@/components/billing/PlanUpgradeGate';
import CustomerDashboardPanel from '@/components/dashboard/CustomerDashboardPanel';

export default function CustomerAnalyticsDetailRoutePage() {
    return (
        <PlanUpgradeGate requiredPlan="PRO" featureKey="featureAnalytics">
            <CustomerDashboardPanel/>
        </PlanUpgradeGate>
    );
}
