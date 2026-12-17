// @vitest-environment jsdom
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const h = vi.hoisted(() => ({
    pdfMode: 'ok' as 'ok' | 'failFirst' | 'failAll' | 'pageRenderError',
    pdfNumPages: 4,
    savedSites: [] as Record<string, unknown>[],
    createSiteMutate: vi.fn(async (input: { name: string }) => ({id: 99, name: input.name})),
    deleteSiteMutate: vi.fn(async () => undefined),
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'vi',
        t: (key: string, params?: Record<string, unknown>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
        formatNumber: (n: number) => String(n),
    }),
}));

vi.mock('@/hooks/useCustomerMissions', () => ({
    useSavedFlightSites: () => ({data: h.savedSites, isLoading: false}),
    useMissionActions: () => ({
        createSite: {isPending: false, mutateAsync: h.createSiteMutate},
        deleteSite: {isPending: false, mutateAsync: h.deleteSiteMutate},
    }),
}));

vi.mock('@/components/training/player/training-pdf-helpers', async importOriginal => {
    const actual = await importOriginal<typeof import('@/components/training/player/training-pdf-helpers')>();
    let attempt = 0;
    return {
        ...actual,
        loadPdfjs: vi.fn(async () => ({
            getDocument: ({url}: { url: string }) => {
                attempt += 1;
                if (h.pdfMode === 'failAll' || (h.pdfMode === 'failFirst' && attempt === 1 && url.includes('training-pdf-proxy'))) {
                    return {
                        destroy: vi.fn(async () => undefined),
                        promise: Promise.reject(new Error('load failed')),
                    };
                }
                const doc = {
                    numPages: h.pdfNumPages,
                    getPage: vi.fn(async () => ({
                        getViewport: ({scale}: { scale: number }) => ({width: 600 * scale, height: 800 * scale}),
                        render: () => ({
                            cancel: vi.fn(),
                            promise: h.pdfMode === 'pageRenderError'
                                ? Promise.reject(new Error('render error'))
                                : Promise.resolve(),
                        }),
                    })),
                };
                return {
                    destroy: vi.fn(async () => undefined),
                    promise: Promise.resolve(doc),
                };
            },
        })),
    };
});

import {PdfPageViewer} from '@/components/training/player/TrainingPdfViewer';
import {FlightSpecFields} from '@/components/mission/customer/FlightSpecFields';
import {applySavedSiteToForm, SavedFlightSitesBar} from '@/components/mission/customer/SavedFlightSitesBar';
import {ProviderRfqSection} from '@/components/marketplace/provider/ProviderRfqSection';
import {ProviderListingForm} from '@/components/marketplace/provider/ProviderListingForm';
import {defaultFlightPlan, type FlightPlanInput} from '@/types/flight-plan.types';
import {initialListingForm} from '@/forms/marketplace-forms';

