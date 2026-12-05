// @vitest-environment jsdom
import {cleanup, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const h = vi.hoisted(() => ({
    notFound: vi.fn(() => {
        throw new Error('NEXT_NOT_FOUND');
    }),
    redirect: vi.fn((url: string) => {
        throw new Error(`NEXT_REDIRECT:${url}`);
    }),
}));

vi.mock('next/navigation', () => ({
    notFound: () => h.notFound(),
    redirect: (url: string) => h.redirect(url),
    useRouter: () => ({push: vi.fn(), replace: vi.fn()}),
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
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

vi.mock('@/providers/I18nContext', () => ({
    I18nProvider: ({children}: { children: ReactNode }) => <>{children}</>,
    useI18n: () => ({
        locale: 'vi',
        t: (k: string) => k,
        formatNumber: (n: number) => String(n),
    }),
}));

vi.mock('@/components/marketplace/catalog/PublicListingDetail', () => ({
    PublicListingDetail: ({slug}: { slug: string }) => <div data-testid="listing-detail">{slug}</div>,
}));

vi.mock('@/components/marketplace/catalog/PublicProviderStorefront', () => ({
    PublicProviderStorefront: ({slug}: { slug: string }) => <div data-testid="provider-storefront">{slug}</div>,
}));

vi.mock('@/components/marketing/ContactQuickForm', () => ({
    ContactQuickForm: () => <div data-testid="contact-form"/>,
}));

vi.mock('@/components/marketing/ContactDirectChannels', () => ({
    ContactDirectChannels: () => <div data-testid="contact-channels"/>,
}));

vi.mock('@/components/marketing/AboutPageView', () => ({AboutPageView: () => <div data-testid="about-view"/>}));
vi.mock('@/components/marketing/FaqPageView', () => ({FaqPageView: () => <div data-testid="faq-view"/>}));
vi.mock('@/components/marketing/HowItWorksPageView', () => ({HowItWorksPageView: () => <div data-testid="hiw-view"/>}));
vi.mock('@/components/marketing/PricingPageView', () => ({PricingPageView: () => <div data-testid="pricing-view"/>}));
vi.mock('@/components/marketing/ServicesPageView', () => ({ServicesPageView: () => <div data-testid="services-view"/>}));
vi.mock('@/components/marketing/TermsPageView', () => ({TermsPageView: () => <div data-testid="terms-view"/>}));
vi.mock('@/components/marketing/FlightSimulationPageView', () => ({FlightSimulationPageView: () => <div data-testid="sim-view"/>}));
vi.mock('@/components/marketing/HomeLanding', () => ({
    default: () => <div data-testid="home-landing"/>,
    metadata: {title: 'UAV PAS'},
}));
vi.mock('@/components/shared/PortalErrorView', () => ({
    PortalErrorView: () => <div data-testid="portal-error"/>,
}));
vi.mock('@/components/shared/NotFoundView', () => ({
    NotFoundView: () => <div data-testid="not-found-view"/>,
}));
vi.mock('@/components/shared/PageSkeleton', () => ({
    PageSkeleton: () => <div data-testid="page-skeleton"/>,
}));
vi.mock('@/lib/marketplace-seo', () => ({
    buildPublicServiceMetadata: vi.fn(async (slug: string) => ({title: `Service ${slug}`})),
}));

import {API_ROUTES} from '@/lib/api/routes';
import {GET as pdfProxyGet} from '@/app/api/training-pdf-proxy/route';
import {GET as healthGet} from '@/app/health/route';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import SolutionsPage from '@/app/(public)/solutions/page';
import SolutionDetail, {
    generateMetadata as generateSolutionMetadata,
    generateStaticParams as generateSolutionParams,
} from '@/app/(public)/solutions/[slug]/page';
import ServiceDetail, {
    generateMetadata as generateServiceMetadata,
    generateStaticParams as generateServiceParams,
} from '@/app/(public)/services/[slug]/page';
import CreditsPage from '@/app/(public)/credits/page';
import ContactPage from '@/app/(public)/contact/page';
import ProviderStorefrontPage from '@/app/(public)/providers/[slug]/page';
import AboutPage from '@/app/(public)/about/page';
import FaqPage from '@/app/(public)/faq/page';
import HowItWorksPage from '@/app/(public)/how-it-works/page';
import PricingPage from '@/app/(public)/pricing/page';
import ServicesPage from '@/app/(public)/services/page';
import TermsPage from '@/app/(public)/terms/page';
import PrivacyPage from '@/app/(public)/privacy/page';
import DigitalTwinPage from '@/app/(public)/digital-twin/page';
import PublicHomePage from '@/app/(public)/page';
import PublicLoginPage from '@/app/(public)/login/page';
import PublicRegisterPage from '@/app/(public)/register/page';
import PublicNotFound from '@/app/(public)/not-found';
import PublicError from '@/app/(public)/error';
import RootError from '@/app/error';
import RootNotFound from '@/app/not-found';
import CustomerRootPage from '@/app/(customer)/customer/page';
import CustomerError from '@/app/(customer)/customer/error';
import CustomerLoading from '@/app/(customer)/customer/loading';
import CustomerNotFound from '@/app/(customer)/customer/not-found';
import PortalError from '@/app/(customer)/customer/(portal)/error';
import PortalLoading from '@/app/(customer)/customer/(portal)/loading';
import {services, solutions} from '@/content/marketing/site-content';

beforeEach(() => {
    h.notFound.mockClear();
    h.redirect.mockClear();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('API_ROUTES completeness', () => {
    it('invokes every route builder function across API_ROUTES', () => {
        const walk = (node: unknown) => {
            if (typeof node === 'function') {
                const fn = node as (...args: unknown[]) => string;
                const result = fn('123', 'code', true, 7);
                expect(typeof result).toBe('string');
                expect(result.startsWith('/api/v1/')).toBe(true);
            } else if (typeof node === 'string') {
                expect(node.startsWith('/api/v1/')).toBe(true);
            } else if (node && typeof node === 'object') {
                Object.values(node).forEach(walk);
            }
        };
        walk(API_ROUTES);

        // Also cover non-transfer branch of equipmentMove
        expect(API_ROUTES.inventory.equipmentMove(5, 'transfer', 9)).toBe('/api/v1/inventory/equipment/5/transfer/9');
        expect(API_ROUTES.inventory.equipmentMove(5, 'deploy')).toBe('/api/v1/inventory/equipment/5/deploy');
    });
});

describe('API route handlers & metadata routes', () => {
    it('validates SSRF allowlist and streams Range headers in training-pdf-proxy GET', async () => {
        const makeReq = (rawUrl: string, range?: string) =>
            ({
                nextUrl: new URL(rawUrl),
                headers: new Headers(range ? {range} : {}),
            }) as never;

        // Missing URL
        const rMissing = await pdfProxyGet(makeReq('https://app.local/api/training-pdf-proxy'));
        expect(rMissing.status).toBe(400);

        // Malformed URL
        const rBad = await pdfProxyGet(makeReq('https://app.local/api/training-pdf-proxy?url=not-a-url'));
        expect(rBad.status).toBe(400);

        // Credentials in URL
        const rCreds = await pdfProxyGet(
            makeReq('https://app.local/api/training-pdf-proxy?url=https://user:pass@abc.r2.cloudflarestorage.com/doc.pdf'),
        );
        expect(rCreds.status).toBe(400);

        // Disallowed external host
        const rEvil = await pdfProxyGet(
            makeReq('https://app.local/api/training-pdf-proxy?url=https://evil.example.com/a.pdf'),
        );
        expect(rEvil.status).toBe(400);

        // Allowed Cloudflare R2 URL with Range header
        const fetchMock = vi.fn().mockResolvedValue(
            new Response('PDFDATA', {
                status: 206,
                headers: {
                    'content-type': 'application/pdf',
                    'accept-ranges': 'bytes',
                    'content-length': '7',
                    'content-range': 'bytes 0-6/100',
                },
            }),
        );
        vi.stubGlobal('fetch', fetchMock);

        const r2Res = await pdfProxyGet(
            makeReq(
                'https://app.local/api/training-pdf-proxy?url=https://bucket.r2.cloudflarestorage.com/course.pdf',
                'bytes=0-6',
            ),
        );
        expect(r2Res.status).toBe(206);
        expect(r2Res.headers.get('Content-Range')).toBe('bytes 0-6/100');
        expect(r2Res.headers.get('Content-Length')).toBe('7');

        // Allowed localhost URL without Range header and without upstream Content-Type
        fetchMock.mockResolvedValueOnce(new Response(null, {status: 200}));
        const localRes = await pdfProxyGet(
            makeReq('https://app.local/api/training-pdf-proxy?url=http://127.0.0.1:9000/test.pdf'),
        );
        expect(localRes.status).toBe(200);
        expect(localRes.headers.get('Content-Type')).toBe('application/pdf');
    });

    it('covers health route, robots.ts, and sitemap.ts', () => {
        const healthRes = healthGet();
        expect(healthRes.status).toBe(204);

        const robotsCfg = robots();
        expect(robotsCfg).toBeTruthy();

        const map = sitemap();
        expect(map.length).toBeGreaterThan(10);
    });
});

describe('Public & Customer App Router pages', () => {
    it('renders SolutionsPage and SolutionDetail (available, R&D, metadata, static params, notFound)', async () => {
        render(<SolutionsPage/>);
        expect(screen.getByText(/01 · Giải pháp Vận hành Thương mại/)).toBeTruthy();

        const params = generateSolutionParams();
        expect(params.length).toBeGreaterThanOrEqual(solutions.length);

        const avail = solutions.find(s => s.status === 'AVAILABLE')!;
        const rd = solutions.find(s => s.status !== 'AVAILABLE')!;

        const meta = await generateSolutionMetadata({params: Promise.resolve({slug: avail.slug})});
        expect(String(meta.title)).toContain(avail.title);

        await expect(
            generateSolutionMetadata({params: Promise.resolve({slug: 'nonexistent-slug'})}),
        ).rejects.toThrow('NEXT_NOT_FOUND');

        const availEl = await SolutionDetail({params: Promise.resolve({slug: avail.slug})});
        render(availEl);
        const rdEl = await SolutionDetail({params: Promise.resolve({slug: rd.slug})});
        render(rdEl);
        expect(screen.getByText(/Mô-đun công nghệ R&D/)).toBeTruthy();

        await expect(
            SolutionDetail({params: Promise.resolve({slug: 'nonexistent-slug'})}),
        ).rejects.toThrow('NEXT_NOT_FOUND');
    });

    it('renders ServiceDetail (known service & listing fallback), CreditsPage, ContactPage, ProviderStorefrontPage and thin public/customer pages', async () => {
        expect(generateServiceParams().length).toBe(services.length);
        await generateServiceMetadata({params: Promise.resolve({slug: services[0].slug})});

        const svcEl = await ServiceDetail({params: Promise.resolve({slug: services[0].slug})});
        render(svcEl);
        expect(screen.getByText(services[0].title)).toBeTruthy();

        const fallbackEl = await ServiceDetail({params: Promise.resolve({slug: 'custom-marketplace-listing'})});
        render(fallbackEl);
        expect(screen.getByTestId('listing-detail').textContent).toBe('custom-marketplace-listing');

        const providerEl = await ProviderStorefrontPage({params: Promise.resolve({slug: 'sky-partner'})});
        render(providerEl);
        expect(screen.getByTestId('provider-storefront').textContent).toBe('sky-partner');

        render(
            <div>
                <CreditsPage/>
                <ContactPage/>
                <AboutPage/>
                <FaqPage/>
                <HowItWorksPage/>
                <PricingPage/>
                <ServicesPage/>
                <TermsPage/>
                <PrivacyPage/>
                <DigitalTwinPage/>
                <PublicHomePage/>
                <PublicNotFound/>
                <PublicError error={new Error('pub')} reset={vi.fn()}/>
                <RootError error={new Error('root')} reset={vi.fn()}/>
                <RootNotFound/>
                <CustomerError error={new Error('cust')} reset={vi.fn()}/>
                <CustomerLoading/>
                <CustomerNotFound/>
                <PortalError error={new Error('portal')} reset={vi.fn()}/>
                <PortalLoading/>
            </div>,
        );

        expect(() => PublicLoginPage()).toThrow('NEXT_REDIRECT');
        expect(() => PublicRegisterPage()).toThrow('NEXT_REDIRECT');
        expect(() => CustomerRootPage()).toThrow('NEXT_REDIRECT');
    });
});
