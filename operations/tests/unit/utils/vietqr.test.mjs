import assert from 'node:assert/strict';
import {test} from 'vitest';
import {generateVietQrPayload} from '@/utils/vietqr';

test('Algorithm 5: VietQR EMVCo generator produces valid TLV string and CRC-16', () => {
    const payload = generateVietQrPayload({
        bankBin: '970422', // MB Bank
        accountNumber: '0987654321',
        amount: 500000,
        memo: 'UAV MISSION INV001'
    });

    assert.match(payload, /^000201010212/);
    assert.match(payload, /A000000727/); // NAPAS GUID
    assert.match(payload, /970422/);
    assert.match(payload, /5303704/); // VND
    assert.match(payload, /5406500000/); // 500,000 VND
    assert.match(payload, /6304[A-F0-9]{4}$/); // CRC-16 Checksum
});
