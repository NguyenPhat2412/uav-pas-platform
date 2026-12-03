import assert from 'node:assert/strict';
import test from 'node:test';
import {validateMigrations} from '../check-migrations.mjs';

test('check-migrations passes on unique sequential migrations with clean new version', () => {
    const res = validateMigrations({
        baseFiles: ['V71__add_index.sql', 'V72__add_column.sql'],
        currentFiles: ['V71__add_index.sql', 'V72__add_column.sql', 'V73__add_audit_col.sql'],
    });
    assert.equal(res.ok, true);
    assert.deepEqual(res.errors, []);
});

test('check-migrations fails on duplicate version numbers', () => {
    const res = validateMigrations({
        baseFiles: ['V72__existing.sql'],
        currentFiles: ['V72__existing.sql', 'V73__first.sql', 'V73__second.sql'],
    });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some(e => e.includes('Duplicate Flyway version V73')));
});

test('check-migrations fails when a new migration has version lower than origin/main max', () => {
    const res = validateMigrations({
        baseFiles: ['V71__a.sql', 'V72__b.sql'],
        currentFiles: ['V70__sneaky_backfill.sql', 'V71__a.sql', 'V72__b.sql'],
    });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some(e => e.includes('Out-of-order new migration V70__sneaky_backfill.sql')));
});

test('check-migrations blocks new seed/demo migrations in db/migration/ while allowing legacy base files', () => {
    const res = validateMigrations({
        baseFiles: ['V63__seed_demo_marketplace_and_clean_copy.sql', 'V72__baseline.sql'],
        currentFiles: [
            'V63__seed_demo_marketplace_and_clean_copy.sql',
            'V72__baseline.sql',
            'V74__seed_demo_catalog.sql',
        ],
    });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some(e => e.includes('Seed/demo migration forbidden')));
});
