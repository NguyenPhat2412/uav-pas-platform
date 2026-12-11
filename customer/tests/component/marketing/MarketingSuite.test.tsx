// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const h = vi.hoisted(() => ({
    pathname: '/',
    push: vi.fn(),
    locale: 'vi' as 'vi' | 'en' | 'ja',
    setLocale: vi.fn(),
    user: null as { username: string; role: string } | null,
    isAuthenticated: false,
    logout: vi.fn(),
    openAuthModal: vi.fn(),
    openPublicSupportWidget: vi.fn(),
    heroVariant: 'treatment' as 'control' | 'treatment',
    publicListings: {
        data: {content: [] as Record<string, unknown>[]},
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
    },
    siteInfo: {
        zaloPhone: '0901234567',
        dispatchHotline: '19001234',
        email: 'ops@uavpas.vn',
        platformFeeRate: 0.12,
        proFeeRate: 0.08,
        enterpriseFeeRate: 0.05,
    },
}));

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: { href: string; children: ReactNode } & Record<string, unknown>) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('next/image', () => ({
    default: ({alt, src, className}: { alt: string; src: string; className?: string }) => {
        // eslint-disable-next-line @next/next/no-img-element
        return <img alt={alt} src={src} className={className}/>;
    },
}));

vi.mock('next/navigation', () => ({
    usePathname: () => h.pathname,
    useRouter: () => ({push: h.push, replace: vi.fn(), back: vi.fn()}),
    useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: h.locale,
        setLocale: h.setLocale,
        t: (key: string, params?: Record<string, unknown>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatNumber: (n: number) => String(n),
    }),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: h.user,
        isAuthenticated: h.isAuthenticated,
        logout: h.logout,
    }),
}));

vi.mock('@/components/auth/modal/AuthModalPopup', () => ({
    openAuthModal: (...args: unknown[]) => h.openAuthModal(...args),
}));

vi.mock('@/hooks/usePublicSupport', () => ({
    openPublicSupportWidget: () => h.openPublicSupportWidget(),
    usePublicSiteInfo: () => h.siteInfo,
}));

vi.mock('@/hooks/useSiteInfo', () => ({
    useSiteInfo: () => h.siteInfo,
}));

vi.mock('@/hooks/useMarketplace', () => ({
    usePublicListings: () => h.publicListings,
}));

vi.mock('@/lib/experiments/ab-experiments', () => ({
    useAbExperiment: () => h.heroVariant,
    trackAbEvent: vi.fn(),
}));

vi.mock('@/components/marketplace/catalog/PublicMarketplaceCatalog', () => ({
    PublicMarketplaceCatalog: () => <div data-testid="public-marketplace-catalog"/>,
}));

vi.mock('@/components/marketplace/catalog/MarketplaceSections', () => ({
    MarketplaceTrustBar: () => <div data-testid="marketplace-trust-bar"/>,
    MarketplaceDiptychCta: () => <div data-testid="marketplace-diptych-cta"/>,
}));

vi.mock('@/components/marketplace/catalog/MarketplaceListingCard', () => ({
    MarketplaceListingCard: ({item}: { item: { id: number; title?: string } }) => (
        <div data-testid="listing-card">{item.title ?? item.id}</div>
    ),
}));

vi.mock('@/components/visuals/UavModelViewer', () => ({
    UavModelViewer: () => <div data-testid="uav-model-viewer"/>,
}));

import {PublicHeader} from '@/components/marketing/PublicHeader';
import {PublicFooter} from '@/components/marketing/PublicFooter';
import {HomeHeroSection} from '@/components/marketing/HomeHeroSection';
import {HomeCategoryGridSection} from '@/components/marketing/HomeCategoryGridSection';
import {HomeFeaturedServicesSection} from '@/components/marketing/HomeFeaturedServicesSection';
import {HomeHowItWorksSection} from '@/components/marketing/HomeHowItWorksSection';
import {HomeSimulationHighlightSection} from '@/components/marketing/HomeSimulationHighlightSection';
import {HomePartnerCtaSection} from '@/components/marketing/HomePartnerCtaSection';
import HomeLanding, {metadata as homeMetadata} from '@/components/marketing/HomeLanding';
import {ScrollToTopButton} from '@/components/marketing/ScrollToTopButton';
import {ContactDirectChannels} from '@/components/marketing/ContactDirectChannels';
import {PlanCards} from '@/components/marketing/PlanCards';
import {PricingPageView} from '@/components/marketing/PricingPageView';
import {HowItWorksPageView} from '@/components/marketing/HowItWorksPageView';
import {AboutPageView} from '@/components/marketing/AboutPageView';
import {FaqPageView} from '@/components/marketing/FaqPageView';
import {FlightSimulationPageView} from '@/components/marketing/FlightSimulationPageView';
import {ServicesPageView} from '@/components/marketing/ServicesPageView';
import {TermsPageView} from '@/components/marketing/TermsPageView';
import {CustomerCta, PublicPage} from '@/components/marketing/PublicPage';
import {FlatTag} from '@/components/marketing/FlatTag';
import {UavPhoto} from '@/components/marketing/UavPhoto';

