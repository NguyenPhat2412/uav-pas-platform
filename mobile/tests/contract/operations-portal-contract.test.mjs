import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import test from 'node:test';

test('push registration, forceFail & operations portal routes are wired end to end', () => {
    const notificationsApi = readFileSync(new URL('../../src/api/notifications.api.ts', import.meta.url), 'utf8');
    assert.match(notificationsApi, /registerPushEndpoint:/);
    assert.match(notificationsApi, /unregisterPushEndpoint:/);
    assert.match(notificationsApi, /API_ROUTES\.notifications\.pushTokens/);

    const opsMissionsApi = readFileSync(new URL('../../src/api/operations-missions.api.ts', import.meta.url), 'utf8');
    assert.match(opsMissionsApi, /API_ROUTES\.missions\.accept\(id\)/);
    assert.match(opsMissionsApi, /API_ROUTES\.missions\.reportConflict\(id\)/);
    assert.match(opsMissionsApi, /API_ROUTES\.missions\.forceFail\(id\)/);

    const opsDetailScreen = readFileSync(new URL('../../src/components/operations/OperationsMissionDetailScreen.tsx', import.meta.url), 'utf8');
    assert.match(opsDetailScreen, /missionControls\(mission,\s*user\?\.id,\s*can\)/);
    assert.match(opsDetailScreen, /controls\.forceFail/);
    assert.match(opsDetailScreen, /hasQuickActions/);

    const sarCockpitScreen = readFileSync(new URL('../../src/components/sar/SarCockpitScreen.tsx', import.meta.url), 'utf8');
    assert.match(sarCockpitScreen, /disabled=\{mission\.uavId == null\}/);

    const notificationsScreen = readFileSync(new URL('../../src/components/notification/NotificationsScreen.tsx', import.meta.url), 'utf8');
    assert.match(notificationsScreen, /switchPortal\('customer'\)/);
    assert.match(notificationsScreen, /switchPortal\('operations'\)/);

    const preferencesSource = readFileSync(new URL('../../src/lib/storage/preferences.ts', import.meta.url), 'utf8');
    assert.match(preferencesSource, /uav_portal/);
    assert.match(preferencesSource, /uav_push_endpoint/);
    assert.doesNotMatch(preferencesSource, /AsyncStorage[\s\S]{0,80}(token|Token)/);

    const requiredRoutes = [
        '../../src/app/operations/_layout.tsx',
        '../../src/app/operations/(tabs)/_layout.tsx',
        '../../src/app/operations/(tabs)/missions/index.tsx',
        '../../src/app/operations/(tabs)/sar/index.tsx',
        '../../src/app/operations/(tabs)/fleet/index.tsx',
        '../../src/app/operations/(tabs)/weather/index.tsx',
        '../../src/app/operations/(tabs)/account/index.tsx',
        '../../src/app/operations/mission/[id].tsx',
        '../../src/app/operations/sar/[missionId].tsx',
        '../../src/app/operations/notifications.tsx',
        '../../src/app/operations/profile.tsx',
        '../../src/app/operations/security.tsx',
        '../../src/app/operations/training/index.tsx',
        '../../src/app/operations/training/[slug].tsx',
        '../../src/app/operations/training/lesson/[id].tsx',
        '../../src/app/operations/assistant.tsx',
        '../../src/app/operations/admin-quick.tsx',
    ];
    for (const rel of requiredRoutes) {
        assert.equal(existsSync(new URL(rel, import.meta.url)), true, `missing route ${rel}`);
    }

    const uiSource = readFileSync(new URL('../../src/components/ui/index.tsx', import.meta.url), 'utf8');
    assert.match(uiSource, /<OfflineBanner\/>/);
    assert.match(uiSource, /<KeyboardAvoidingView/);

    const useNotificationsSource = readFileSync(new URL('../../src/hooks/useNotifications.ts', import.meta.url), 'utf8');
    assert.match(useNotificationsSource, /requireOptionalNativeModule/);
    assert.match(useNotificationsSource, /PUSH_PERMISSION_DENIED/);

    const permitCardSource = readFileSync(new URL('../../src/components/mission/MissionPermitCard.tsx', import.meta.url), 'utf8');
    assert.match(permitCardSource, /CrossPlatformDateTimePicker/);
    const pickerSource = readFileSync(new URL('../../src/components/ui/CrossPlatformDateTimePicker.tsx', import.meta.url), 'utf8');
    assert.match(pickerSource, /@react-native-community\/datetimepicker/);
    assert.doesNotMatch(permitCardSource, /YYYY-MM-DDTHH:mm/);
    assert.match(permitCardSource, /onUploadScan/);
    assert.match(permitCardSource, /onOpenScan/);

    const missionFormSource = readFileSync(new URL('../../src/components/mission/MissionFormScreen.tsx', import.meta.url), 'utf8');
    assert.doesNotMatch(missionFormSource, /\.catch\(\(\)\s*=>\s*undefined\)/);
    assert.match(missionFormSource, /submitDraftSavedWarning/);
    assert.match(missionFormSource, /applyFlightWindow/);

    assert.match(opsDetailScreen, /assignStation/);
    assert.match(opsDetailScreen, /assignUav/);
    assert.match(opsDetailScreen, /assignOperator/);
    assert.match(opsDetailScreen, /\['images',\s*'videos'\]/);

    const adminQuickApiSource = readFileSync(new URL('../../src/api/admin-quick.api.ts', import.meta.url), 'utf8');
    assert.match(adminQuickApiSource, /API_ROUTES\.users\.lock/);
    assert.match(adminQuickApiSource, /API_ROUTES\.users\.unlock/);
    assert.match(adminQuickApiSource, /API_ROUTES\.billing\.confirmPayment/);
    assert.match(adminQuickApiSource, /toAirspaceZoneTogglePayload/);

    const bannedPattern = /\b(VJU|VNU|tactical|combat)\b|Việt Nhật|ĐHQG|tác chiến|chiến đấu|sĩ quan|chiến thuật|Bản Demo/i;
    for (const locale of ['vi', 'en', 'ja']) {
        const raw = readFileSync(new URL(`../../src/messages/${locale}.json`, import.meta.url), 'utf8');
        assert.doesNotMatch(raw, bannedPattern, `messages/${locale}.json contains a banned term`);
    }

    const profileApi = readFileSync(new URL('../../src/api/profile.api.ts', import.meta.url), 'utf8');
    assert.match(profileApi, /API_ROUTES\.users\.deletionPolicy/);
    assert.match(profileApi, /API_ROUTES\.users\.deleteOwnAccount/);

    const moreSheet = readFileSync(new URL('../../src/components/profile/AccountMoreSheet.tsx', import.meta.url), 'utf8');
    assert.match(moreSheet, /if\s*\(router\.canDismiss\(\)\)\s*router\.dismiss\(\)/);
});

