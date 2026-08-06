import { expect, test } from '@playwright/test'

import { startFakeApp, seedStateDir, writeRoutes, readRoutes, type FakeApp } from './fixture'

const card = (hostname: string) => `[data-testid="route-card"][data-hostname="${hostname}"]`

const apps: FakeApp[] = []

async function launchApp(...args: Parameters<typeof startFakeApp>) {
  const app = await startFakeApp(...args)
  apps.push(app)
  return app
}

test.beforeEach(() => {
  seedStateDir([])
})

test.afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()))
  seedStateDir([])
})

test('shows an empty state when no routes are registered', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('empty-state')).toBeVisible()
  await expect(page.getByTestId('route-summary')).toContainText('0 routes')
})

test('renders a card per route with live health and metadata', async ({ page }) => {
  const app = await launchApp({ title: 'Checkout Service', poweredBy: 'Next.js' })
  writeRoutes([
    { hostname: 'checkout.localhost', port: app.port, pid: 0 },
    // Port 1 is privileged and unbound in the test environment.
    { hostname: 'ghost.localhost', port: 1, pid: 0 },
  ])

  await page.goto('/')

  const checkout = page.locator(card('checkout.localhost'))
  await expect(checkout).toHaveAttribute('data-status', 'up')
  await expect(checkout).toContainText('Checkout Service')
  // The badge is uppercased with CSS, so the DOM text keeps its original case.
  await expect(checkout).toContainText('Next.js')
  await expect(checkout).toContainText(`:${app.port}`)
  await expect(checkout.getByTestId('latency')).toBeVisible()

  // A route pointing at nothing must settle on `down`, not flap.
  await expect(page.locator(card('ghost.localhost'))).toHaveAttribute('data-status', 'down', {
    timeout: 20_000,
  })

  await expect(page.getByTestId('route-summary')).toContainText('2 routes')
  await expect(page.getByTestId('route-summary')).toContainText('1 up')
})

test('follows a same-origin redirect to read the real page title', async ({ page }) => {
  const app = await launchApp({ title: 'Landing Page', redirectTo: '/dashboard' })
  writeRoutes([{ hostname: 'redirects.localhost', port: app.port, pid: 0 }])

  await page.goto('/')
  await expect(page.locator(card('redirects.localhost'))).toContainText('Landing Page')
})

test('streams a newly registered route in without a reload', async ({ page }) => {
  const app = await launchApp({ title: 'Original' })
  writeRoutes([{ hostname: 'original.localhost', port: app.port, pid: 0 }])

  await page.goto('/')
  await expect(page.locator(card('original.localhost'))).toBeVisible()
  await expect(page.getByTestId('stream-state')).toHaveAttribute('data-state', 'live')

  // Anchor the assertion: prove the page never navigated.
  await page.evaluate(() => {
    ;(window as unknown as { __noReload: boolean }).__noReload = true
  })

  const late = await launchApp({ title: 'Arrived Later' })
  writeRoutes([
    { hostname: 'original.localhost', port: app.port, pid: 0 },
    { hostname: 'late.localhost', port: late.port, pid: 0 },
  ])

  const lateCard = page.locator(card('late.localhost'))
  await expect(lateCard).toBeVisible()
  await expect(lateCard).toHaveAttribute('data-status', 'up')
  await expect(lateCard).toContainText('Arrived Later')

  expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(
    true,
  )
})

test('streams a removed route out without a reload', async ({ page }) => {
  const app = await launchApp({ title: 'Temporary' })
  writeRoutes([{ hostname: 'temp.localhost', port: app.port, pid: 0 }])

  await page.goto('/')
  await expect(page.locator(card('temp.localhost'))).toBeVisible()

  writeRoutes([])
  await expect(page.locator(card('temp.localhost'))).toHaveCount(0)
  await expect(page.getByTestId('empty-state')).toBeVisible()
})

