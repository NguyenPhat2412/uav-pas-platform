import React, {type ReactNode} from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render} from '@testing-library/react';
import RootLayout, {ErrorBoundary} from '@/app/_layout';
import Index from '@/app/index';
import NotFound from '@/app/+not-found';
import AuthLayout from '@/app/(auth)/_layout';
import AuthLogin from '@/app/(auth)/login';
import AuthRegister from '@/app/(auth)/register';
import AuthForgot from '@/app/(auth)/forgot-password';
import AuthVerify from '@/app/(auth)/verify';
import AuthSupport from '@/app/(auth)/support';
import CustomerLayout from '@/app/customer/_layout';
import CustomerTabs from '@/app/customer/(tabs)/_layout';
import CustHomeLayout from '@/app/customer/(tabs)/home/_layout';
import CustHomeIndex from '@/app/customer/(tabs)/home/index';
import CustServicesLayout from '@/app/customer/(tabs)/services/_layout';
import CustServicesIndex from '@/app/customer/(tabs)/services/index';
import CustMissionsLayout from '@/app/customer/(tabs)/missions/_layout';
import CustMissionsIndex from '@/app/customer/(tabs)/missions/index';
import CustNotifLayout from '@/app/customer/(tabs)/notifications/_layout';
import CustNotifIndex from '@/app/customer/(tabs)/notifications/index';
import CustAccountLayout from '@/app/customer/(tabs)/account/_layout';
import CustAccountIndex from '@/app/customer/(tabs)/account/index';
import CustAccountMore from '@/app/customer/account-more';
import CustAssistant from '@/app/customer/assistant';
import CustBilling from '@/app/customer/billing';
import CustInvoiceId from '@/app/customer/invoices/[id]';
import CustMpSlug from '@/app/customer/marketplace/[slug]';
import CustMpSubscribe from '@/app/customer/marketplace/subscribe';
import CustMissionCreate from '@/app/customer/mission/create';
import CustMissionId from '@/app/customer/mission/[id]/index';
import CustMissionEdit from '@/app/customer/mission/[id]/edit';
import CustOrders from '@/app/customer/orders/index';
import CustOrderTrack from '@/app/customer/orders/[id]/tracking';
import CustProfile from '@/app/customer/profile';
import CustProjectsCreate from '@/app/customer/projects/create';
import CustProjectsId from '@/app/customer/projects/[id]/index';
import CustProjectsEdit from '@/app/customer/projects/[id]/edit';
import CustProvIndex from '@/app/customer/provider/index';
import CustProvOnboard from '@/app/customer/provider/onboarding';
import CustProvListings from '@/app/customer/provider/listings';
import CustProvFleet from '@/app/customer/provider/fleet';
import CustProvPilots from '@/app/customer/provider/pilots';
import CustProvOrders from '@/app/customer/provider/orders';
import CustProvWallet from '@/app/customer/provider/wallet';
import CustProvStorefront from '@/app/customer/providers/[slug]';
import CustSecurity from '@/app/customer/security';
import CustSupport from '@/app/customer/support';
import CustTrainingIndex from '@/app/customer/training/index';
import CustTrainingSlug from '@/app/customer/training/[slug]';
import CustTrainingLesson from '@/app/customer/training/lesson/[id]';
import CustWeather from '@/app/customer/weather';
import OpsLayout from '@/app/operations/_layout';
import OpsTabs from '@/app/operations/(tabs)/_layout';
import OpsAccountLayout from '@/app/operations/(tabs)/account/_layout';
import OpsAccountIndex from '@/app/operations/(tabs)/account/index';
import OpsFleetLayout from '@/app/operations/(tabs)/fleet/_layout';
import OpsFleetIndex from '@/app/operations/(tabs)/fleet/index';
import OpsMissionsLayout from '@/app/operations/(tabs)/missions/_layout';
import OpsMissionsIndex from '@/app/operations/(tabs)/missions/index';
import OpsSarLayout from '@/app/operations/(tabs)/sar/_layout';
import OpsSarIndex from '@/app/operations/(tabs)/sar/index';
import OpsWeatherLayout from '@/app/operations/(tabs)/weather/_layout';
import OpsWeatherIndex from '@/app/operations/(tabs)/weather/index';
import OpsAdminQuick from '@/app/operations/admin-quick';
import OpsAssistant from '@/app/operations/assistant';
import OpsMissionId from '@/app/operations/mission/[id]';
import OpsNotif from '@/app/operations/notifications';
import OpsProfile from '@/app/operations/profile';
import OpsSarId from '@/app/operations/sar/[missionId]';
import OpsSecurity from '@/app/operations/security';
import OpsSupport from '@/app/operations/support';
import OpsTrainingIndex from '@/app/operations/training/index';
import OpsTrainingSlug from '@/app/operations/training/[slug]';
import OpsTrainingLesson from '@/app/operations/training/lesson/[id]';
import {renderWithProviders} from '../_setup/render';
import {nav} from '../_setup/native-mocks';