beforeEach(() => {
    h.pdfMode = 'ok';
    h.pdfNumPages = 4;
    h.savedSites = [];
    h.createSiteMutate.mockReset().mockImplementation(async (input: { name: string }) => ({id: 99, name: input.name}));
    h.deleteSiteMutate.mockReset().mockResolvedValue(undefined);
    Element.prototype.scrollTo = vi.fn();
    Element.prototype.scrollIntoView = vi.fn();

    // Stub 2D canvas context so offscreen PDF rendering & thumbnail strip draw cleanly
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
        drawImage: vi.fn(),
        clearRect: vi.fn(),
    } as unknown as CanvasRenderingContext2D);

    vi.stubGlobal(
        'ResizeObserver',
        class {
            cb: ResizeObserverCallback;
            constructor(cb: ResizeObserverCallback) {
                this.cb = cb;
            }
            observe(target: Element) {
                this.cb(
                    [{target, contentRect: {width: 960, height: 700} as DOMRectReadOnly} as ResizeObserverEntry],
                    this as unknown as ResizeObserver,
                );
            }
            disconnect() {}
            unobserve() {}
        },
    );

    vi.stubGlobal(
        'IntersectionObserver',
        class {
            cb: IntersectionObserverCallback;
            constructor(cb: IntersectionObserverCallback) {
                this.cb = cb;
            }
            observe(target: Element) {
                this.cb(
                    [{target, isIntersecting: true} as IntersectionObserverEntry],
                    this as unknown as IntersectionObserver,
                );
            }
            disconnect() {}
            unobserve() {}
        },
    );
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('PdfPageViewer & TrainingPdfToolbar & ThumbnailStrip', () => {
    it('loads 4-page PDF in 2-page book mode, navigates via buttons/keys/jump/thumbnails, zooms, toggles book mode & fullscreen', async () => {
        const onReachedEnd = vi.fn();
        const requestFullscreen = vi.fn().mockResolvedValue(undefined);
        const exitFullscreen = vi.fn().mockResolvedValue(undefined);
        HTMLElement.prototype.requestFullscreen = requestFullscreen;
        Object.defineProperty(document, 'exitFullscreen', {configurable: true, value: exitFullscreen});

        render(
            <PdfPageViewer
                url="https://bucket.r2.cloudflarestorage.com/sop.pdf"
                title="SOP Manual"
                storageKey="pdf-test-1"
                completed={false}
                onReachedEnd={onReachedEnd}
                fallback={<div data-testid="pdf-fallback">Fallback</div>}
            />,
        );

        await waitFor(() => {
            expect(screen.getByText('Trang 1')).toBeTruthy();
        });

        const region = screen.getByRole('region', {name: /SOP Manual/});
        // Keyboard navigation: ArrowRight -> End (reaches end!) -> ArrowLeft -> Home -> + -> - -> ignored key
        fireEvent.keyDown(region, {key: 'ArrowRight'});
        fireEvent.keyDown(region, {key: 'End'});
        await waitFor(() => expect(onReachedEnd).toHaveBeenCalled());
        fireEvent.keyDown(region, {key: 'ArrowLeft'});
        fireEvent.keyDown(region, {key: 'Home'});
        fireEvent.keyDown(region, {key: '+'});
        fireEvent.keyDown(region, {key: '-'});
        fireEvent.keyDown(region, {key: 'a'});

        // Book-edge next/prev buttons
        fireEvent.click(screen.getByRole('button', {name: 'Lật trang sau'}));
        fireEvent.click(screen.getByRole('button', {name: 'Lật trang trước'}));

        // Toolbar buttons: open thumbnails, toggle book mode (2-page -> 1-page -> 2-page), zoom, fullscreen
        const toolbarButtons = screen.getAllByRole('button');
        for (const btn of toolbarButtons) {
            const label = btn.getAttribute('aria-label') || btn.getAttribute('title') || '';
            if (/mục lục|thu nhỏ|thumbnail/i.test(label)) {
                fireEvent.click(btn);
            }
            if (/chế độ|1 trang|2 trang|sách/i.test(label)) {
                fireEvent.click(btn);
            }
            if (/phóng to|thu nhỏ|toàn màn hình/i.test(label)) {
                fireEvent.click(btn);
            }
        }

        // Page number input jump
        const pageInput = document.querySelector('input[inputmode="numeric"]') as HTMLInputElement | null;
        if (pageInput) {
            fireEvent.change(pageInput, {target: {value: '3'}});
            fireEvent.keyDown(pageInput, {key: 'Enter'});
            fireEvent.blur(pageInput);
        }

        // Fullscreenchange event
        act(() => {
            document.dispatchEvent(new Event('fullscreenchange'));
        });
    });

    it('renders fallback on load failure and alert on page render error', async () => {
        h.pdfMode = 'failAll';
        const {unmount} = render(
            <PdfPageViewer
                url="https://example.com/broken.pdf"
                title="Broken PDF"
                storageKey="pdf-test-fail"
                completed
                fallback={<div data-testid="pdf-fallback">Fallback UI</div>}
            />,
        );
        await waitFor(() => {
            expect(screen.getByTestId('pdf-fallback')).toBeTruthy();
        });
        unmount();

        h.pdfMode = 'pageRenderError';
        render(
            <PdfPageViewer
                url="https://example.com/render-err.pdf"
                title="Render Error PDF"
                storageKey="pdf-test-rerr"
                completed
                fallback={<div>Fallback</div>}
            />,
        );
        await waitFor(() => {
            expect(screen.getByRole('alert')).toBeTruthy();
        });
    });
});

