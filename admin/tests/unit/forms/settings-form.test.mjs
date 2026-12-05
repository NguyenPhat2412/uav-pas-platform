import assert from 'node:assert/strict';
import {test} from 'vitest';
import * as assistantForm from '@/forms/assistant-settings-form';
import * as settingsForm from '@/forms/settings-form';
import * as trainingForm from '@/forms/training-form';
import * as weatherForm from '@/forms/weather-provider-form';

test('settings, weather, assistant and training forms forward out-of-range/URL inputs and surface backend field errors', () => {
    assert.equal(settingsForm.settingEmptyProblem({emptyAllowed: false}, '   '), 'required');
    assert.equal(settingsForm.settingEmptyProblem({emptyAllowed: false}, '999999'), null);
    assert.equal(
        settingsForm.settingServerError({fields: {configValue: 'Giá trị phải nằm trong khoảng từ 10 đến 90.'}}),
        'Giá trị phải nằm trong khoảng từ 10 đến 90.',
    );

    const ordered = settingsForm.sortedSettingsToSave(
        [
            {configKey: 'billing.auto_generate_invoice', configValue: 'false'},
            {configKey: 'uav.safety.min_battery_threshold', configValue: '20'},
            {configKey: 'billing.hourly_rate_vnd', configValue: '500000'},
        ],
        item => (item.configKey === 'billing.auto_generate_invoice' ? 'true' : item.configValue),
    );
    assert.deepEqual(
        ordered.map(s => s.configKey),
        ['billing.hourly_rate_vnd', 'uav.safety.min_battery_threshold', 'billing.auto_generate_invoice'],
    );

    const weatherDraft = {
        provider: 'OPEN_METEO',
        apiKey: '  secret-key  ',
        cacheTtlMinutes: '500',
        enforcePreflightBlock: true,
    };
    assert.equal(weatherForm.canSubmitWeatherProvider(weatherDraft), true);
    assert.equal(weatherForm.toWeatherProviderPayload(weatherDraft).cacheTtlMinutes, 500);
    assert.deepEqual(weatherForm.weatherProviderFieldErrors({fields: {cacheTtlMinutes: 'TTL không hợp lệ'}}), {
        cacheTtlMinutes: 'TTL không hợp lệ',
    });

    const aiPayload = assistantForm.toAiRouterSettingsPayload(
        {
            baseUrl: ' https://api.openai.com/v1 ',
            apiKey: ' sk-test ',
            mode1Label: ' Nhanh ',
            mode1Model: ' gpt-4o-mini ',
            mode2Label: ' Sâu ',
            mode2Model: '',
            systemPrompt: '  ',
            enabled: true,
        },
        3,
        true,
    );
    assert.equal(aiPayload.apiKey, '');
    assert.equal(aiPayload.enabled, false);
    assert.equal(aiPayload.expectedVersion, 3);
    assert.equal(
        assistantForm.resolveAiRouterErrorCode({code: 'VALIDATION_ERROR', fields: {baseUrl: 'AI_ROUTER_URL_HTTPS_REQUIRED'}}),
        'AI_ROUTER_URL_HTTPS_REQUIRED',
    );

    const videoDraft = {
        ...trainingForm.lessonDraftFromDetail(null, 10, 'Chương 1'),
        title: 'Bài 1',
        type: 'VIDEO',
        videoSource: 'LINK',
        videoUrl: 'https://untrusted.example.com/video.mp4',
    };
    // Untrusted URLs are not blocked in the browser; backend validates host/path rules.
    assert.equal(trainingForm.lessonDraftProblem(videoDraft), null);
    assert.equal(
        trainingForm.toUpsertTrainingLessonPayload(videoDraft, 7).videoUrl,
        'https://untrusted.example.com/video.mp4',
    );
});
