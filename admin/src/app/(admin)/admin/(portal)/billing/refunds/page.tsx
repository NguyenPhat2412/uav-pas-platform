import {AdminPage} from '@/components/layout/AdminPage';
import {AdminRefundsPanel} from '@/components/billing/reconciliation/AdminRefundsPanel';

export default function AdminRefundsPage() {
    return (
        <AdminPage title="adminCommerce.refunds.pageTitle" permission="PAYOUT_MANAGE" activeResource="/admin/billing/refunds">
            <AdminRefundsPanel/>
        </AdminPage>
    );
}
