import assert from 'node:assert/strict';
import {test} from 'vitest';
import * as receiptHelper from '@/utils/receipt-download';

test('receipt download helper builds safe filenames and triggers temporary anchor download + URL revocation', () => {
    assert.equal(receiptHelper.receiptFilename('INV-2026-0042'), 'invoice-INV-2026-0042.pdf');
    assert.equal(receiptHelper.receiptFilename('  INV / 2026 #01 '), 'invoice-INV-2026-01.pdf');
    assert.equal(receiptHelper.receiptFilename('   '), 'invoice-receipt.pdf');

    const originalDocument = globalThis.document;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;

    const createdBlobs = [];
    const revokedUrls = [];
    const appendedNodes = [];
    let clickedAnchor = null;
    let removed = false;

    URL.createObjectURL = blob => {
        createdBlobs.push(blob);
        return 'blob:https://uav.example.test/receipt-42';
    };
    URL.revokeObjectURL = url => {
        revokedUrls.push(url);
    };
    globalThis.document = {
        createElement: tag => {
            assert.equal(tag, 'a');
            return {
                href: '',
                download: '',
                rel: '',
                click() {
                    clickedAnchor = {href: this.href, download: this.download, rel: this.rel};
                },
                remove() {
                    removed = true;
                },
            };
        },
        body: {
            appendChild: node => appendedNodes.push(node),
        },
    };

    try {
        const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
        receiptHelper.triggerReceiptDownload(new Blob([pdfBytes]), 'INV-2026-0042', 0);

        assert.equal(createdBlobs.length, 1);
        assert.equal(createdBlobs[0].type, 'application/pdf');
        assert.equal(appendedNodes.length, 1);
        assert.deepEqual(clickedAnchor, {
            href: 'blob:https://uav.example.test/receipt-42',
            download: 'invoice-INV-2026-0042.pdf',
            rel: 'noopener',
        });
        assert.equal(removed, true);
        assert.deepEqual(revokedUrls, ['blob:https://uav.example.test/receipt-42']);
    } finally {
        globalThis.document = originalDocument;
        URL.createObjectURL = originalCreateObjectURL;
        URL.revokeObjectURL = originalRevokeObjectURL;
    }
});
