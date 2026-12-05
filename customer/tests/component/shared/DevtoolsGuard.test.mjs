import assert from 'node:assert/strict';
import {test} from 'vitest';
import {isDevtoolsShortcut} from '@/components/shared/DevtoolsGuard';

const key = (code, mods = {}) => ({key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code, code, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods});

test('devtools guard: the developer-tool and view-source shortcuts are recognised on Windows and macOS', () => {
    assert.equal(isDevtoolsShortcut(key('F12')), true);
    for (const letter of ['KeyI', 'KeyJ', 'KeyC', 'KeyK']) assert.equal(isDevtoolsShortcut(key(letter, {ctrlKey: true, shiftKey: true})), true, letter);
    assert.equal(isDevtoolsShortcut(key('KeyU', {ctrlKey: true})), true);
    for (const letter of ['KeyI', 'KeyJ', 'KeyC', 'KeyU']) assert.equal(isDevtoolsShortcut(key(letter, {metaKey: true, altKey: true})), true, letter);
    assert.equal(isDevtoolsShortcut(key('KeyC', {metaKey: true, shiftKey: true})), true);
});

test('devtools guard: everyday shortcuts keep working', () => {
    assert.equal(isDevtoolsShortcut(key('KeyC', {ctrlKey: true})), false, 'copy');
    assert.equal(isDevtoolsShortcut(key('KeyC', {metaKey: true})), false, 'copy on macOS');
    assert.equal(isDevtoolsShortcut(key('KeyB', {ctrlKey: true})), false, 'sidebar toggle');
    assert.equal(isDevtoolsShortcut(key('KeyK', {metaKey: true})), false, 'page search');
    assert.equal(isDevtoolsShortcut(key('KeyI', {ctrlKey: true})), false, 'italic');
    assert.equal(isDevtoolsShortcut(key('F5')), false, 'reload');
});
