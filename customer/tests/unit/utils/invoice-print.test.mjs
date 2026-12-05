import assert from 'node:assert/strict';
import {test} from 'vitest';
import {estimateBookingSubtotal, formatVndCompact} from '@/forms/marketplace-forms';
import {buildInvoiceSupportPrompt, printInvoice} from '@/utils/invoice-print';
import {calculateCrc16Ccitt, generateVietQrPayload} from '@/utils/vietqr';

test('Billing checkout calculates booking subtotal, formats VND, builds VietQR payload and renders VAT invoice safely', () => {
    const originalWindow = globalThis.window;
    try {
        assert.equal(estimateBookingSubtotal(1_500_000, 3, 1), 4_500_000);
        assert.equal(estimateBookingSubtotal(1_500_000, 0.2, 2), 3_000_000);
        assert.equal(estimateBookingSubtotal(1_500_000, Number.NaN, 1), 1_500_000);
        assert.equal(estimateBookingSubtotal(1_000_001, 0.5, 0.5), 500_001);

        assert.equal(formatVndCompact(null), 'Liên hệ');
        assert.equal(formatVndCompact(undefined), 'Liên hệ');
        assert.equal(formatVndCompact(Number.NaN), 'Liên hệ');
        assert.match(formatVndCompact(2_750_000), /2[.,]750[.,]000 ₫/);

        const qr = generateVietQrPayload({
            bankBin: '970436',
            accountNumber: '0123456789',
            amount: 2_750_000.4,
            memo: 'INV-2026#001 <test> extra long memo text',
        });
        assert.ok(qr.includes('5303704'), 'Currency must be VND (704)');
        assert.ok(qr.includes('54072750000'), 'Amount tag 54 must encode rounded integer VND');
        assert.equal(qr.slice(-4), calculateCrc16Ccitt(qr.slice(0, -4)), 'CRC-16/CCITT checksum must match payload');

        const promptConfigured = buildInvoiceSupportPrompt('INV-100', '1.100.000 ₫', true);
        assert.match(promptConfigured, /INV-100/);
        assert.match(promptConfigured, /1\.100\.000 ₫/);
        const promptUnconfigured = buildInvoiceSupportPrompt('INV-100', '1.100.000 ₫', false);
        assert.match(promptUnconfigured, /hướng dẫn chuyển khoản/);

        let writtenHtml = '';
        let closed = false;
        let blockedCount = 0;
        globalThis.window = {open: () => null};
        const sampleInvoice = {
            invoiceCode: 'INV-2026-009',
            status: 'PENDING',
            issuedAt: '2026-05-01T00:00:00Z',
            dueDate: '2026-05-08T00:00:00Z',
            itemName: 'Gói <Pro> & "Survey"',
            subtotal: 1_000_000,
            vat: 100_000,
            vatRate: 0.1,
            total: 1_100_000,
            bankBin: '970436',
            bankName: 'Vietcombank',
            accountName: 'UAV PAS',
            accountNumber: '0123456789',
            transferContent: 'UAVPAS INV009',
            qrPayload: qr,
        };
        const labels = {
            title: 'Hóa đơn',
            issued: 'Ngày phát hành',
            due: 'Hạn thanh toán',
            item: 'Dịch vụ',
            serviceFee: 'Tạm tính',
            vat: 'VAT (10%)',
            total: 'Tổng cộng',
            bank: 'Ngân hàng',
            accountName: 'Chủ tài khoản',
            accountNumber: 'Số tài khoản',
            content: 'Nội dung',
        };

        printInvoice(sampleInvoice, labels, n => `${n} VND`, v => v ?? '—', () => blockedCount++);
        assert.equal(blockedCount, 1);

        globalThis.window = {
            open: () => ({
                document: {
                    write: html => {
                        writtenHtml += html;
                    },
                    close: () => {
                        closed = true;
                    },
                },
            }),
        };
        printInvoice(sampleInvoice, labels, n => `${n} VND`, v => v ?? '—');
        assert.equal(closed, true);
        assert.ok(writtenHtml.includes('1000000 VND'));
        assert.ok(writtenHtml.includes('100000 VND'));
        assert.ok(writtenHtml.includes('1100000 VND'));
        assert.ok(writtenHtml.includes('Gói &lt;Pro&gt; &amp; &quot;Survey&quot;'), 'HTML special characters must be escaped');
    } finally {
        globalThis.window = originalWindow;
    }
});