test('flips a card to down when its dev server stops', async ({ page }) => {
  const app = await launchApp({ title: 'Will Stop' })
  writeRoutes([{ hostname: 'stopping.localhost', port: app.port, pid: 0 }])

  await page.goto('/')
  const stopping = page.locator(card('stopping.localhost'))
  await expect(stopping).toHaveAttribute('data-status', 'up')

  await app.close()
  apps.splice(apps.indexOf(app), 1)

  // The failure threshold holds it at `starting` for one sweep before `down`.
  await expect(stopping).toHaveAttribute('data-status', 'down', { timeout: 20_000 })
  await expect(page.getByTestId('route-summary')).toContainText('0 up')
})

/**
 * Regression guard for recursive self-probing: when the dashboard is itself a
 * portless route, probing it renders this page, whose render starts another
 * sweep, which probes again. One chain per sweep, growing without bound.
 */
test('never health-probes its own route', async ({ page, baseURL, request }) => {
  const selfPort = Number(new URL(baseURL!).port)
  const other = await launchApp({ title: 'Another App' })

  writeRoutes([
    { hostname: 'dashboard.localhost', port: selfPort, pid: 0 },
    { hostname: 'other.localhost', port: other.port, pid: 0 },
  ])

  await page.goto('/')

  const self = page.locator(card('dashboard.localhost'))
  await expect(self).toHaveAttribute('data-status', 'up')
  await expect(self).toContainText('this app')

  // The probe is what measures latency, so its absence on the self card — next
  // to its presence on a normally probed card — is direct evidence of the skip.
  await expect(page.locator(card('other.localhost')).getByTestId('latency')).toBeVisible()
  await expect(self.getByTestId('latency')).toHaveCount(0)

  // Span several 3s sweeps. Under recursion each sweep spawns a chain that
  // renders this page repeatedly, and the server stops answering promptly.
  await page.waitForTimeout(10_000)

  const started = Date.now()
  const response = await request.get('/', { timeout: 5_000 })
  expect(response.status()).toBe(200)
  expect(Date.now() - started).toBeLessThan(5_000)
  await expect(self).toHaveAttribute('data-status', 'up')
})

test('surfaces /etc/hosts drift as a copyable command', async ({ page }) => {
  const app = await launchApp()
  writeRoutes([{ hostname: 'nohosts.localhost', port: app.port, pid: 0 }])

  await page.goto('/')

  // The fixture routes are never written to /etc/hosts, so drift is expected.
  const banner = page.getByTestId('drift-banner')
  await expect(banner).toBeVisible()
  await expect(banner).toContainText('sudo portless hosts sync')
  await expect(page.locator(card('nohosts.localhost'))).toContainText('no hosts entry')
})

test('reports proxy daemon state from the state directory', async ({ page }) => {
  await page.goto('/')
  const status = page.getByTestId('proxy-status')
  await expect(status).toContainText(':443')
  await expect(status).toContainText('https/2')
  await expect(status).toContainText('trusted')
  // No proxy.pid in the fixture, so the daemon must read as stopped.
  await expect(page.getByTestId('proxy-running')).toHaveText('stopped')
})

test('registers an alias through the CLI and streams it in', async ({ page }) => {
  const app = await launchApp({ title: 'Aliased App' })
  await page.goto('/')

  await page.getByLabel('Alias name').fill('docker-api')
  await page.getByLabel('Target port').fill(String(app.port))
  await page.getByRole('button', { name: 'Add alias' }).click()

  await expect(page.getByTestId('action-feedback')).toContainText('Registered docker-api.localhost')
  await expect(page.locator(card('docker-api.localhost'))).toBeVisible()
  expect(readRoutes().map((route) => route.hostname)).toContain('docker-api.localhost')
})

test('rejects an alias name containing shell metacharacters', async ({ page }) => {
  await page.goto('/')

  // The input has a pattern attribute, so bypass it the way a crafted request
  // would and confirm the server-side check is what actually holds.
  await page.getByLabel('Alias name').evaluate((input) => {
    const field = input as HTMLInputElement
    field.removeAttribute('pattern')
    field.value = 'evil; rm -rf /'
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await page.getByLabel('Target port').fill('3000')
  await page.getByRole('button', { name: 'Add alias' }).click()

  await expect(page.getByTestId('action-feedback')).toContainText('may contain only')
  expect(readRoutes()).toEqual([])
})
