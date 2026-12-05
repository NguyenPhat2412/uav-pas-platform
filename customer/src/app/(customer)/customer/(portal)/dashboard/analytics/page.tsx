import {PlanUpgradeGate} from '@/components/billing/PlanUpgradeGate';
import CustomerDashboardPanel from '@/components/dashboard/CustomerDashboardPanel';
import {CustomerHome} from '@/components/dashboard/CustomerHome';

export default function CustomerAnalyticsDetailRoutePage() {
    return (
        <>
            <CustomerHome/>
            <PlanUpgradeGate requiredPlan="PRO" featureKey="featureAnalytics">
                <CustomerDashboardPanel/>
            </PlanUpgradeGate>
        </>
    );
}
