import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vitest/config';

// Behaviour tests run real src/ code. Regex "contract" tests stay on node --test (tests/contract).
export default defineConfig({
    resolve: {alias: {'@': fileURLToPath(new URL('./src', import.meta.url))}},
    test: {
        include: ['tests/unit/**/*.test.{ts,tsx,mjs}', 'tests/component/**/*.test.{ts,tsx,mjs}'],
        environment: 'node',
        restoreMocks: true,
        unstubGlobals: true,
        coverage: {
            provider: 'v8',
            // Every source file counts, tested or not, so the number cannot be inflated by test files.
            include: ['src/**/*.{ts,tsx}'],
            exclude: ['src/**/*.d.ts', 'src/messages/**'],
            reporter: ['text-summary', 'json-summary', 'lcov'],
            thresholds: {
                lines: 40,
                'src/api/**': {lines: 97},
                'src/forms/**': {lines: 97},
                'src/utils/**': {lines: 97},
                'src/lib/**': {lines: 91},
            },
        },
    },
});
