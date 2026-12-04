import {describe, expect, it} from 'vitest';
import {
    aiRouterDraftFromSettings,
    aiRouterFieldErrors,
    canSubmitAiRouterSettings,
    resolveAiRouterErrorCode,
    toAiRouterSettingsPayload,
} from '@/forms/assistant-settings-form';

describe('forms/assistant-settings-form', () => {
    it('hydrates draft without exposing stored apiKey and enforces required fields', () => {
        const draft = aiRouterDraftFromSettings({
            baseUrl: 'https://router.example.com/v1',
            mode1Label: 'Fast',
            mode1Model: 'gpt-4o-mini',
            mode2Label: 'Deep',
            mode2Model: null,
            systemPrompt: null,
            enabled: true,
        } as never);

        expect(draft.apiKey).toBe('');
        expect(draft.mode2Model).toBe('');
        expect(canSubmitAiRouterSettings(draft)).toBe(true);
        expect(canSubmitAiRouterSettings({...draft, baseUrl: '  '})).toBe(false);
        expect(canSubmitAiRouterSettings({...draft, mode1Label: ''})).toBe(false);
    });

    it('builds settings payload, clears cipher on disconnectKey, and rejects invalid expectedVersion', () => {
        const draft = {
            baseUrl: '  https://router.example.com/v1  ',
            apiKey: '  sk-secret  ',
            mode1Label: ' Fast ',
            mode1Model: '  ',
            mode2Label: ' Deep ',
            mode2Model: ' claude-sonnet ',
            systemPrompt: '  ',
            enabled: true,
        };

        expect(toAiRouterSettingsPayload(draft, 3)).toEqual({
            baseUrl: 'https://router.example.com/v1',
            apiKey: 'sk-secret',
            mode1Label: 'Fast',
            mode1Model: null,
            mode2Label: 'Deep',
            mode2Model: 'claude-sonnet',
            systemPrompt: null,
            enabled: true,
            expectedVersion: 3,
        });

        expect(toAiRouterSettingsPayload({...draft, apiKey: '   '}, 3).apiKey).toBeUndefined();
        expect(toAiRouterSettingsPayload(draft, 3, true)).toMatchObject({
            apiKey: '',
            enabled: false,
            expectedVersion: 3,
        });
        expect(() => toAiRouterSettingsPayload(draft, -1)).toThrow();
        expect(() => toAiRouterSettingsPayload(draft, 1.5)).toThrow();
    });

    it('extracts field errors and resolves domain or bean-validation error codes', () => {
        expect(aiRouterFieldErrors({fields: {baseUrl: 'HTTPS required'}})).toEqual({baseUrl: 'HTTPS required'});
        expect(aiRouterFieldErrors(null)).toBeNull();

        expect(resolveAiRouterErrorCode(null)).toBeNull();
        expect(resolveAiRouterErrorCode({code: 'AI_ROUTER_DISABLED'})).toBe('AI_ROUTER_DISABLED');
        expect(
            resolveAiRouterErrorCode({
                code: 'VALIDATION_ERROR',
                fields: {baseUrl: 'AI_ROUTER_URL_HTTPS_REQUIRED'},
            }),
        ).toBe('AI_ROUTER_URL_HTTPS_REQUIRED');
        expect(resolveAiRouterErrorCode({code: 'VALIDATION_ERROR', message: 'RATE_LIMITED'})).toBe('RATE_LIMITED');
        expect(resolveAiRouterErrorCode({code: 'VALIDATION_ERROR', message: 'plain text'})).toBe('VALIDATION_ERROR');
    });
});