const h = vi.hoisted(() => ({
    status: 'signed-in' as 'loading' | 'signed-in' | 'signed-out' | 'unreachable',
    activePortal: 'customer' as 'customer' | 'operations',
    user: {id: 7, username: 'pilot7', role: 'ROLE_ADMIN'} as Record<string, unknown> | null,
    retry: vi.fn(),
    logout: vi.fn(async () => undefined),
    unreadCount: 3,
}));

const Stub = ({name}: {name: string}) => React.createElement('div', {'data-screen': name});

vi.mock('expo-router/native-tabs', () => {
    const host = (name: string) => {
        const C = ({children}: {children?: ReactNode}) => React.createElement('div', {'data-native': name}, children);
        C.displayName = name;
        return C;
    };
    return {
        NativeTabs: Object.assign(host('NativeTabs'), {
            Trigger: Object.assign(host('NativeTabs.Trigger'), {
                Label: host('Label'),
                Icon: host('Icon'),
                Badge: host('Badge'),
            }),
        }),
    };
});

vi.mock('@/providers/AuthContext', () => ({
    AuthProvider: ({children}: {children: ReactNode}) => React.createElement(React.Fragment, null, children),
    useAuth: () => ({
        status: h.status,
        user: h.user,
        activePortal: h.activePortal,
        retry: h.retry,
        logout: h.logout,
        can: () => true,
    }),
    useOptionalAuth: () => ({activePortal: h.activePortal}),
}));
vi.mock('@/hooks/useDevSimulatorQa', () => ({useDevSimulatorQa: vi.fn()}));
vi.mock('@/hooks/useOrders', () => ({useOrderRealtimeSync: vi.fn()}));
vi.mock('@/hooks/useNotifications', () => ({
    useNotifications: () => ({unreadCount: h.unreadCount}),
}));
vi.mock('@/components/notification/LiveNotificationBanner', () => ({LiveNotificationBanner: () => <Stub name="LiveBanner"/>}));
vi.mock('@/components/shared/ConnectionLostScreen', () => ({
    GlobalOfflineScreen: () => <Stub name="GlobalOffline"/>,
    ConnectionLostScreen: () => <Stub name="ConnectionLost"/>,
}));
vi.mock('@/components/support/PulsingSupportLauncher', () => ({PulsingSupportLauncher: () => <Stub name="SupportLauncher"/>}));
vi.mock('@/components/assistant/AssistantLauncher', () => ({AssistantLauncher: () => <Stub name="AssistantLauncher"/>}));

