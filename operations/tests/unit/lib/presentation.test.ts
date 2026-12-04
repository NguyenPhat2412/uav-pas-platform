import {afterEach, describe, expect, it} from 'vitest';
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
} from '@/lib/presentation';

describe('lib/presentation multi-locale behavior', () => {
    afterEach(() => {
        setPresentationLocale('vi');
    });

    it('switches presentation locale and translates labels, audit details, events, hints, plans, permissions, settings, and portals', () => {
        expect(getPresentationLocale()).toBe('vi');
        expect(displayLabel(null)).toBe('—');
        expect(auditDetail(undefined)).toBe('—');
        expect(terminalStatuses).toContain('COMPLETED');
        expect(portalLabel('operations')).toBe('Vận hành');
        expect(planName('Gói Tiêu Chuẩn (Basic)')).toBe('Gói tiêu chuẩn');
        expect(planName(undefined)).toBe('—');
        expect(missionHint('READY')).toContain('sẵn sàng');
        expect(missionHint('UNKNOWN_STATUS')).toContain('nhiệm vụ');
        expect(permissionLabel('UAV_VIEW')).toBe('Xem UAV');
        expect(permissionLabel('CUSTOM_PERM', 'Mô tả tùy chỉnh')).toBe('Mô tả tùy chỉnh');
        expect(permissionLabel('CUSTOM_PERM')).toBe('CUSTOM_PERM');
        expect(settingLabel('billing.currency')).toBe('Đơn vị tiền tệ');
        expect(settingLabel('custom.key', 'Custom desc')).toBe('Custom desc');
        expect(settingLabel('custom.key')).toBe('custom.key');

        setPresentationLocale('en');
        expect(getPresentationLocale()).toBe('en');
        expect(displayLabel('IN_PROGRESS')).toBe('In progress');
        expect(auditDetail('Updated fields: fullName, phoneNumber')).toBe('Profile updated: full name, phone number');
        expect(auditDetail('MATERIALS_UPDATED lines=3 totalVND=250000')).toBe('Updated 3 material lines · Total ₫250,000');
        expect(auditDetail('ADVANCED order=9')).toBe('Next maintenance period updated after order #9');
        expect(eventTitle({eventType: 'UAV_ASSIGNED'})).toBe('UAV assigned');
        expect(eventTitle({eventType: 'UNKNOWN_EVT'})).toBe('Mission update');
        expect(missionHint('IN_PROGRESS')).toContain('in progress');
        expect(missionHint('UNKNOWN_STATUS')).toBe('Follow mission updates here.');
        expect(planName('Gói Chuyên Nghiệp (Pro)')).toBe('Professional plan');
        expect(permissionLabel('MISSION_COMPLETE')).toBe('Complete missions');
        expect(permissionLabel('UNKNOWN_PERM', 'Fallback')).toBe('Fallback');
        expect(settingLabel('uav.safety.min_battery_threshold')).toBe('Minimum battery threshold (%)');
        expect(portalLabel('admin')).toBe('Admin');

        setPresentationLocale('ja');
        expect(displayLabel('READY')).toBe('準備完了');
        expect(auditDetail('Updated fields: phoneNumber')).toBe('プロフィール更新：電話番号');
        expect(eventTitle({eventType: 'COMPLETED'})).toBe('ミッション完了');
        expect(missionHint('COMPLETED')).toContain('完了');
        expect(planName('Gói Enterprise (SAR)')).toBe('エンタープライズプラン（SAR）');
        expect(permissionLabel('UAV_CREATE')).toBe('UAVの作成');
        expect(settingLabel('billing.currency')).toBe('通貨');
        expect(portalLabel('customer')).toBe('顧客');
    });

    it('serviceName translates seeded default English names via code and preserves custom names', () => {
        setPresentationLocale('vi');
        expect(serviceName({code: 'AREA_INSPECTION', name: 'Area Inspection'})).toBe('Khảo sát khu vực');
        expect(serviceName({code: 'AREA_INSPECTION', name: 'Khảo sát điện mặt trời'})).toBe('Khảo sát điện mặt trời');
    });

    it('formatDate returns localized fallback for missing/invalid timestamps and formats valid dates', () => {
        setPresentationLocale('en');
        expect(formatDate(undefined)).toBe('Not updated yet');
        expect(formatDate('invalid-date')).toBe('Not updated yet');
        const formatted = formatDate('2026-06-15T09:30:00Z');
        expect(formatted).toContain('2026');
    });

    it('eventNote keeps PERMIT_REJECTED notes and strips system-generated SUBMITTED notes', () => {
        expect(eventNote({eventType: 'PERMIT_REJECTED', description: 'Thiếu chữ ký'})).toBe('Thiếu chữ ký');
        expect(eventNote({eventType: 'SUBMITTED', description: 'auto'})).toBeUndefined();
    });
});
