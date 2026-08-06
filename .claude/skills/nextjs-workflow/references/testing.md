# Testing — Vitest + Playwright

## Vitest config

### `vitest.config.ts`
```ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
})
```

### `vitest.setup.ts`
```ts
import '@testing-library/jest-dom/vitest'
```

## What to test (Vitest)

**Always**:
- Pure functions in `src/services/`, `src/lib/`
- Hooks with non-trivial logic
- Data transformation / formatting utilities
- Validation logic

**Sometimes**:
- Components with conditional rendering or state (test via user interactions, not internals)

**Never**:
- Server Components with side effects (use Playwright instead)
- Trivial getters/setters
- Implementation details

### Example: pure function test

```ts
// src/services/wordCount.test.ts
import { describe, expect, it } from 'vitest'
import { countWords } from './wordCount'

describe('countWords', () => {
  it('returns 0 for empty string', () => {
    expect(countWords('')).toBe(0)
  })
  it('ignores leading/trailing whitespace', () => {
    expect(countWords('  hello world  ')).toBe(2)
  })
  it('handles multiple spaces', () => {
    expect(countWords('hello   world')).toBe(2)
  })
})
```

### Example: component test

```tsx
// src/components/atoms/Button.test.tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './Button'

describe('Button', () => {
  it('fires onClick', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Go</Button>)
    await userEvent.click(screen.getByRole('button', { name: 'Go' }))
    expect(onClick).toHaveBeenCalledOnce()
  })
})
```

## Playwright config

### `playwright.config.ts`
```ts
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
})
```

## What to test (Playwright)

Critical user flows end-to-end:
- Signup → email verify → first-time onboarding
- Login (email/password + OAuth)
- Core feature happy path (create → read → update → delete)
- Auth-gated routes redirect to login when signed out

### Example: login flow

```ts
// tests/e2e/login.spec.ts
import { test, expect } from '@playwright/test'

test('logged-out user is redirected from /dashboard to /login', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login/)
})

test('user can log in and see dashboard', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill('test@example.com')
  await page.getByLabel('Password').fill('password123')
  await page.getByRole('button', { name: /sign in/i }).click()
  await expect(page).toHaveURL(/\/dashboard/)
  await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible()
})
```

## Test data & auth in E2E

Options for authenticated E2E tests:
1. **Seed a test user** via a Playwright global setup that calls Supabase admin API once.
2. **Storage state**: log in once, save cookies/localStorage to `storage/authenticated.json`, reuse across tests.
3. **Bypass** via a test-only API route guarded by `process.env.NODE_ENV === 'test'` or a secret header.

### Storage state pattern

```ts
// tests/e2e/auth.setup.ts
import { test as setup } from '@playwright/test'

setup('authenticate', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill(process.env.TEST_USER_EMAIL!)
  await page.getByLabel('Password').fill(process.env.TEST_USER_PASSWORD!)
  await page.getByRole('button', { name: /sign in/i }).click()
  await page.waitForURL(/\/dashboard/)
  await page.context().storageState({ path: 'tests/e2e/.auth/user.json' })
})
```

Then in `playwright.config.ts`, add a project that depends on `auth.setup.ts` and uses `storageState`.

## Testing tips

- Prefer `getByRole`, `getByLabel`, `getByText` over test IDs — they test what users see.
- Use `expect(...).toBeVisible()` not `toBeInTheDocument()` for Playwright.
- Keep tests independent — each test should set up its own state.
- Tests should run in any order.
- Avoid sleeping — use Playwright's auto-waiting (`expect(...).toHaveText(...)`) or `waitForURL`.