// Stub leaf screen components so route files execute cleanly in isolation
vi.mock('@/components/auth/LoginScreen', () => ({LoginScreen: () => <Stub name="Login"/>}));
vi.mock('@/components/auth/RegisterScreen', () => ({RegisterScreen: () => <Stub name="Register"/>}));
vi.mock('@/components/auth/ForgotPasswordScreen', () => ({ForgotPasswordScreen: () => <Stub name="ForgotPassword"/>}));
vi.mock('@/components/auth/VerifyCodeScreen', () => ({VerifyCodeScreen: () => <Stub name="VerifyCode"/>}));
vi.mock('@/components/support/PublicSupportSheetScreen', () => ({PublicSupportSheetScreen: () => <Stub name="PublicSupport"/>}));
vi.mock('@/components/support/AdminSupportInboxScreen', () => ({AdminSupportInboxScreen: () => <Stub name="AdminSupport"/>}));
vi.mock('@/components/home/HomeScreen', () => ({HomeScreen: () => <Stub name="Home"/>}));
vi.mock('@/components/catalog/ServicesScreen', () => ({ServicesScreen: () => <Stub name="Services"/>}));
vi.mock('@/components/project/ProjectListScreen', () => ({ProjectListScreen: () => <Stub name="ProjectList"/>}));
vi.mock('@/components/project/ProjectFormScreen', () => ({
    ProjectCreateScreen: () => <Stub name="ProjectCreate"/>,
    ProjectEditScreen: () => <Stub name="ProjectEdit"/>,
}));
vi.mock('@/components/project/ProjectDetailScreen', () => ({ProjectDetailScreen: () => <Stub name="ProjectDetail"/>}));
vi.mock('@/components/notification/NotificationsScreen', () => ({NotificationsScreen: () => <Stub name="Notifications"/>}));
vi.mock('@/components/profile/AccountScreen', () => ({AccountScreen: () => <Stub name="Account"/>}));
vi.mock('@/components/profile/AccountMoreSheet', () => ({AccountMoreSheet: () => <Stub name="AccountMore"/>}));
vi.mock('@/components/profile/ProfileScreen', () => ({ProfileScreen: () => <Stub name="Profile"/>}));
vi.mock('@/components/profile/SecurityScreen', () => ({SecurityScreen: () => <Stub name="Security"/>}));
vi.mock('@/components/assistant/AssistantScreen', () => ({AssistantScreen: () => <Stub name="Assistant"/>}));
vi.mock('@/components/billing/BillingScreen', () => ({BillingScreen: () => <Stub name="Billing"/>}));
vi.mock('@/components/billing/InvoicePaymentScreen', () => ({InvoicePaymentScreen: () => <Stub name="InvoicePayment"/>}));
vi.mock('@/components/marketplace/catalog/MarketplaceListingDetailScreen', () => ({MarketplaceListingDetailScreen: () => <Stub name="ListingDetail"/>}));
vi.mock('@/components/marketplace/catalog/ProjectSubscriptionWizardScreen', () => ({ProjectSubscriptionWizardScreen: () => <Stub name="SubWizard"/>}));
vi.mock('@/components/marketplace/catalog/ProviderStorefrontScreen', () => ({ProviderStorefrontScreen: () => <Stub name="Storefront"/>}));
vi.mock('@/components/marketplace/provider/ProviderHubScreen', () => ({ProviderHubScreen: () => <Stub name="ProviderHub"/>}));
vi.mock('@/components/marketplace/provider/ProviderOnboardingScreen', () => ({ProviderOnboardingScreen: () => <Stub name="ProviderOnboarding"/>}));
vi.mock('@/components/marketplace/provider/ProviderListingsScreen', () => ({ProviderListingsScreen: () => <Stub name="ProviderListings"/>}));
vi.mock('@/components/marketplace/provider/ProviderFleetScreen', () => ({ProviderFleetScreen: () => <Stub name="ProviderFleet"/>}));
vi.mock('@/components/marketplace/provider/ProviderPilotsScreen', () => ({ProviderPilotsScreen: () => <Stub name="ProviderPilots"/>}));
vi.mock('@/components/marketplace/provider/ProviderOrdersScreen', () => ({ProviderOrdersScreen: () => <Stub name="ProviderOrders"/>}));
vi.mock('@/components/marketplace/provider/ProviderWalletScreen', () => ({ProviderWalletScreen: () => <Stub name="ProviderWallet"/>}));
vi.mock('@/components/mission/MissionFormScreen', () => ({
    MissionCreateScreen: () => <Stub name="MissionCreate"/>,
    MissionEditScreen: () => <Stub name="MissionEdit"/>,
}));
vi.mock('@/components/mission/MissionDetailScreen', () => ({MissionDetailScreen: () => <Stub name="MissionDetail"/>}));
vi.mock('@/components/order/CustomerOrdersScreen', () => ({CustomerOrdersScreen: () => <Stub name="CustomerOrders"/>}));
vi.mock('@/components/order/OrderTrackingScreen', () => ({OrderTrackingScreen: () => <Stub name="OrderTracking"/>}));
vi.mock('@/components/training/TrainingCatalogScreen', () => ({TrainingCatalogScreen: () => <Stub name="TrainingCatalog"/>}));
vi.mock('@/components/training/TrainingCourseScreen', () => ({TrainingCourseScreen: () => <Stub name="TrainingCourse"/>}));
vi.mock('@/components/training/TrainingLessonScreen', () => ({TrainingLessonScreen: () => <Stub name="TrainingLesson"/>}));
vi.mock('@/components/weather/WeatherScreen', () => ({WeatherScreen: () => <Stub name="Weather"/>}));
vi.mock('@/components/operations/OperationsAccountScreen', () => ({OperationsAccountScreen: () => <Stub name="OpsAccount"/>}));
vi.mock('@/components/operations/OperationsMissionsScreen', () => ({OperationsMissionsScreen: () => <Stub name="OpsMissions"/>}));
vi.mock('@/components/operations/OperationsMissionDetailScreen', () => ({OperationsMissionDetailScreen: () => <Stub name="OpsMissionDetail"/>}));
vi.mock('@/components/uav/FleetMaintenanceScreen', () => ({FleetMaintenanceScreen: () => <Stub name="Fleet"/>}));
vi.mock('@/components/sar/SarMissionsScreen', () => ({SarMissionsScreen: () => <Stub name="SarMissions"/>}));
vi.mock('@/components/sar/SarCockpitScreen', () => ({SarCockpitScreen: () => <Stub name="SarCockpit"/>}));
vi.mock('@/components/admin/AdminQuickActionsScreen', () => ({AdminQuickActionsScreen: () => <Stub name="AdminQuick"/>}));

