import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const readSrc = rel => readFileSync(new URL(`../../src/${rel}`, import.meta.url), 'utf8');

test('mobile capability screens wire hooks cleanly with zero raw hex literals', () => {
    const screens = [
        'components/mission/MissionFormScreen.tsx',
        'components/mission/MissionDetailScreen.tsx',
        'components/operations/OperationsMissionsScreen.tsx',
        'components/operations/OperationsMissionDetailScreen.tsx',
        'components/uav/FleetMaintenanceScreen.tsx',
        'components/admin/AdminQuickActionsScreen.tsx',
    ];

    for (const rel of screens) {
        const src = readSrc(rel);
        assert.doesNotMatch(src, /['"]#[0-9a-fA-F]{3,8}['"]/, `${rel} must use styles/tokens.ts colours`);
        assert.doesNotMatch(src, /from\s+['"]@\/api\//, `${rel} must use hooks instead of api services`);
    }

    assert.match(readSrc('components/uav/FleetMaintenanceScreen.tsx'), /useSimulationRuns/);
    assert.match(readSrc('components/operations/OperationsMissionDetailScreen.tsx'), /simActions\.rehearseMission\.mutate/);

    assert.match(readSrc('components/mission/MissionFormScreen.tsx'), /useSavedFlightSites/);
    assert.match(readSrc('components/mission/MissionDetailScreen.tsx'), /CustomerHandoverReviewCard/);
    assert.match(readSrc('components/mission/MissionDetailScreen.tsx'), /actions\.clone\.mutate/);
    assert.match(readSrc('components/operations/OperationsMissionsScreen.tsx'), /useOperatorLogbook/);
    assert.match(readSrc('components/operations/OperationsMissionDetailScreen.tsx'), /useOperationsDispatchCandidates/);
    assert.match(readSrc('components/operations/OperationsMissionDetailScreen.tsx'), /useOperationsMissionPreflight/);
    assert.match(readSrc('components/admin/AdminQuickActionsScreen.tsx'), /useAdminSlaIntelligence/);
});
