import assert from 'node:assert/strict';
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = rel => readFileSync(`${root}${rel}`, 'utf8');

function walkFiles(dir, extensions) {
    const out = [];
    for (const name of readdirSync(`${root}${dir}`)) {
        const rel = `${dir}/${name}`;
        if (statSync(`${root}${rel}`).isDirectory()) {
            out.push(...walkFiles(rel, extensions));
        } else if (extensions.some(ext => name.endsWith(ext))) {
            out.push(rel);
        }
    }
    return out;
}

test('operations build config disables browser source maps and strips production console logs', () => {
    const config = read('next.config.ts');
    assert.match(config, /productionBrowserSourceMaps:\s*false/);
    assert.match(config, /removeConsole:/);

    const globals = read('src/styles/globals.css');
    assert.match(globals, /overflow-x-clip/);
    assert.match(globals, /text-pretty/);
});

test('operations src contains zero console.log calls and zero raw Tailwind rounded-2xl/xl/lg/md classes in components', () => {
    const consoleHits = [];
    for (const rel of walkFiles('src', ['.ts', '.tsx'])) {
        if (/\bconsole\.log\s*\(/.test(read(rel))) {
            consoleHits.push(rel);
        }
    }
    assert.deepEqual(consoleHits, [], `Unexpected console.log() in: ${consoleHits.join(', ')}`);

    const rawRadiusHits = [];
    for (const rel of walkFiles('src/components', ['.ts', '.tsx'])) {
        if (/\brounded-(?:2xl|xl|lg|md)\b/.test(read(rel))) {
            rawRadiusHits.push(rel);
        }
    }
    assert.deepEqual(rawRadiusHits, [], `Raw rounded-* classes found in: ${rawRadiusHits.join(', ')}`);
});

test('operations duplicate alias routes redirect to canonical routes and simulation order route enforces PRO paywall', () => {
    assert.match(
        read('src/app/(operations)/operations/(portal)/sar-cockpit/page.tsx'),
        /redirect\(['"]\/operations\/provider\/listings['"]\)/,
    );
    assert.match(
        read('src/app/(operations)/operations/(portal)/flight-ops/page.tsx'),
        /redirect\(['"]\/operations\/provider\/listings['"]\)/,
    );
    assert.match(
        read('src/app/(operations)/operations/(portal)/dispatch/page.tsx'),
        /redirect\(['"]\/operations\/dispatch\/missions['"]\)/,
    );
    assert.match(
        read('src/app/(operations)/operations/(portal)/missions/dispatch/page.tsx'),
        /redirect\(['"]\/operations\/dispatch\/missions['"]\)/,
    );
    assert.match(
        read('src/app/(operations)/operations/(portal)/missions/assigned/page.tsx'),
        /redirect\(['"]\/operations\/assigned-missions['"]\)/,
    );
    assert.match(
        read('src/app/(operations)/operations/(portal)/missions/page.tsx'),
        /redirect\(['"]\/operations\/assigned-missions['"]\)/,
    );
    assert.match(
        read('src/app/(operations)/operations/(portal)/orders/page.tsx'),
        /redirect\(['"]\/operations\/provider\/orders['"]\)/,
    );
    assert.match(
        read('src/app/(operations)/operations/(portal)/provider/orders/[missionId]/simulation/page.tsx'),
        /<PlanUpgradeGate\s+requiredPlan="PRO"\s+featureKey="featureSimulation"/,
    );
});

test('operations VI catalogs and AuthPortalSelectStep contain zero leaked AES-256-GCM, 404 ·, or RBAC jargon', () => {
    const banned = [
        ['AES-256-GCM', /AES-256-GCM/],
        ['404 ·', /404\s*·/],
        ['RBAC', /\bRBAC\b/],
    ];
    const viCatalogs = walkFiles('src/messages', ['.json']).filter(rel => rel.endsWith('/vi.json'));
    const targets = [
        ...viCatalogs,
        'src/components/auth/steps/AuthPortalSelectStep.tsx',
    ];
    const offences = [];
    for (const rel of targets) {
        const content = read(rel);
        for (const [label, re] of banned) {
            if (re.test(content)) {
                offences.push(`${rel} [${label}]`);
            }
        }
    }
    assert.deepEqual(offences, []);
});