beforeEach(() => {
    h.pathname = '/';
    h.push.mockReset();
    h.locale = 'vi';
    h.setLocale.mockReset();
    h.user = null;
    h.isAuthenticated = false;
    h.logout.mockReset();
    h.openAuthModal.mockReset();
    h.openPublicSupportWidget.mockReset();
    h.heroVariant = 'treatment';
    h.publicListings = {data: {content: []}, isLoading: false, isError: false, refetch: vi.fn()};
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('PublicHeader & PublicFooter & ScrollToTopButton', () => {
    it('renders PublicHeader for guest, customer, and multi-portal admin/operations roles with menus and keyboard Escape', () => {
        // Guest
        const {rerender} = render(<PublicHeader/>);
        fireEvent.click(screen.getByRole('button', {name: 'publicHeader.login'}));
        expect(h.openAuthModal).toHaveBeenCalledWith('login');
        fireEvent.click(screen.getByRole('button', {name: 'publicHeader.register'}));
        expect(h.openAuthModal).toHaveBeenCalledWith('register');

        // Open "More" dropdown, click outside, reopen & Escape
        const moreBtn = screen.getByRole('button', {expanded: false, name: /publicSite\.header\.more|more/i});
        fireEvent.click(moreBtn);
        fireEvent.mouseDown(document.body);
        fireEvent.click(moreBtn);
        fireEvent.keyDown(screen.getByRole('banner'), {key: 'Escape'});

        // Toggle mobile drawer + locale switcher
        const menuBtn = document.querySelector('.menu-button') as HTMLButtonElement;
        expect(menuBtn).toBeTruthy();
        fireEvent.click(menuBtn);
        fireEvent.keyDown(screen.getByRole('banner'), {key: 'Escape'});

        // Customer user
        h.isAuthenticated = true;
        h.user = {username: 'alice', role: 'CUSTOMER'};
        h.pathname = '/services';
        rerender(<PublicHeader/>);
        fireEvent.click(screen.getAllByRole('button', {name: 'common.logout'})[0]);
        expect(h.logout).toHaveBeenCalled();

        // Admin user (multi-portal)
        h.user = {username: 'root', role: 'ROLE_ADMIN'};
        h.pathname = '/about';
        rerender(<PublicHeader/>);
        expect(screen.getByLabelText('publicHeader.adminPortal')).toBeTruthy();
        expect(screen.getByLabelText('publicHeader.operationsPortal')).toBeTruthy();
        expect(screen.getByLabelText('publicHeader.customerPortal')).toBeTruthy();

        // Operations user
        h.user = {username: 'op1', role: 'ROLE_OPERATOR'};
        rerender(<PublicHeader/>);
        // Locale switch via custom flag dropdown
        fireEvent.click(screen.getAllByRole('button', {name: 'publicSite.header.languageLabel'})[0]);
        fireEvent.click(screen.getByRole('option', {name: 'English'}));
        expect(h.setLocale).toHaveBeenCalledWith('en');
    });

    it('renders PublicFooter and switches locales', () => {
        render(<PublicFooter/>);
        fireEvent.click(screen.getByRole('button', {name: 'Language selector'}));
        fireEvent.click(screen.getByRole('option', {name: 'English'}));
        expect(h.setLocale).toHaveBeenCalledWith('en');
    });

    it('toggles ScrollToTopButton on window scroll and scrolls smoothly to top', () => {
        const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
        render(<ScrollToTopButton/>);
        Object.defineProperty(window, 'scrollY', {configurable: true, value: 450});
        fireEvent.scroll(window);
        const btn = screen.getByRole('button', {name: 'Cuộn lên đầu trang'});
        expect(btn.className).toContain('opacity-100');
        fireEvent.click(btn);
        expect(scrollToSpy).toHaveBeenCalledWith({top: 0, behavior: 'smooth'});
        scrollToSpy.mockRestore();
    });
});

describe('Home sections & HomeLanding', () => {
    it('renders HomeHeroSection with search, slide controls, auto-advance, and CTA clicks', () => {
        vi.useFakeTimers();
        render(<HomeHeroSection/>);

        // Slide tabs
        const tabs = screen.getAllByRole('tab');
        fireEvent.click(tabs[1]);
        expect(tabs[1].getAttribute('aria-selected')).toBe('true');

        act(() => {
            vi.advanceTimersByTime(6000);
        });

        // Search with text and empty
        const input = screen.getByRole('searchbox');
        fireEvent.change(input, {target: {value: 'lidar survey'}});
        fireEvent.submit(input.closest('form')!);
        expect(h.push).toHaveBeenCalledWith('/services?q=lidar%20survey');

        fireEvent.change(input, {target: {value: '   '}});
        fireEvent.submit(input.closest('form')!);
        expect(h.push).toHaveBeenCalledWith('/services');

        // CTA clicks
        fireEvent.click(screen.getByText('publicSite.homeRedesign.heroPrimaryCta'));
        fireEvent.click(screen.getByText('publicSite.homeRedesign.heroSecondaryCta'));
    });

    it('renders HomeFeaturedServicesSection across loading, error + retry, empty, and populated states', () => {
        h.publicListings = {data: {content: []}, isLoading: true, isError: false, refetch: vi.fn()};
        const {rerender} = render(<HomeFeaturedServicesSection/>);
        expect(screen.getByRole('status')).toBeTruthy();

        h.publicListings = {data: {content: []}, isLoading: false, isError: true, refetch: vi.fn()};
        rerender(<HomeFeaturedServicesSection/>);
        fireEvent.click(screen.getByRole('button', {name: 'common.retry'}));
        expect(h.publicListings.refetch).toHaveBeenCalled();

        h.publicListings = {data: {content: []}, isLoading: false, isError: false, refetch: vi.fn()};
        rerender(<HomeFeaturedServicesSection/>);
        expect(screen.getByText('publicSite.catalog.emptyDefault')).toBeTruthy();

        h.publicListings = {
            data: {content: [{id: 1, title: 'Thermal Drone Package'}]},
            isLoading: false,
            isError: false,
            refetch: vi.fn(),
        };
        rerender(<HomeFeaturedServicesSection/>);
        expect(screen.getByText('Thermal Drone Package')).toBeTruthy();
    });

    it('renders full HomeLanding and individual home sections', () => {
        expect(homeMetadata.title).toContain('UAV PAS');
        render(<HomeLanding/>);
        render(<HomeCategoryGridSection/>);
        render(<HomeHowItWorksSection/>);
        render(<HomeSimulationHighlightSection/>);
        render(<HomePartnerCtaSection/>);
        expect(screen.getAllByText('publicSite.homeRedesign.heroTitle').length).toBeGreaterThan(0);
    });
});

describe('Marketing Page Views & Shared Components', () => {
    it('renders ContactDirectChannels, PlanCards, PricingPageView, HowItWorksPageView, AboutPageView, FaqPageView, FlightSimulationPageView, ServicesPageView, TermsPageView, PublicPage, FlatTag and UavPhoto', () => {
        render(
            <div>
                <ContactDirectChannels/>
                <PlanCards/>
                <PlanCards detailed/>
                <PricingPageView/>
                <HowItWorksPageView/>
                <AboutPageView/>
                <FaqPageView/>
                <FlightSimulationPageView/>
                <ServicesPageView/>
                <TermsPageView/>
                <PublicPage eyebrow="Eyebrow" title="Title" accent="Accent" intro="Intro" scene="inspectionGrid">
                    <CustomerCta/>
                </PublicPage>
                <PublicPage eyebrow="Eyebrow2" title="Title2" intro="Intro2">
                    <FlatTag>TAG</FlatTag>
                </PublicPage>
                <UavPhoto scene="inspectionGrid"/>
            </div>,
        );

        fireEvent.click(screen.getByRole('button', {name: /Nhắn Admin ngay/}));
        expect(h.openPublicSupportWidget).toHaveBeenCalled();
        expect(screen.getByText('TAG')).toBeTruthy();
        expect(screen.getByTestId('public-marketplace-catalog')).toBeTruthy();
    });

    it('renders English locale branches in ServicesPageView and TermsPageView', () => {
        h.locale = 'en';
        render(
            <div>
                <ServicesPageView/>
                <TermsPageView/>
            </div>,
        );
        expect(screen.getByTestId('marketplace-trust-bar')).toBeTruthy();
    });
});
