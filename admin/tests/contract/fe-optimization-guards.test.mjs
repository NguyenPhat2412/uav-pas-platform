import assert from 'node:assert/strict';
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = rel => readFileSync(`${root}${rel}`, 'utf8');

function walkFiles(dir, extensions) {
    if (!existsSync(`${root}${dir}`)) return [];
    const out = [];
    for (const name of readdirSync(`${root}${dir}`)) {
        if (name.startsWith('._')) continue;
        const rel = `${dir}/${name}`;
        if (statSync(`${root}${rel}`).isDirectory()) {
            out.push(...walkFiles(rel, extensions));
        } else if (extensions.some(ext => name.endsWith(ext))) {
            out.push(rel);
        }
    }
    return out;
}

test('dead src/config/navigation.ts stays removed and production build/CSS optimizations stay active', () => {
    assert.equal(existsSync(`${root}src/config/navigation.ts`), false, 'Dead src/config/navigation.ts must stay deleted');

    const nextConfig = read('next.config.ts');
    assert.match(nextConfig, /productionBrowserSourceMaps:\s*false/);
    assert.match(nextConfig, /removeConsole/);

    const globalsCss = read('src/styles/globals.css');
    assert.match(globalsCss, /overflow-x-clip/);
    assert.match(globalsCss, /text-pretty/);
});

test('src/ contains zero console.log calls', () => {
    const offenders = [];
    for (const rel of walkFiles('src', ['.ts', '.tsx'])) {
        const content = read(rel);
        if (/\bconsole\.log\s*\(/.test(content)) {
            offenders.push(rel);
        }
    }
    assert.deepEqual(offenders, [], `Found console.log in: ${offenders.join(', ')}`);
});

test('UI components and VI catalogs contain zero leaked technical jargon', () => {
    const bannedJargon = /\b(?:AES-256-GCM|Schema Flyway|PostgreSQL|QR EMVCo|Dot-key)\b/i;
    const offenders = [];

    for (const rel of walkFiles('src/components', ['.ts', '.tsx'])) {
        const content = read(rel);
        const match = content.match(bannedJargon);
        if (match) offenders.push(`${rel}: ${match[0]}`);
    }

    const viCatalogs = [
        'src/messages/vi.json',
        ...walkFiles('src/messages/sections', ['vi.json']),
    ];
    for (const rel of viCatalogs) {
        const content = read(rel);
        const match = content.match(bannedJargon);
        if (match) offenders.push(`${rel}: ${match[0]}`);
    }

    assert.deepEqual(offenders, [], `Leaked technical jargon found:\n${offenders.join('\n')}`);
});
