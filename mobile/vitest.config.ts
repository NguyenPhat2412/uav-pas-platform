import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vitest/config';

const alias = {'@': fileURLToPath(new URL('./src', import.meta.url))};

// Behaviour tests run real src/ code. Regex "contract" tests stay on node --test (tests/contract).
export default defineConfig({
    resolve: {alias},
    test: {
        restoreMocks: true,
        unstubGlobals: true,
        projects: [
            {
                resolve: {alias},
                test: {
                    name: 'unit',
                    include: ['tests/unit/**/*.test.{ts,tsx,mjs}'],
                    environment: 'node',
                    restoreMocks: true,
                    unstubGlobals: true,
                },
            },
            {
                // Components render through react-native-web into jsdom; native-only modules are mocked in setup.
                resolve: {
                    alias: [
                        {find: '@', replacement: alias['@']},
                        {find: /^react-native$/, replacement: 'react-native-web'},
                    ],
                },
                define: {__DEV__: 'false'},
                test: {
                    name: 'component',
                    include: ['tests/component/**/*.test.tsx'],
                    environment: 'jsdom',
                    setupFiles: ['tests/component/_setup/setup.tsx'],
                    restoreMocks: true,
                    unstubGlobals: true,
                },
            },
        ],
        coverage: {
            provider: 'v8',
            // Every source file counts, tested or not, so the number cannot be inflated by test files.
            include: ['src/**/*.{ts,tsx}'],
            exclude: ['src/**/*.d.ts', 'src/messages/**'],
            reporter: ['text-summary', 'json-summary', 'lcov'],
            thresholds: {
                lines: 66,
                'src/api/**': {lines: 98},
                'src/forms/**': {lines: 98},
                'src/utils/**': {lines: 96},
                'src/lib/**': {lines: 95},
                'src/shared/**': {lines: 96},
                'src/hooks/**': {lines: 89},
            },
        },
    },
});
