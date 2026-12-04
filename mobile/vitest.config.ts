import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vitest/config';

// Behaviour tests run real src/ code. Regex "contract" tests stay on node --test (tests/contract).
export default defineConfig({
    resolve: {alias: {'@': fileURLToPath(new URL('./src', import.meta.url))}},
    test: {
        include: ['tests/unit/**/*.test.{ts,tsx,mjs}'],
        environment: 'node',
        restoreMocks: true,
        unstubGlobals: true,
        coverage: {
            provider: 'v8',
            include: ['src/{api,forms,hooks,lib,utils,shared}/**/*.{ts,tsx}'],
            exclude: ['src/**/*.d.ts', 'src/messages/**'],
            reporter: ['text-summary', 'json-summary'],
        },
    },
});