describe('FlightSpecFields & SavedFlightSitesBar', () => {
    it('exercises FlightSpecFields altitude presets, keyboard arrows, custom altitude input/blur clamping, GSD, overlaps, sensors and obstacles', () => {
        let current: FlightPlanInput = defaultFlightPlan();
        const onChange = vi.fn((next: FlightPlanInput) => {
            current = next;
        });

        const {rerender} = render(<FlightSpecFields plan={current} onChange={onChange}/>);

        // Radiogroup keyboard navigation
        const radiogroup = screen.getByRole('radiogroup');
        fireEvent.keyDown(radiogroup, {key: 'ArrowRight'});
        fireEvent.keyDown(radiogroup, {key: 'ArrowLeft'});
        fireEvent.keyDown(radiogroup, {key: 'Enter'});

        // Click altitude preset
        const radios = screen.getAllByRole('radio');
        fireEvent.click(radios[1]);

        // Custom altitude input: valid, empty, out of range + blur clamp
        const customAlt = screen.getByLabelText('flightSpec.customAltitude');
        fireEvent.change(customAlt, {target: {value: '150'}});
        fireEvent.change(customAlt, {target: {value: ''}});
        fireEvent.blur(customAlt);
        fireEvent.change(customAlt, {target: {value: '999'}});
        fireEvent.blur(customAlt);

        // External altitude prop sync
        rerender(<FlightSpecFields plan={{...current, altitudeAglMeters: 120}} onChange={onChange}/>);

        // GSD select, range sliders, sensor checkboxes, obstacles textarea
        fireEvent.change(screen.getByLabelText(/flightSpec\.gsd/), {target: {value: '5'}});
        fireEvent.change(screen.getByLabelText(/flightSpec\.forwardOverlap/), {target: {value: '85'}});
        fireEvent.change(screen.getByLabelText(/flightSpec\.sideOverlap/), {target: {value: '75'}});

        const checkboxes = screen.getAllByRole('checkbox');
        checkboxes.forEach(cb => fireEvent.click(cb));

        const textarea = document.querySelector('textarea');
        if (textarea) {
            fireEvent.change(textarea, {target: {value: 'High-voltage power lines nearby'}});
        }
        expect(onChange).toHaveBeenCalled();
    });

    it('exercises SavedFlightSitesBar missing coords, save current, apply site, delete confirm, and error handling', async () => {
        const onApply = vi.fn();
        h.savedSites = [
            {
                id: 1,
                name: 'Nhà máy điện mặt trời A',
                locationName: 'Ninh Thuận',
                latitude: 11.56,
                longitude: 108.98,
                defaultMissionType: 'SURVEY',
                flightPlan: defaultFlightPlan(),
            },
        ];

        // First without coords -> error feedback
        const {rerender} = render(
            <SavedFlightSitesBar
                form={{title: 'Test', missionType: 'SURVEY', locationName: ''} as never}
                onApply={onApply}
            />,
        );
        fireEvent.click(screen.getByRole('button', {name: 'capabilities.flightSites.saveCurrent'}));
        expect(screen.getByRole('alert')).toBeTruthy();

        // With coords -> open save drawer, type name, save
        rerender(
            <SavedFlightSitesBar
                form={{
                    title: 'Survey A',
                    missionType: 'SURVEY',
                    locationName: 'HCMC Site',
                    latitude: 10.77,
                    longitude: 106.66,
                    notes: 'Check wind',
                } as never}
                onApply={onApply}
            />,
        );
        fireEvent.click(screen.getByRole('button', {name: 'capabilities.flightSites.saveCurrent'}));
        const nameInput = screen.getByLabelText(/capabilities\.flightSites\.nameLabel/);
        fireEvent.change(nameInput, {target: {value: 'My Preset Site'}});
        fireEvent.click(screen.getByRole('button', {name: 'capabilities.flightSites.saveConfirm'}));
        await waitFor(() => expect(h.createSiteMutate).toHaveBeenCalled());

        // Apply saved site
        fireEvent.click(screen.getByRole('button', {name: 'capabilities.flightSites.apply'}));
        expect(onApply).toHaveBeenCalled();

        // Delete saved site -> confirm dialog -> delete succeeds
        const deleteBtn = screen.getByRole('button', {name: /capabilities\.flightSites\.deleteConfirm/});
        fireEvent.click(deleteBtn);
        const confirmBtn = screen.getByRole('button', {name: 'capabilities.flightSites.deleteConfirm'});
        fireEvent.click(confirmBtn);
        await waitFor(() => expect(h.deleteSiteMutate).toHaveBeenCalledWith(1));

        // Error branch on save
        h.createSiteMutate.mockRejectedValueOnce(new Error('Save failed'));
        fireEvent.click(screen.getByRole('button', {name: 'capabilities.flightSites.saveCurrent'}));
        fireEvent.change(screen.getByLabelText(/capabilities\.flightSites\.nameLabel/), {target: {value: 'Fail Site'}});
        fireEvent.click(screen.getByRole('button', {name: 'capabilities.flightSites.saveConfirm'}));
        await waitFor(() => expect(screen.getByText('Save failed')).toBeTruthy());

        // Also test applySavedSiteToForm helper with & without stored flightPlan
        const applied1 = applySavedSiteToForm(
            {title: 'T', missionType: 'SURVEY', locationName: '', notes: ''} as never,
            h.savedSites[0] as never,
        );
        expect(applied1.nextForm.locationName).toBe('Ninh Thuận');
        const applied2 = applySavedSiteToForm(
            {title: 'T', missionType: 'SURVEY', locationName: '', notes: 'Keep me'} as never,
            {id: 2, name: 'Plain', locationName: 'HN', defaultMissionType: 'INSPECTION'} as never,
        );
        expect(applied2.nextForm.notes).toBe('Keep me');
    });
});

