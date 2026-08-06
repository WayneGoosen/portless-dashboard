import path from 'node:path'

import { defineConfig, devices } from '@playwright/test'

const PORT = 7788
const BASE_URL = `http://127.0.0.1:${PORT}`

/** Fixture state directory — the suite never touches the real ~/.portless. */
export const FIXTURE_DIR = path.join(process.cwd(), '.portless-dashboard', 'e2e-state')

export default defineConfig({
  testDir: './tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  // The suite mutates one shared fixture state directory, so it must not
  // interleave: parallel workers would see each other's routes.json writes.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'line' : [['list']],
  timeout: 60_000,
  expect: { timeout: 15_000 },

  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],

  webServer: {
    command: 'npm run build && npm run start',
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: 'pipe',
    stderr: 'pipe',
    env: {
      PORT: String(PORT),
      HOSTNAME: '127.0.0.1',
      // Build somewhere else entirely, so running the suite never clobbers the
      // `.next` a locally installed background service is serving from.
      NEXT_DIST_DIR: '.next-e2e',
      // Point the dashboard at fixture state, and at a CLI stub so the
      // mutation tests never invoke the developer's real portless install.
      PORTLESS_DIR: FIXTURE_DIR,
      PORTLESS_BIN: path.join(process.cwd(), 'tests', 'e2e', 'fake-portless.mjs'),
      NODE_ENV: 'production',
    },
  },
})
