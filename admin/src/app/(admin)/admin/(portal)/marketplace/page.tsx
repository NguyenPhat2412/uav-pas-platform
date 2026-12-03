import {AdminPage} from '@/components/layout/AdminPage';
import {AdminMarketplaceListings} from '@/components/marketplace/AdminMarketplaceListings';

export default function AdminMarketplaceIndexPage() {
    return (
        <AdminPage
            title="adminCommerce.marketplace.listings.pageTitle"
            permission="MARKETPLACE_MODERATE"
            activeResource="/admin/marketplace/listings"
        >
            <AdminMarketplaceListings/>
        </AdminPage>
    );
}
