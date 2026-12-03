#!/usr/bin/env node
/**
 * Flyway migration governance guard for CI and local verification:
 *   1. Fails if two files in db/migration/ share the same version number.
 *   2. Fails if a newly added migration (compared against origin/main) has a version
 *      smaller than the highest version already on origin/main.
 *   3. Fails if a newly added migration in db/migration/ contains `seed` or `demo` in its name
 *      (demo/seed data belongs in db/seed/ for dev/staging profiles only).
 */

import {execFileSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const MIGRATION_REL_DIR = 'backend/src/main/resources/db/migration';
const VERSIONED_RE = /^V(\d+)__([a-z0-9_]+)\.sql$/;
const FORBIDDEN_NAME_RE = /(?:^|_)(?:seed|demo)(?:_|\.|$)/i;
// V73 is a one-time security hardening migration neutralizing legacy V59/V63/V64 demo accounts.
const LEGACY_SECURITY_ALLOWLIST = new Set(['V73__neutralize_seed_demo_accounts.sql']);

export function parseMigrationVersion(filename) {
    const match = VERSIONED_RE.exec(filename);
    if (!match) return null;
    return Number.parseInt(match[1], 10);
}

export function validateMigrations({currentFiles, baseFiles = []}) {
    const errors = [];
    const seenVersions = new Map();

    for (const file of currentFiles) {
        const version = parseMigrationVersion(file);
        if (version === null) {
            errors.push(`Invalid migration filename (expected V<num>__<snake_case>.sql): ${file}`);
            continue;
        }
        if (seenVersions.has(version)) {
            errors.push(`Duplicate Flyway version V${version}: ${seenVersions.get(version)} and ${file}`);
        } else {
            seenVersions.set(version, file);
        }
    }

    const baseSet = new Set(baseFiles);
    let maxBaseVersion = 0;
    for (const file of baseFiles) {
        const v = parseMigrationVersion(file);
        if (v !== null && v > maxBaseVersion) maxBaseVersion = v;
    }

    for (const file of currentFiles) {
        if (baseSet.has(file)) continue;
        const version = parseMigrationVersion(file);
        if (version !== null && maxBaseVersion > 0 && version < maxBaseVersion) {
            errors.push(
                `Out-of-order new migration ${file} (V${version} < highest base version V${maxBaseVersion})`,
            );
        }
        const isLegacyPreCutoff = baseFiles.length === 0 && version !== null && version <= 73;
        if (!isLegacyPreCutoff && !LEGACY_SECURITY_ALLOWLIST.has(file) && FORBIDDEN_NAME_RE.test(file)) {
            errors.push(
                `Seed/demo migration forbidden in db/migration/: ${file} (put demo data in db/seed/ for dev/staging profiles only)`,
            );
        }
    }

    return {ok: errors.length === 0, errors, maxBaseVersion, total: currentFiles.length};
}

function listCurrentMigrations(rootDir) {
    return readdirSync(join(rootDir, MIGRATION_REL_DIR))
        .filter(name => name.endsWith('.sql'))
        .sort();
}

function listBaseMigrations(rootDir, baseRef) {
    try {
        const out = execFileSync(
            'git',
            ['ls-tree', '-r', '--name-only', baseRef, '--', MIGRATION_REL_DIR],
            {cwd: rootDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']},
        );
        return out
            .split('\n')
            .map(line => line.trim())
            .filter(line => line.endsWith('.sql'))
            .map(line => line.slice(line.lastIndexOf('/') + 1))
            .sort();
    } catch {
        return [];
    }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
    const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
    const baseRef = process.env.MIGRATION_BASE_REF || 'origin/main';
    const currentFiles = listCurrentMigrations(rootDir);
    const baseFiles = listBaseMigrations(rootDir, baseRef);
    const result = validateMigrations({currentFiles, baseFiles});
    if (!result.ok) {
        for (const err of result.errors) {
            console.error(`[check-migrations] ERROR: ${err}`);
        }
        process.exit(1);
    }
    console.log(
        `[check-migrations] OK: ${result.total} migrations checked (base=${baseRef}, maxBase=V${result.maxBaseVersion})`,
    );
}
