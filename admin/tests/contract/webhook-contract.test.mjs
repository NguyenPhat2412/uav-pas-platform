import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';

const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

test('page has real error and empty states without fabricated success rows', () => {
    const page = read('src/components/webhook/AdminWebhooksPanel.tsx');
    assert.doesNotMatch(page, /DEFAULT_WEBHOOKS|INITIAL_LOGS|Math.random|setTimeout|catch\(\(\) => \{\}\)/);
    assert.match(page, /role="alert"/);
    assert.match(page, /Chưa cấu hình/);
    assert.match(page, /deliveryStatus/);
});

test('retained cancelled delivery is labelled as removed destination, not success', () => {
    const page = read('src/components/webhook/AdminWebhooksPanel.tsx');
    const mapper = page.slice(page.indexOf('const statusLabel'), page.indexOf('function WebhooksContent'));
    const statusLabel = new Function(`${stripTypeScriptTypes(mapper)}; return statusLabel;`)();
    assert.equal(statusLabel('CANCELLED'), 'Đã hủy — đích nhận đã xóa');
    assert.equal(statusLabel('FAILED'), 'Gửi thất bại');
    assert.equal(statusLabel('DELIVERED'), 'Đã nhận HTTP 2xx');
});
