import {afterEach, describe, expect, test} from 'vitest';
import {
    auditDetail,
    displayLabel,
    eventNote,
    eventTitle,
    formatDate,
    getPresentationLocale,
    missionHint,
    permissionLabel,
    planName,
    portalLabel,
    serviceName,
    setPresentationLocale,
    settingLabel,
    terminalStatuses,
} from '@/shared/lib/presentation';

describe('shared/lib/presentation', () => {
    afterEach(() => {
        setPresentationLocale('vi');
    });

    test('translates labels, hints, events, plans, permissions, settings, and portals across vi/en/ja', () => {
        expect(terminalStatuses).toEqual(['COMPLETED', 'CANCELLED', 'REJECTED', 'FAILED']);
        expect(displayLabel(null)).toBe('—');
        expect(displayLabel('UNKNOWN_CUSTOM_CODE')).toBe('UNKNOWN_CUSTOM_CODE');

        for (const locale of ['vi', 'en', 'ja'] as const) {
            setPresentationLocale(locale);
            expect(getPresentationLocale()).toBe(locale);

            expect(displayLabel('IN_PROGRESS')).not.toBe('IN_PROGRESS');
            expect(missionHint('READY').length).toBeGreaterThan(5);
            expect(missionHint('UNKNOWN_STATUS').length).toBeGreaterThan(5);
            expect(eventTitle({id: 1, eventType: 'STATUS_CHANGED', newStatus: 'COMPLETED'})).toBe(displayLabel('COMPLETED'));
            expect(eventTitle({id: 2, eventType: 'OPERATOR_ACCEPTED'})).not.toBe('OPERATOR_ACCEPTED');
            expect(eventTitle({id: 3, eventType: 'CUSTOM_UNKNOWN'}).length).toBeGreaterThan(2);
            expect(planName('Gói Chuyên Nghiệp (Pro)')).not.toBe('—');
            expect(planName(undefined)).toBe('—');
            expect(permissionLabel('MISSION_CREATE')).not.toBe('MISSION_CREATE');
            expect(permissionLabel('UNKNOWN_PERM', 'Fallback Desc')).toBe('Fallback Desc');
            expect(permissionLabel('UNKNOWN_PERM')).toBe('UNKNOWN_PERM');
            expect(settingLabel('uav.safety.min_battery_threshold')).not.toBe('uav.safety.min_battery_threshold');
            expect(settingLabel('custom.key', 'Custom desc')).toBe('Custom desc');
            expect(portalLabel('customer').length).toBeGreaterThan(1);
            expect(portalLabel('operations').length).toBeGreaterThan(1);
            expect(portalLabel('admin').length).toBeGreaterThan(1);
        }
    });

    test('formats audit details, default service names, event notes, and dates with invalid-date guards', () => {
        setPresentationLocale('vi');
        expect(auditDetail(null)).toBe('—');
        expect(auditDetail('Updated fields: fullName, phoneNumber')).toBe('Cập nhật hồ sơ: họ tên, số điện thoại');
        expect(auditDetail('MATERIALS_UPDATED lines=3 totalVND=1500000')).toContain('3');
        expect(auditDetail('MATERIALS_UPDATED lines=3 totalVND=1500000')).toContain('1.500.000');
        expect(auditDetail('ADVANCED order=42')).toContain('#42');
        expect(auditDetail('UPLOAD:photo.jpg')).toBe('Tải lên: photo.jpg');
        expect(auditDetail('LOGIN')).toBe('Đăng nhập');

        setPresentationLocale('en');
        expect(auditDetail('Updated fields: phoneNumber')).toBe('Profile updated: phone number');
        expect(auditDetail('MATERIALS_UPDATED lines=2 totalVND=500000')).toContain('500,000');
        expect(auditDetail('ADVANCED order=9')).toContain('#9');

        setPresentationLocale('ja');
        expect(auditDetail('Updated fields: fullName')).toBe('プロフィール更新：氏名');
        expect(auditDetail('ADVANCED order=9')).toContain('#9');

        setPresentationLocale('vi');
        expect(serviceName({code: 'AREA_INSPECTION', name: 'Area Inspection'})).toBe('Khảo sát khu vực');
        expect(serviceName({code: 'AREA_INSPECTION', name: 'Custom Solar Package'})).toBe('Custom Solar Package');

        expect(eventNote({id: 4, eventType: 'REJECTED', description: 'High wind'})).toBe('High wind');
        expect(eventNote({id: 5, eventType: 'CREATED', description: 'Auto generated'})).toBeUndefined();

        expect(formatDate(undefined)).toBe('Chưa cập nhật');
        expect(formatDate('invalid-date')).toBe('Chưa cập nhật');
        expect(formatDate('2026-12-05T08:30:00Z')).toMatch(/\d{2}\/\d{2}\/2026/);
    });
});
