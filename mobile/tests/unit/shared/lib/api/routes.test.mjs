import assert from 'node:assert/strict';
import {test} from 'vitest';
import {API_ROUTES} from '@/shared/lib/api/routes';

test('mobile shared API_ROUTES exposes all 6 multi-tier UAV PAS endpoints', () => {
    assert.equal(API_ROUTES.flightSites.list, '/api/v1/flight-sites');
    assert.equal(API_ROUTES.flightSites.detail(7), '/api/v1/flight-sites/7');
    assert.equal(API_ROUTES.missions.clone(21), '/api/v1/missions/21/clone');
    assert.equal(API_ROUTES.missions.review(21), '/api/v1/missions/21/review');
    assert.equal(API_ROUTES.missions.preflight(21), '/api/v1/missions/21/preflight');
    assert.equal(API_ROUTES.missions.dispatchCandidates(21), '/api/v1/missions/21/dispatch-candidates');
    assert.equal(API_ROUTES.missions.autoAssign(21), '/api/v1/missions/21/auto-assign');
    assert.equal(API_ROUTES.missions.operatorLogbook, '/api/v1/missions/operator-logbook');
    assert.equal(API_ROUTES.admin.slaIntelligence, '/api/v1/admin/sla-intelligence');
    assert.equal(API_ROUTES.simulation.runs, '/api/v1/simulation/runs');
    assert.equal(API_ROUTES.simulation.rehearseMission(15), '/api/v1/simulation/rehearse-mission/15');
});
