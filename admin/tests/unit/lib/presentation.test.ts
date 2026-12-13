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

describe('lib/presentation', () => {
    afterEach(() => {
        setPresentationLocale('vi');
    });

    it('switches presentation locale and translates labels across vi, en, and ja', () => {
        setPresentationLocale('vi');
        expect(getPresentationLocale()).toBe('vi');
        expect(displayLabel('PENDING_DISPATCH')).toBe('Chờ điều phối');
        expect(displayLabel('UNKNOWN_CODE')).toBe('UNKNOWN_CODE');
        expect(displayLabel(null)).toBe('—');
        expect(portalLabel('admin')).toBe('Quản trị');

        setPresentationLocale('en');
        expect(displayLabel('PENDING_DISPATCH')).toBe('Pending dispatch');
        expect(displayLabel('MISSION')).toBe('Mission');
        expect(portalLabel('operations')).toBe('Operations');

        setPresentationLocale('ja');
        expect(displayLabel('PENDING_DISPATCH')).toBe('割当待ち');
        expect(portalLabel('customer')).toBe('顧客');
    });

    it('formats structured audit detail strings in vi, en, and ja', () => {
        expect(auditDetail(null)).toBe('—');
        expect(auditDetail('Updated fields: fullName, phoneNumber')).toBe('Cập nhật hồ sơ: họ tên, số điện thoại');
        expect(auditDetail('Updated fields: phoneNumber')).toBe('Cập nhật hồ sơ: số điện thoại');
        expect(auditDetail('MATERIALS_UPDATED lines=3 totalVND=1500000')).toContain('3');
        expect(auditDetail('MATERIALS_UPDATED lines=3 totalVND=1500000')).toContain('1.500.000');
        expect(auditDetail('ADVANCED order=42')).toBe('Cập nhật kỳ bảo trì tiếp theo sau phiếu #42');
        expect(auditDetail('providerId=7')).toBe('Giao đơn cho đội bay #7');
        expect(auditDetail('ROLE_ADMIN: promoted')).toBe('Quản trị viên:  promoted');
        expect(auditDetail('CUSTOM_RAW')).toBe('CUSTOM_RAW');

        setPresentationLocale('en');
        expect(auditDetail('Updated fields: fullName')).toBe('Profile updated: full name');
        expect(auditDetail('MATERIALS_UPDATED lines=2 totalVND=250000')).toContain('250,000');
        expect(auditDetail('ADVANCED order=9')).toBe('Next maintenance period updated after order #9');
        expect(auditDetail('providerId=3')).toBe('Dispatched order to fleet team #3');

        setPresentationLocale('ja');
        expect(auditDetail('Updated fields: fullName, phoneNumber')).toBe('プロフィール更新：氏名, 電話番号');
        expect(auditDetail('ADVANCED order=5')).toContain('#5');
        expect(auditDetail('providerId=8')).toContain('#8');
    });

    it('maps default service names to localized labels while preserving custom names', () => {
        expect(serviceName({code: 'AREA_INSPECTION', name: 'Area Inspection'})).toBe('Khảo sát khu vực');
        expect(serviceName({code: 'CUSTOM', name: 'Khảo sát điện gió'})).toBe('Khảo sát điện gió');
        expect(serviceName({code: 'UAV_RENTAL', name: 'UAV_RENTAL'})).toBe('Thuê UAV');
    });

    it('formats dates and handles empty or invalid inputs across locales', () => {
        expect(formatDate(undefined)).toBe('Chưa cập nhật');
        expect(formatDate('invalid')).toBe('Chưa cập nhật');
        expect(formatDate('2026-12-05T10:30:00Z')).toMatch(/\d{2}\/\d{2}\/2026/);

        setPresentationLocale('en');
        expect(formatDate(undefined)).toBe('Not updated yet');
        setPresentationLocale('ja');
        expect(formatDate('bad')).toBe('未更新');
    });

    it('resolves mission hints, timeline event titles, notes, plans, permissions, and settings', () => {
        expect(terminalStatuses).toEqual(['COMPLETED', 'CANCELLED', 'REJECTED', 'FAILED']);

        expect(missionHint('READY')).toContain('sẵn sàng');
        expect(missionHint('UNKNOWN')).toContain('Theo dõi');
        setPresentationLocale('en');
        expect(missionHint('READY')).toContain('ready');
        expect(missionHint('UNKNOWN')).toBe('Follow mission updates here.');
        setPresentationLocale('ja');
        expect(missionHint('READY')).toContain('開始できる');

        setPresentationLocale('vi');
        expect(eventTitle({eventType: 'STATUS_CHANGED', newStatus: 'IN_PROGRESS'} as never)).toBe('Đang thực hiện');
        expect(eventTitle({eventType: 'PERMIT_VERIFIED'} as never)).toBe('Xác minh giấy phép bay');
        expect(eventTitle({eventType: 'UNSEEN_EVENT'} as never)).toBe('Cập nhật nhiệm vụ');

        expect(eventNote({eventType: 'REJECTED', description: 'Thiếu giấy phép'} as never)).toBe('Thiếu giấy phép');
        expect(eventNote({eventType: 'CREATED', description: 'auto generated'} as never)).toBeUndefined();

        expect(planName('Gói Chuyên Nghiệp (Pro)')).toBe('Gói chuyên nghiệp');
        expect(planName(undefined)).toBe('—');
        setPresentationLocale('en');
        expect(eventTitle({eventType: 'PERMIT_VERIFIED'} as never)).toBe('Flight permit verified');
        expect(planName('Gói Chuyên Nghiệp (Pro)')).toBe('Professional plan');
        expect(permissionLabel('PAYOUT_MANAGE')).toBe('Manage partner settlements & payouts');
        expect(permissionLabel('UNKNOWN_PERM', 'Fallback desc')).toBe('Fallback desc');
        expect(settingLabel('billing.hourly_rate_vnd')).toBe('Estimated hourly rate (VND)');
        expect(settingLabel('custom.key', 'Custom desc')).toBe('Custom desc');

        setPresentationLocale('vi');
        expect(permissionLabel('PAYOUT_MANAGE')).toBe('Quản lý đối soát & giải ngân đối tác');
        expect(permissionLabel('UNKNOWN_PERM')).toBe('UNKNOWN_PERM');
        expect(settingLabel('billing.hourly_rate_vnd')).toBe('Đơn giá mỗi giờ dự kiến (VND)');
        expect(settingLabel('unknown.key')).toBe('unknown.key');
    });
});