test('mobile exception suite: +not-found, AppErrorView, AppForbiddenView, and 3-mode ConnectionLostScreen are wired across all 3 portals', () => {
    assert.equal(existsSync(new URL('../../src/app/+not-found.tsx', import.meta.url)), true);
    const notFoundRoute = readFileSync(new URL('../../src/app/+not-found.tsx', import.meta.url), 'utf8');
    assert.match(notFoundRoute, /AppNotFoundView/);

    const statusViews = readFileSync(new URL('../../src/components/shared/AppStatusViews.tsx', import.meta.url), 'utf8');
    assert.match(statusViews, /classifyRuntimeException/);
    assert.match(statusViews, /export function AppNotFoundView/);
    assert.match(statusViews, /export function AppForbiddenView/);

    const connectionLost = readFileSync(new URL('../../src/components/shared/ConnectionLostScreen.tsx', import.meta.url), 'utf8');
    assert.match(connectionLost, /maintenance/);
    assert.match(connectionLost, /server/);
    assert.match(connectionLost, /GlobalOfflineScreen/);

    const adminQuickScreen = readFileSync(new URL('../../src/components/admin/AdminQuickActionsScreen.tsx', import.meta.url), 'utf8');
    const adminSupportScreen = readFileSync(new URL('../../src/components/support/AdminSupportInboxScreen.tsx', import.meta.url), 'utf8');
    assert.match(adminQuickScreen, /<AppForbiddenView/);
    assert.match(adminSupportScreen, /<AppForbiddenView/);
});
