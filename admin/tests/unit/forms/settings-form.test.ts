import {describe, expect, it} from 'vitest';
import {
    changedSettings,
    settingEmptyProblem,
    settingServerError,
    sortedSettingsToSave,
    toSettingUpdatePayload,
} from '@/forms/settings-form';
import type {TypedSetting} from '@/types/platform-settings.types';

describe('forms/settings-form', () => {
    const mk = (configKey: string, configValue: string, emptyAllowed = false) =>
        ({configKey, configValue, emptyAllowed}) as TypedSetting;

    it('detects empty required settings, dirty settings, and trims update payloads', () => {
        expect(settingEmptyProblem(mk('k1', 'v', false), '  ')).toBe('required');
        expect(settingEmptyProblem(mk('k1', 'v', true), '  ')).toBeNull();
        expect(settingEmptyProblem(mk('k1', 'v', false), 'ok')).toBeNull();

        const list = [mk('a', '1'), mk('b', '2'), mk('c', '3')];
        expect(changedSettings(list, {a: '1', b: '22'}).map(s => s.configKey)).toEqual(['b']);
        expect(toSettingUpdatePayload(mk('k', '1'), '  42  ')).toEqual({key: 'k', value: '42'});
    });

    it('sorts billing settings safely: disable auto-invoice first, hourly rate next, enable auto-invoice last', () => {
        const auto = mk('billing.auto_generate_invoice', 'true');
        const rate = mk('billing.hourly_rate_vnd', '200000');
        const other = mk('uav.safety.max_wind_speed_limit', '12');

        const disabling = sortedSettingsToSave([other, rate, auto], item =>
            item.configKey === 'billing.auto_generate_invoice' ? 'false' : item.configValue,
        );
        expect(disabling.map(s => s.configKey)).toEqual([
            'billing.auto_generate_invoice',
            'billing.hourly_rate_vnd',
            'uav.safety.max_wind_speed_limit',
        ]);

        const enabling = sortedSettingsToSave([auto, other, rate], item =>
            item.configKey === 'billing.auto_generate_invoice' ? 'true' : item.configValue,
        );
        expect(enabling.map(s => s.configKey)).toEqual([
            'billing.hourly_rate_vnd',
            'uav.safety.max_wind_speed_limit',
            'billing.auto_generate_invoice',
        ]);
    });

    it('maps server errors in priority order: field error -> translated code -> raw message -> fallback', () => {
        const t = (key: string) =>
            key === 'adminPlatform.settings.errors.range' ? 'Ngoài phạm vi' : key;

        expect(settingServerError({fields: {configValue: 'Phải >= 10'}, code: 'SETTING_OUT_OF_RANGE'}, t)).toBe(
            'Phải >= 10',
        );
        expect(settingServerError({code: 'SETTING_OUT_OF_RANGE'}, t)).toBe('Ngoài phạm vi');
        expect(settingServerError({code: 'SETTING_INVALID_EMAIL', message: 'Bad email'}, t)).toBe('Bad email');
        expect(settingServerError(null)).toContain('kiểm tra lại');
    });
});