describe('Expo Router layouts and route screens', () => {
    beforeEach(() => {
        h.status = 'signed-in';
        h.activePortal = 'customer';
        h.user = {id: 7, username: 'pilot7', role: 'ROLE_ADMIN'};
        h.unreadCount = 3;
        nav.pathname = '/customer/home';
    });

    test('RootLayout, ErrorBoundary, Index, NotFound, AuthLayout, CustomerLayout & OperationsLayout guards', () => {
        render(<RootLayout/>).unmount();
        renderWithProviders(<ErrorBoundary error={new Error('Boom')} retry={async () => undefined}/>).unmount();
        renderWithProviders(<NotFound/>).unmount();

        // Index states: loading, unreachable, signed-in, guest
        h.status = 'loading';
        renderWithProviders(<Index/>).unmount();
        h.status = 'unreachable';
        renderWithProviders(<Index/>).unmount();
        h.status = 'signed-in';
        expect(renderWithProviders(<Index/>).container.querySelector('[data-redirect]')).toBeTruthy();
        h.status = 'signed-out';
        expect(renderWithProviders(<Index/>).container.querySelector('[data-redirect="/customer/home"]')).toBeTruthy();

        // AuthLayout: signed-out renders stack, signed-in redirects
        renderWithProviders(<AuthLayout/>).unmount();
        h.status = 'signed-in';
        expect(renderWithProviders(<AuthLayout/>).container.querySelector('[data-redirect]')).toBeTruthy();

        // CustomerLayout: loading, guest on private route redirects, guest on public, signed-in
        h.status = 'loading';
        renderWithProviders(<CustomerLayout/>).unmount();
        h.status = 'signed-out';
        nav.pathname = '/customer/billing';
        expect(renderWithProviders(<CustomerLayout/>).container.querySelector('[data-redirect="/login"]')).toBeTruthy();
        nav.pathname = '/customer/home';
        renderWithProviders(<CustomerLayout/>).unmount();
        h.status = 'signed-in';
        nav.pathname = '/customer/account';
        renderWithProviders(<CustomerLayout/>).unmount();

        // OperationsLayout: signed-out redirects, customer role redirects, admin renders
        h.status = 'signed-out';
        expect(renderWithProviders(<OpsLayout/>).container.querySelector('[data-redirect="/"]')).toBeTruthy();
        h.status = 'signed-in';
        h.user = {id: 8, username: 'cust', role: 'ROLE_CUSTOMER'};
        expect(renderWithProviders(<OpsLayout/>).container.querySelector('[data-redirect="/customer/home"]')).toBeTruthy();
        h.user = {id: 7, username: 'admin', role: 'ROLE_ADMIN'};
        renderWithProviders(<OpsLayout/>).unmount();

        // Tab layouts with badge > 99 and 0
        h.unreadCount = 120;
        renderWithProviders(<CustomerTabs/>).unmount();
        renderWithProviders(<OpsTabs/>).unmount();
        h.unreadCount = 0;
        renderWithProviders(<CustomerTabs/>).unmount();
        renderWithProviders(<OpsTabs/>).unmount();
    });

    test('all Expo Router screen wrappers render cleanly', () => {
        const screens = [
            AuthLogin, AuthRegister, AuthForgot, AuthVerify, AuthSupport,
            CustHomeLayout, CustHomeIndex, CustServicesLayout, CustServicesIndex,
            CustMissionsLayout, CustMissionsIndex, CustNotifLayout, CustNotifIndex,
            CustAccountLayout, CustAccountIndex, CustAccountMore, CustAssistant,
            CustBilling, CustInvoiceId, CustMpSlug, CustMpSubscribe,
            CustMissionCreate, CustMissionId, CustMissionEdit, CustOrders, CustOrderTrack,
            CustProfile, CustProjectsCreate, CustProjectsId, CustProjectsEdit,
            CustProvIndex, CustProvOnboard, CustProvListings, CustProvFleet,
            CustProvPilots, CustProvOrders, CustProvWallet, CustProvStorefront,
            CustSecurity, CustSupport, CustTrainingIndex, CustTrainingSlug, CustTrainingLesson, CustWeather,
            OpsAccountLayout, OpsAccountIndex, OpsFleetLayout, OpsFleetIndex,
            OpsMissionsLayout, OpsMissionsIndex, OpsSarLayout, OpsSarIndex,
            OpsWeatherLayout, OpsWeatherIndex, OpsAdminQuick, OpsAssistant,
            OpsMissionId, OpsNotif, OpsProfile, OpsSarId, OpsSecurity, OpsSupport,
            OpsTrainingIndex, OpsTrainingSlug, OpsTrainingLesson,
        ];
        for (const Comp of screens) {
            const r = renderWithProviders(<Comp/>);
            expect(r.container.firstChild).toBeTruthy();
            r.unmount();
        }
    });
});
