import {describe, expect, it} from 'vitest';
import {ApiError} from '@/lib/api';
import {maintenanceError} from '@/utils/errors';

const t = (key: string) => `t:${key}`;

describe('maintenanceError', () => {
    it('maps 403, 404, known maintenance codes, field validation messages, 400, 409, 500, and generic errors', () => {
        expect(maintenanceError(new ApiError(403, 'Forbidden', 'denied'), t)).toBe('t:opsAssets.maintenance.errors.forbidden');
        expect(maintenanceError(new ApiError(404, 'Not Found', 'missing'), t)).toBe('t:opsAssets.maintenance.errors.notFound');
        expect(maintenanceError(new ApiError(409, 'Conflict', 'msg', undefined, 'MAINTENANCE_VERSION_CHANGED'), t)).toBe(
            't:opsAssets.maintenance.errors.MAINTENANCE_VERSION_CHANGED',
        );
        expect(maintenanceError(new ApiError(409, 'Conflict', 'UAV_HAS_ACTIVE_MISSION'), t)).toBe(
            't:opsAssets.maintenance.errors.UAV_HAS_ACTIVE_MISSION',
        );
        expect(maintenanceError(new ApiError(400, 'Bad Request', 'invalid', undefined, undefined, {
            title: 'Thiếu tiêu đề',
            intervalDays: 'Thiếu tiêu đề',
            nextDueDate: 'Ngày sai',
        }), t)).toBe('Thiếu tiêu đề Ngày sai');
        expect(maintenanceError(new ApiError(400, 'Bad Request', 'Số lượng không hợp lệ'), t)).toBe('Số lượng không hợp lệ');
        expect(maintenanceError(new ApiError(400, 'Bad Request', 'RAW_ENUM_CODE'), t)).toBe('t:opsAssets.maintenance.errors.badRequest');
        expect(maintenanceError(new ApiError(409, 'Conflict', 'OTHER_CONFLICT'), t)).toBe('t:opsAssets.maintenance.errors.conflict');
        expect(maintenanceError(new ApiError(500, 'Error', 'boom'), t)).toBe('t:opsAssets.maintenance.errors.unconfirmed');
        expect(maintenanceError(new Error('Network down'), t)).toBe('Network down');
        expect(maintenanceError('weird', t)).toBe('t:opsAssets.maintenance.errors.generic');
    });
});
