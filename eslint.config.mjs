import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

/**
 * Next.js 16 ships `eslint-config-next` as native flat config, so this no
 * longer goes through FlatCompat — wrapping the v16 config in `extends()`
 * throws on a circular structure.
 */
export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([
    // Defaults of eslint-config-next, which must be restated when overriding.
    '.next/**',
    // The E2E suite's separate build output.
    '.next-e2e/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Ours.
    'node_modules/**',
    'playwright-report/**',
    'test-results/**',
    '.portless-dashboard/**',
    // MkDocs build output — generated HTML/JS, not ours to lint.
    'site/**',
  ]),
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
])
