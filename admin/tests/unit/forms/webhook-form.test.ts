import {describe, expect, it} from 'vitest';
import {
    WEBHOOK_EVENTS,
    canSubmitWebhookSubscription,
    createWebhookSubscriptionDraft,
    generateWebhookSecret,
    toWebhookSubscriptionPayload,
    webhookFieldErrors,
} from '@/forms/webhook-form';

describe('forms/webhook-form', () => {
    it('generates 48-hex-char cryptographic secrets and validates/normalizes subscription payloads', () => {
        expect(WEBHOOK_EVENTS).toContain('WEBHOOK_TEST');
        const secret = generateWebhookSecret();
        expect(secret).toMatch(/^[0-9a-f]{48}$/);

        const draft = createWebhookSubscriptionDraft(secret);
        expect(draft).toMatchObject({name: '', targetUrl: 'https://', secretKey: secret, events: ['SAR_EMERGENCY_TRIGGERED']});
        expect(canSubmitWebhookSubscription(draft)).toBe(false);

        const ready = {
            name: '  Billing Webhook  ',
            targetUrl: '  https://erp.example.com/hook  ',
            secretKey: `  ${secret}  `,
            events: ['INVOICE_ISSUED', 'PAYMENT_COMPLETED'],
        };
        expect(canSubmitWebhookSubscription(ready)).toBe(true);
        expect(canSubmitWebhookSubscription({...ready, events: []})).toBe(false);

        expect(toWebhookSubscriptionPayload(ready)).toEqual({
            name: 'Billing Webhook',
            targetUrl: 'https://erp.example.com/hook',
            secretKey: secret,
            eventsSubscribed: 'INVOICE_ISSUED,PAYMENT_COMPLETED',
        });

        expect(webhookFieldErrors({fields: {targetUrl: 'Phải là HTTPS công khai'}})).toEqual({
            targetUrl: 'Phải là HTTPS công khai',
        });
        expect(webhookFieldErrors(null)).toBeNull();
    });
});
