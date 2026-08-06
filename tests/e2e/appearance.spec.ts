import { expect, test, type Page } from '@playwright/test'

import { seedStateDir, startFakeApp, writeRoutes, type FakeApp } from './fixture'

const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
] as const

const apps: FakeApp[] = []

async function seedBusyDashboard() {
  // Enough routes and long enough names to push the layout.
  for (const title of ['Storefront', 'Admin Console', 'Docs Site']) {
    apps.push(await startFakeApp({ title }))
  }
  writeRoutes([
    { hostname: 'storefront.localhost', port: apps[0].port, pid: 0 },
    { hostname: 'admin.internal-tools.localhost', port: apps[1].port, pid: 0 },
    { hostname: 'docs.localhost', port: apps[2].port, pid: 0 },
    { hostname: 'offline-service.localhost', port: 1, pid: 0 },
  ])
}

/** The page may scroll vertically, but never horizontally. */
async function horizontalOverflow(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement
    return root.scrollWidth - root.clientWidth
  })
}

test.beforeEach(async () => {
  seedStateDir([])
  await seedBusyDashboard()
})

test.afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()))
  seedStateDir([])
})

for (const viewport of VIEWPORTS) {
  test(`lays out without horizontal overflow at ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/')
    await expect(page.locator('[data-testid="route-card"]').first()).toBeVisible()

    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1)

    // Every control must remain reachable, not merely present.
    await expect(page.getByLabel('Alias name')).toBeVisible()
    await expect(page.getByLabel('Target port')).toBeVisible()
    await expect(page.getByRole('button', { name: /Add/ })).toBeVisible()
    await expect(page.getByTestId('stream-state')).toBeVisible()
    await expect(page.getByTestId('route-summary')).toBeVisible()
  })
}

test('stacks to a single column on mobile and widens on desktop', async ({ page }) => {
  const columnCount = () =>
    page.evaluate(() => {
      const grid = document.querySelector('[data-testid="route-grid"]')
      if (!grid) return 0
      return getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length
    })

  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await expect(page.locator('[data-testid="route-card"]').first()).toBeVisible()
  expect(await columnCount()).toBe(1)

  await page.setViewportSize({ width: 768, height: 1024 })
  expect(await columnCount()).toBe(2)

  await page.setViewportSize({ width: 1440, height: 900 })
  expect(await columnCount()).toBe(3)
})

test('cards stay legible on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')

  const card = page.locator('[data-hostname="admin.internal-tools.localhost"]')
  await expect(card).toBeVisible()

  // A card must never be wider than the viewport, however long its hostname.
  const box = await card.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.width).toBeLessThanOrEqual(375)
  expect(box!.x).toBeGreaterThanOrEqual(0)
})

test.describe('theme', () => {
  test('follows the system preference on first visit', async ({ browser }) => {
    const dark = await browser.newContext({ colorScheme: 'dark' })
    const darkPage = await dark.newPage()
    await darkPage.goto('/')
    await expect(darkPage.locator('html')).not.toHaveClass(/light/)
    await dark.close()

    const light = await browser.newContext({ colorScheme: 'light' })
    const lightPage = await light.newPage()
    await lightPage.goto('/')
    await expect(lightPage.locator('html')).toHaveClass(/light/)
    await light.close()
  })

  test('toggles and remembers the choice across a reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/')
    await expect(page.locator('html')).not.toHaveClass(/light/)

    await page.getByRole('button', { name: 'Switch to light theme' }).click()
    await expect(page.locator('html')).toHaveClass(/light/)

    // The inline layout script must re-apply it before first paint.
    await page.reload()
    await expect(page.locator('html')).toHaveClass(/light/)

    await page.getByRole('button', { name: 'Switch to dark theme' }).click()
    await expect(page.locator('html')).not.toHaveClass(/light/)
    await page.reload()
    await expect(page.locator('html')).not.toHaveClass(/light/)
  })

  test('renders readable text in both themes', async ({ page }) => {
    await page.goto('/')

    const readColours = () =>
      page.evaluate(() => {
        const body = getComputedStyle(document.body)
        return { fg: body.color, bg: body.backgroundColor }
      })

    await page.getByRole('button', { name: /Switch to (light|dark) theme/ }).click()
    const first = await readColours()

    await page.getByRole('button', { name: /Switch to (light|dark) theme/ }).click()
    const second = await readColours()

    // Both tokens must actually flip, not just one.
    expect(first.fg).not.toBe(second.fg)
    expect(first.bg).not.toBe(second.bg)
  })
})
