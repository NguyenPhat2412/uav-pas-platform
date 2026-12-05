// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from 'vitest';
import {MEDIA_UPLOAD_POLICY, MEDIA_UPLOAD_RETENTION, mediaUploadPolicy, mediaUploadRetention} from '@/utils/media-policy';
import {
    acceptanceInput,
    completionInput,
    failureInput,
    handoverEvidence,
    missionEventNote,
    missionFormErrorKey,
    reservationQuantity,
    resourceRedispatchInput,
    uavRedispatchInput,
} from '@/utils/mission-workflows';
import {availablePortalsForRole, canUsePortal, portalForRole, portalHome, portalName, resolveLegacyOperationsTab} from '@/utils/portal';
import {receiptFilename, triggerReceiptDownload} from '@/utils/receipt-download';
import {serviceDeliverables} from '@/utils/service-specs';
import {adminTrainingHome, adminTrainingPreviewHref, trainingCategoryLabel} from '@/utils/training-meta';
import {uavChangeReason, uavControls, uavHistoryReason} from '@/utils/uav-workflows';

describe('media, mission, portal, receipt, training, and uav workflow utils', () => {
    afterEach(() => vi.restoreAllMocks());

    it('formats media policy and mission/uav workflow payloads', () => {
        expect(mediaUploadPolicy()).toBe(MEDIA_UPLOAD_POLICY);
        expect(mediaUploadPolicy(k => `t:${k}`)).toBe('t:opsAssets.mediaPolicy.policy');
        expect(mediaUploadRetention()).toBe(MEDIA_UPLOAD_RETENTION);
        expect(mediaUploadRetention(k => `t:${k}`)).toBe('t:opsAssets.mediaPolicy.retention');

        expect(missionFormErrorKey('date')).toBe('opsMissions.errors.date');
        expect(missionEventNote('  note  ')).toBe('note');
        expect(acceptanceInput(4)).toEqual({expectedVersion: 4});
        expect(completionInput(' done ', ' ok ')).toEqual({completionNote: 'done', equipmentCondition: 'ok'});
        expect(failureInput(' wind ', '  ')).toEqual({failureReason: 'wind', notes: undefined});
        expect(reservationQuantity('5')).toBe(5);
        expect(uavRedispatchInput(1, ' swap ', 2)).toEqual({expectedCurrentUavId: 1, replacementUavId: 2, reason: 'swap'});
        expect(uavRedispatchInput(1, ' swap ')).toEqual({expectedCurrentUavId: 1, reason: 'swap'});
        expect(resourceRedispatchInput(3, null, ' remove ')).toEqual({expectedVersion: 3, replacementId: null, reason: 'remove'});

        expect(handoverEvidence('AREA_INSPECTION', [
            {mediaRole: 'OUTPUT', media: {id: 1, confirmed: false}},
            {mediaRole: 'DOCUMENT', media: {id: 2, confirmed: true, deleted: true}},
        ])).toEqual({required: true, count: 0, satisfied: false});
        expect(handoverEvidence('AREA_INSPECTION', [
            {mediaRole: 'OUTPUT', media: {id: 3, confirmed: true}},
        ])).toEqual({required: true, count: 1, satisfied: true});
        expect(handoverEvidence('UAV_RENTAL', [])).toEqual({required: false, count: 0, satisfied: true});

        expect(uavChangeReason('  battery  ')).toBe('battery');
        expect(uavControls('AVAILABLE', true)).toEqual({maintenance: true, recover: false, station: true, busy: false});
        expect(uavControls('ASSIGNED', false)).toEqual({maintenance: false, recover: false, station: false, busy: true});
        expect(uavHistoryReason('')).toBe('');
        expect(uavHistoryReason('Created')).toBe('Tạo UAV');
        expect(uavHistoryReason('Repair order #12 started')).toContain('#12');
        expect(uavHistoryReason('Repair order #12 completed')).toContain('#12');
        expect(uavHistoryReason('Home station changed: none -> 5')).toContain('#5');
        expect(uavHistoryReason('Home station changed: 2 -> 5')).toContain('#2');
        expect(uavHistoryReason('Custom note')).toBe('Custom note');
    });

    it('enforces portal role access, legacy operations redirects, training links, and PDF receipt download', () => {
        expect(canUsePortal('ROLE_PILOT', 'operations')).toBe(false);
        expect(canUsePortal('ROLE_PILOT', 'customer')).toBe(true);
        expect(availablePortalsForRole('ROLE_ADMIN')).toEqual(['admin', 'operations', 'customer']);
        expect(availablePortalsForRole('ROLE_OPERATOR')).toEqual(['operations', 'customer']);
        expect(portalForRole('ROLE_ADMIN')).toBe('admin');
        expect(portalForRole('ROLE_COMMANDER')).toBe('operations');
        expect(portalForRole('ROLE_PILOT')).toBe('customer');
        expect(portalHome('customer')).toBe('/customer/dashboard');
        expect(portalName('admin')).toBeTruthy();

        expect(resolveLegacyOperationsTab('uavs')).toBe('/operations/uavs');
        expect(resolveLegacyOperationsTab('equipment')).toBe('/operations/inventory');
        expect(resolveLegacyOperationsTab('media')).toBe('/operations/media');
        expect(resolveLegacyOperationsTab('audit')).toBe('/operations/audit');
        expect(resolveLegacyOperationsTab('other')).toBe('/operations/stations');

        expect(serviceDeliverables.AREA_INSPECTION).toContain('inspectionReport');
        expect(trainingCategoryLabel('CUSTOMER', 'SITE_PREP')).toContain('Bãi đáp');
        expect(trainingCategoryLabel('CUSTOMER', 'FLIGHT_SOP')).toContain('BVLOS');
        expect(trainingCategoryLabel('CUSTOMER', 'UNKNOWN_KEY')).toBe('UNKNOWN_KEY');
        expect(adminTrainingHome('OPERATIONS')).toBe('/admin/training/operations');
        expect(adminTrainingPreviewHref('sop 1', 'CUSTOMER', 4)).toBe('/admin/training/learn/sop%201?portal=CUSTOMER&lesson=4');
        expect(adminTrainingPreviewHref('sop-1', 'CUSTOMER', null, '/customer/training/')).toBe('/customer/training/sop-1');
        expect(adminTrainingPreviewHref('sop-1', 'CUSTOMER', 9, '/customer/training')).toBe('/customer/training/sop-1?lesson=9');

        expect(receiptFilename('INV/2026 #01')).toBe('invoice-INV-2026-01.pdf');
        expect(receiptFilename('   ')).toBe('invoice-receipt.pdf');

        vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:pdf');
        const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
        triggerReceiptDownload(new Blob(['%PDF'], {type: 'text/plain'}), 'INV-9', 0);
        expect(click).toHaveBeenCalledTimes(1);
        expect(revoke).toHaveBeenCalledWith('blob:pdf');
    });
});
