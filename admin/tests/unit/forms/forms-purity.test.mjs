import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readdir, readFile} from 'node:fs/promises';
import {test} from 'vitest';

const hasSiblingPortals =
    existsSync(new URL('../../../../customer/package.json', import.meta.url)) &&
    existsSync(new URL('../../../../operations/package.json', import.meta.url));

async function walkFormDir(dirUrl) {
    if (!existsSync(dirUrl)) return [];
    const entries = await readdir(dirUrl, {withFileTypes: true});
    const out = [];
    for (const entry of entries) {
        const childUrl = new URL(`${entry.name}${entry.isDirectory() ? '/' : ''}`, dirUrl);
        if (entry.isDirectory()) {
            out.push(...(await walkFormDir(childUrl)));
        } else {
            out.push(childUrl);
        }
    }
    return out;
}

async function listFormFiles() {
    const seen = new Set();
    const out = [];
    for (const prefix of ['../../../src/forms/', '../../../../customer/src/forms/', '../../../../operations/src/forms/']) {
        const urls = await walkFormDir(new URL(prefix, import.meta.url));
        for (const u of urls) {
            const rel = u.pathname.split('/src/forms/')[1];
            if (!seen.has(rel)) {
                seen.add(rel);
                out.push(u);
            }
        }
    }
    return out;
}

test('every module in src/forms/** is pure TypeScript and compiles standalone for agents', async () => {
    const files = await listFormFiles();
    assert.equal(files.length >= (hasSiblingPortals ? 19 : 14), true, `Expected form modules, found ${files.length}`);

    for (const fileUrl of files) {
        assert.match(fileUrl.pathname, /\.ts$/, `Form module must be .ts (no JSX): ${fileUrl.pathname}`);
        const content = await readFile(fileUrl, 'utf8');
        assert.doesNotMatch(
            content,
            /from\s+['"](?:react|react-dom|next\/|@tanstack\/react-query|react-hook-form|@hookform\/|@\/api\/|@\/hooks\/|@\/components\/|@\/providers\/|@\/lib\/api)/,
            `Forbidden runtime import in ${fileUrl.pathname}`,
        );
        const mod = await import(/* @vite-ignore */ fileUrl.pathname);
        assert.equal(Object.keys(mod).length > 0, true, `${fileUrl.pathname} must export runtime helpers`);
    }

    const pkg = JSON.parse(await readFile(new URL('../../../package.json', import.meta.url), 'utf8'));
    const allDeps = {...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {})};
    assert.equal('react-hook-form' in allDeps, false, 'react-hook-form must not remain in package.json');
    assert.equal('@hookform/resolvers' in allDeps, false, '@hookform/resolvers must not remain in package.json');
});
