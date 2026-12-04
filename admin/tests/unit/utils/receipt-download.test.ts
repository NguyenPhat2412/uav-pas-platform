// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from 'vitest';
import {receiptFilename, triggerReceiptDownload} from '@/utils/receipt-download';

describe('utils/receipt-download', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('sanitizes invoice codes into safe PDF filenames', () => {
        expect(receiptFilename(' INV-2026/001 ')).toBe('invoice-INV-2026-001.pdf');
        expect(receiptFilename('   ')).toBe('invoice-receipt.pdf');
    });

    it('creates object URL, triggers anchor click download, removes anchor, and revokes URL immediately or after delay', () => {
        vi.useFakeTimers();
        const createObjectURL = vi.fn(() => 'blob:receipt-1');
        const revokeObjectURL = vi.fn();
        Object.defineProperty(URL, 'createObjectURL', {value: createObjectURL, configurable: true});
        Object.defineProperty(URL, 'revokeObjectURL', {value: revokeObjectURL, configurable: true});

        const clicks: string[] = [];
        const origCreate = document.createElement.bind(document);
        vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
            const el = origCreate(tag);
            if (tag === 'a') {
                el.click = () => clicks.push((el as HTMLAnchorElement).download);
            }
            return el;
        }) as typeof document.createElement);

        triggerReceiptDownload(new Blob(['%PDF'], {type: 'text/plain'}), 'INV/99', 0);
        expect(clicks).toEqual(['invoice-INV-99.pdf']);
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:receipt-1');
        expect(document.body.querySelectorAll('a')).toHaveLength(0);

        triggerReceiptDownload(new Blob(['%PDF'], {type: 'application/pdf'}), 'INV-100', 100);
        expect(revokeObjectURL).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(100);
        expect(revokeObjectURL).toHaveBeenCalledTimes(2);
    });
});
