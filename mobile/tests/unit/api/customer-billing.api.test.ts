import {afterEach, describe, expect, test, vi} from 'vitest';
import {bankTransferService, customerBillingService} from '@/api/customer-billing.api';
import {ApiError} from '@/lib/api/client';

vi.mock('react-native', () => ({Platform: {OS: 'ios'}}));
vi.mock('expo-secure-store', () => ({
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 2,
    getItemAsync: vi.fn(async () => null),
    setItemAsync: vi.fn(async () => undefined),
    deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: vi.fn(async () => null),
        setItem: vi.fn(async () => undefined),
        removeItem: vi.fn(async () => undefined),
    },
}));


describe('customerBillingService & bankTransferService', () => {
    afterEach(() => vi.unstubAllGlobals());

    test('calls billing quota, plans, paginated invoices, cancel, receiptDataUri, and sendInvoiceEmail', async () => {
        const pdfBytes = new Uint8Array([37, 80, 68, 70]);
        const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
            if (url.endsWith('/receipt')) {
                return new Response(pdfBytes, {status: 200, headers: {'content-type': 'application/pdf'}});
            }
            return new Response(JSON.stringify({ok: true}), {status: 200, headers: {'content-type': 'application/json'}});
        });
        vi.stubGlobal('fetch', fetchMock);

        await customerBillingService.quota();
        await customerBillingService.plans();
        await customerBillingService.invoices(2);
        await customerBillingService.cancel(77, 'Changed plan');
        const uri = await customerBillingService.receiptDataUri(77);
        await customerBillingService.sendInvoiceEmail(77);

        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/billing\/quota$/);
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/billing\/plans$/);
        expect(fetchMock.mock.calls[2]?.[0]).toContain('/api/v1/billing/invoices?page=2&size=20');
        expect(fetchMock.mock.calls[3]?.[0]).toMatch(/\/api\/v1\/billing\/invoices\/77\/cancel$/);
        expect(JSON.parse(String((fetchMock.mock.calls[3]?.[1] as RequestInit).body))).toEqual({reason: 'Changed plan'});
        expect(uri).toBe('data:application/pdf;base64,JVBERg==');
        expect(fetchMock.mock.calls[5]?.[0]).toMatch(/\/api\/v1\/billing\/invoices\/77\/send-email$/);
    });

    test('calls VietQR bank transfer status, instructions, and subscribe (handles 204 free plan)', async () => {
        const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()
            .mockResolvedValueOnce(new Response(JSON.stringify({configured: true}), {status: 200, headers: {'content-type': 'application/json'}}))
            .mockResolvedValueOnce(new Response(JSON.stringify({accountNo: '1234'}), {status: 200, headers: {'content-type': 'application/json'}}))
            .mockResolvedValueOnce(new Response(null, {status: 204}));
        vi.stubGlobal('fetch', fetchMock);

        await bankTransferService.status();
        await bankTransferService.instructions(88);
        const freePlanResult = await bankTransferService.subscribe('FREE');

        expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/billing\/bank-transfer$/);
        expect(fetchMock.mock.calls[1]?.[0]).toMatch(/\/api\/v1\/billing\/invoices\/88\/bank-transfer$/);
        expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/v1\/billing\/subscriptions$/);
        expect(JSON.parse(String((fetchMock.mock.calls[2]?.[1] as RequestInit).body))).toEqual({planCode: 'FREE'});
        expect(freePlanResult).toBeUndefined();
    });

    test('surfaces 409 ApiError when cancelling a paid invoice', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({message: 'Invoice already paid'}), {status: 409, headers: {'content-type': 'application/json'}})));
        await expect(customerBillingService.cancel(12)).rejects.toSatisfy(
            (err: unknown) => err instanceof ApiError && err.status === 409,
        );
    });
});
