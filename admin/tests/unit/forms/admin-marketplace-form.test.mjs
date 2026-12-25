import assert from 'node:assert/strict';
import {test} from 'vitest';
import * as form from '@/forms/admin-marketplace-form';
import * as marketplaceForm from '@/forms/admin-marketplace-form';
import * as billingForm from '@/forms/billing-form';
import * as deviceKeyForm from '@/forms/device-key-form';
import * as notificationForm from '@/forms/notification-form';
import * as catalogForm from '@/forms/service-offering-form';
import * as storagePoolForm from '@/forms/storage-pool-form';
import * as uavForm from '@/forms/uav-form';
import * as webhookForm from '@/forms/webhook-form';
import viCommerce from '@/messages/sections/adminCommerce/vi.json';
import * as contactForm from '../../../../customer/src/forms/contact-form';
import * as equipmentForm from '../../../../operations/src/forms/equipment-form';
import * as maintenanceForm from '../../../../operations/src/forms/maintenance-form';
import * as stationForm from '../../../../operations/src/forms/station-form';

test('asset, maintenance, billing, catalog, webhook, device-key, notification and contact forms preserve backend contract', () => {
    assert.deepEqual(
        uavForm.toUavCreatePayload({model: ' DJI M30T ', serialNumber: ' SN-01 ', manufacturer: ' DJI ', registrationNumber: ' VN-01 ', maxTakeoffWeightKg: ' 9,2 '}),
        {model: 'DJI M30T', serialNumber: 'SN-01', manufacturer: 'DJI', registrationNumber: 'VN-01', maxTakeoffWeightKg: 9.2},
    );
    assert.equal(uavForm.canAssignUavToStation('2', 1, [{id: 2, status: 'ACTIVE'}]), true);
    assert.equal(uavForm.canAssignUavToStation('1', 1, [{id: 1, status: 'ACTIVE'}]), false);

    // Out-of-range latitude reaches backend so @DecimalMin/@DecimalMax returns fields.latitude.
    const stationPayload = stationForm.toStationPayload({
        code: ' HN-01 ',
        name: ' Trạm Hòa Lạc ',
        address: '  ',
        latitude: '95.5',
        longitude: '105.5',
    });
    assert.deepEqual(stationPayload, {
        code: 'HN-01',
        name: 'Trạm Hòa Lạc',
        address: undefined,
        latitude: 95.5,
        longitude: 105.5,
        description: undefined,
    });

    assert.deepEqual(
        equipmentForm.toInventoryMovementPayload(
            {id: '5', action: 'stock-in', quantity: '3', note: ' Nhập kho ', stationId: ''},
            'req-1',
        ),
        {id: 5, action: 'stock-in', quantity: 3, note: 'Nhập kho', stationId: undefined, requestId: 'req-1'},
    );

    assert.equal(maintenanceForm.maintenanceBusinessToday(new Date('2026-10-15T17:30:00Z')), '2026-10-16');
    assert.deepEqual(
        maintenanceForm.toMaterialRowsPayload([{name: ' Pin ', unit: ' Viên ', quantity: ' 2 ', unitPrice: ' 500000 '}]),
        [{name: 'Pin', unit: 'Viên', quantity: '2', unitPrice: '500000'}],
    );

    assert.equal(
        billingForm.toServicePlanPayload({
            code: ' enterprise_plus ',
            name: ' Gói Doanh nghiệp ',
            price: '5000000',
            billingCycle: 'MONTHLY',
            maxMonthlyFlightHours: '100',
            maxConcurrentUavs: '5',
            allowSarAi: true,
            description: ' ',
        }).code,
        'ENTERPRISE_PLUS',
    );
    // Out-of-range quota hours (e.g. 2 < 5.0) pass through to backend @DecimalMin("5.0").
    assert.deepEqual(billingForm.toUserQuotaPayload(12, {planCode: 'PRO', flightHoursLimit: '2'}), {
        userId: 12,
        planCode: 'PRO',
        flightHoursLimit: 2,
    });

    const offeringDraft = catalogForm.createServiceOfferingDraft(null);
    offeringDraft.code = ' thermal_scan ';
    offeringDraft.name = ' Quét nhiệt ';
    offeringDraft.spec.maxWindMs = '55';
    const offeringPayload = catalogForm.toServiceOfferingPayload(offeringDraft);
    assert.equal(offeringPayload.code, 'THERMAL_SCAN');
    assert.equal(offeringPayload.details.maxWindMs, 55);
    assert.equal(offeringPayload.details.bestGsdCm, null);

    const shortSecretDraft = {
        name: ' Cảnh báo SAR ',
        targetUrl: ' http://127.0.0.1/hook ',
        secretKey: 'short',
        events: ['SAR_EMERGENCY_TRIGGERED'],
    };
    assert.equal(webhookForm.canSubmitWebhookSubscription(shortSecretDraft), true);
    assert.deepEqual(webhookForm.toWebhookSubscriptionPayload(shortSecretDraft), {
        name: 'Cảnh báo SAR',
        targetUrl: 'http://127.0.0.1/hook',
        secretKey: 'short',
        eventsSubscribed: 'SAR_EMERGENCY_TRIGGERED',
    });

    assert.deepEqual(
        deviceKeyForm.toDeviceKeyCreatePayload({name: ' Edge Key ', uavId: '9', expiresAt: '2027-01-01T12:30'}),
        {name: 'Edge Key', uavId: 9, expiresAt: '2027-01-01T12:30:00'},
    );

    assert.deepEqual(
        notificationForm.toSendNotificationPayload({
            recipient: {id: 42, name: 'Pilot'},
            title: ' Thông báo hệ thống ',
            content: ' Bảo trì định kỳ ',
            type: 'SYSTEM',
        }),
        {userId: 42, title: 'Thông báo hệ thống', content: 'Bảo trì định kỳ', type: 'SYSTEM'},
    );

    assert.deepEqual(
        contactForm.toContactInquiryPayload({
            fullName: ' Nguyễn Văn A ',
            organization: ' ',
            contactInfo: ' 0909000111 ',
            topic: 'SURVEY_SERVICE',
            message: ' Khảo sát 50ha ',
        }),
        {
            fullName: 'Nguyễn Văn A',
            organization: undefined,
            contactInfo: '0909000111',
            topic: 'SURVEY_SERVICE',
            message: 'Khảo sát 50ha',
        },
    );

    assert.deepEqual(
        storagePoolForm.buildStoragePolicyInput({
            primaryBackend: 'HYBRID_TIERED',
            allocationStrategy: 'MOST_FREE_SPACE',
            fallbackToR2: true,
            tieredMb: '10',
        }),
        {
            primaryBackend: 'HYBRID_TIERED',
            allocationStrategy: 'MOST_FREE_SPACE',
            fallbackToR2: true,
            tieredSmallFileMaxBytes: 10 * 1024 * 1024,
        },
    );
    assert.deepEqual(storagePoolForm.toggleStorageRouteTag(['ALL'], 'VIDEO'), ['VIDEO']);
    assert.deepEqual(storagePoolForm.toggleStorageRouteTag(['VIDEO'], 'VIDEO'), ['ALL']);
    assert.deepEqual(
        storagePoolForm.validateAndBuildDriveNodeCreateInput({
            tab: 'oauth_manual',
            displayName: ' Drive Pool #1 ',
            rootFolderId: ' folder_abc ',
            priorityWeight: '250',
            maxUsagePercent: '95',
            selectedModules: ['MISSION_MEDIA', 'VIDEO'],
            manualClientId: ' ',
            manualClientSecret: '',
            refreshToken: ' 1//0gtoken ',
            serviceAccountJson: '',
        }),
        {
            ok: true,
            data: {
                displayName: 'Drive Pool #1',
                authType: 'OAUTH2',
                clientId: undefined,
                clientSecret: undefined,
                refreshToken: '1//0gtoken',
                rootFolderId: 'folder_abc',
                priorityWeight: 250,
                maxUsagePercent: 95,
                routedModules: 'MISSION_MEDIA,VIDEO',
            },
        },
    );

    assert.deepEqual(
        marketplaceForm.validateProviderModerationInput({
            status: 'VERIFIED',
            rawFeePct: '12',
            rawNote: ' Đạt chuẩn hồ sơ ',
        }),
        {
            ok: true,
            payload: {status: 'VERIFIED', reviewNote: 'Đạt chuẩn hồ sơ', commissionRateOverride: 0.12},
        },
    );
    assert.equal(marketplaceForm.validateProviderModerationInput({status: 'REJECTED', rawNote: '  '}).ok, false);
    assert.equal(marketplaceForm.validatePayoutProcessInput({approve: true, rawBankTransferRef: ''}).ok, false);

    const rejectedWithoutNote = form.validateProviderModerationInput({status: 'REJECTED', rawNote: '   '});
    assert.equal(rejectedWithoutNote.ok, false);
    assert.equal(rejectedWithoutNote.code, 'NOTE_REQUIRED');

    const badFee = form.validateProviderModerationInput({status: 'VERIFIED', rawFeePct: '65'});
    assert.equal(badFee.ok, false);
    assert.equal(badFee.code, 'INVALID_FEE_RATE');

    const listingRejectedWithoutNote = form.validateListingModerationInput({
        status: 'REJECTED',
        rawNote: ' ',
        featured: false,
    });
    assert.equal(listingRejectedWithoutNote.ok, false);
    assert.equal(listingRejectedWithoutNote.code, 'NOTE_REQUIRED');

    const listingPublished = form.validateListingModerationInput({
        status: 'PUBLISHED',
        rawNote: ' Đạt chuẩn dịch vụ ',
        featured: true,
    });
    assert.deepEqual(listingPublished, {
        ok: true,
        payload: {status: 'PUBLISHED', moderationNote: 'Đạt chuẩn dịch vụ', featured: true},
    });

    assert.deepEqual(form.buildManualDispatchInput({providerId: 9, rawNote: ' Giao ưu tiên '}), {
        providerId: 9,
        note: 'Giao ưu tiên',
    });
    assert.deepEqual(form.buildAutoDispatchInput({missionId: 77, rawNote: '  '}), {
        missionId: 77,
        note: undefined,
    });

    assert.equal(form.canAdminCancelMarketplaceOrder('PENDING_CONFIRMATION', 'PENDING'), true);
    assert.equal(form.canAdminCancelMarketplaceOrder('CONFIRMED', 'SCHEDULED'), true);
    assert.equal(form.canAdminCancelMarketplaceOrder('IN_PROGRESS', 'IN_FLIGHT'), false);
    assert.equal(form.canAdminCancelMarketplaceOrder('COMPLETED', 'DELIVERED'), false);
    assert.equal(form.canAdminCancelMarketplaceOrder('CANCELLED', 'CANCELLED'), false);

    assert.equal(form.validateAdminOrderCancelReason('   ').ok, false);
    assert.deepEqual(form.validateAdminOrderCancelReason(' Khách yêu cầu đổi lịch '), {
        ok: true,
        reason: 'Khách yêu cầu đổi lịch',
    });

    assert.equal(form.canAdminCancelSubscription('ACTIVE'), true);
    assert.equal(form.canAdminCancelSubscription('PAUSED'), true);
    assert.equal(form.canAdminCancelSubscription('ENDED'), false);
    assert.equal(form.canAdminCancelSubscription(null), false);
    assert.equal(
        form.sanitizeMarketplaceText('Tàu bay quang học (' + 'minh hoạ)'),
        'Tàu bay quang học',
    );
    assert.equal(
        form.sanitizeEntityName('Đội bay Miền Nam — minh hoạ'),
        'Đội bay Miền Nam',
    );
    assert.equal(
        form.sanitizeEntityName('DOI BAY MIEN NAM MINH HOA'),
        'DOI BAY MIEN NAM',
    );

    const lookupVi = key =>
        key.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), viCommerce) ?? key;
    for (const code of ['UAV_TIME_CONFLICT', 'OPERATOR_TIME_CONFLICT', 'UAV_IN_USE', 'NO_UAV_AVAILABLE']) {
        const msg = form.formatAdminConflictError({code, message: 'HTTP 409'}, lookupVi);
        assert.equal(msg, lookupVi(`adminCommerce.marketplace.conflicts.${code}`));
        assert.ok(msg.length > 10);
    }
});