describe('ProviderRfqSection & ProviderListingForm', () => {
    it('exercises ProviderRfqSection empty, disabled banner, bid form open/edit/submit/error and myBids list', async () => {
        const onSubmitBid = vi.fn().mockResolvedValue({});
        const onError = vi.fn();

        const {rerender} = render(
            <ProviderRfqSection
                rfqEnabled={false}
                rfqs={[]}
                myBids={[]}
                isSubmitting={false}
                onSubmitBid={onSubmitBid}
                onError={onError}
            />,
        );
        expect(screen.getByText(/tạm đóng/)).toBeTruthy();

        rerender(
            <ProviderRfqSection
                rfqEnabled
                rfqs={[
                    {
                        id: 10,
                        code: 'MSN-010',
                        missionType: 'SURVEY',
                        title: 'Khảo sát mỏ đá',
                        locationName: 'Đồng Nai',
                        startTime: '2026-07-01T08:00:00Z',
                        description: 'Cần LiDAR mật độ cao',
                    } as never,
                ]}
                myBids={[
                    {
                        id: 5,
                        missionCode: 'MSN-009',
                        missionTitle: 'Đo vẽ cảng',
                        proposalNote: 'Sử dụng M350 RTK',
                        proposedPriceVnd: 12000000,
                        status: 'PENDING',
                    } as never,
                ]}
                isSubmitting={false}
                onSubmitBid={onSubmitBid}
                onError={onError}
            />,
        );

        expect(screen.getByText(/Phương án bạn đã gửi/)).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: /Gửi phương án thực hiện/}));

        const inputs = document.querySelectorAll('form input');
        fireEvent.change(inputs[0], {target: {value: '9500000'}});
        fireEvent.change(inputs[1], {target: {value: '36'}});
        fireEvent.change(inputs[2], {target: {value: 'Matrice 350'}});
        fireEvent.change(inputs[3], {target: {value: 'GSD 2cm, bàn giao GeoTIFF'}});

        fireEvent.submit(inputs[0].closest('form')!);
        await waitFor(() => expect(onSubmitBid).toHaveBeenCalledWith(10, expect.any(Object)));

        // Error branch
        onSubmitBid.mockRejectedValueOnce(new Error('Bid rejected'));
        fireEvent.click(screen.getByRole('button', {name: /Gửi phương án thực hiện/}));
        const form2 = document.querySelector('form')!;
        fireEvent.submit(form2);
        await waitFor(() => expect(onError).toHaveBeenCalledWith('Bid rejected'));

        // Cancel button
        fireEvent.click(screen.getByRole('button', {name: 'Huỷ'}));
    });

    it('exercises every input, select, textarea, draft save, submit and close in ProviderListingForm', async () => {
        let state = initialListingForm('TP. Hồ Chí Minh', 80);
        const setForm = vi.fn((updater: unknown) => {
            if (typeof updater === 'function') {
                state = (updater as (prev: typeof state) => typeof state)(state);
            }
        });
        const onSave = vi.fn();
        const onClose = vi.fn();
        const onUploadCover = vi.fn().mockResolvedValue({mediaId: 77, url: '/api/v1/public/marketplace/covers/77'});

        const {container} = render(
            <ProviderListingForm
                editingId="new"
                form={state}
                setForm={setForm as never}
                defaultServiceRadiusKm={80}
                isSaving={false}
                onUploadCover={onUploadCover}
                onSave={onSave}
                onClose={onClose}
            />,
        );

        container.querySelectorAll('input').forEach((el, idx) => {
            if (el.type === 'file') {
                const img = new File(['abc'], 'cover.jpg', {type: 'image/jpeg'});
                fireEvent.change(el, {target: {files: [img]}});
                return;
            }
            fireEvent.change(el, {target: {value: el.type === 'number' ? String(100 + idx) : `val-${idx}`}});
        });
        await waitFor(() => expect(onUploadCover).toHaveBeenCalledTimes(1));
        expect(state.coverImageUrl).toBe('/api/v1/public/marketplace/covers/77');
        container.querySelectorAll('select').forEach(el => {
            const opt = el.querySelectorAll('option')[0];
            if (opt) fireEvent.change(el, {target: {value: opt.value}});
        });
        const textarea = container.querySelector('textarea');
        if (textarea) fireEvent.change(textarea, {target: {value: 'Full technical workflow'}});

        fireEvent.click(screen.getByRole('button', {name: 'Lưu nháp'}));
        expect(onSave).toHaveBeenCalledWith(false);

        fireEvent.submit(container.querySelector('form')!);
        expect(onSave).toHaveBeenCalledWith(true);

        fireEvent.click(screen.getByRole('button', {name: 'Đóng'}));
        expect(onClose).toHaveBeenCalled();
    });
});
