import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Playwright specs live in tests/e2e and are run by `npm run test:e2e`.
    exclude: ['node_modules/**', 'tests/e2e/**'],
  },
})
