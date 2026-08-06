import { expect, test } from '@playwright/test'

import { seedStateDir, startFakeApp, writeRoutes } from './fixture'

/**
 * This dashboard reads local state and spawns processes, so the two guards
 * below are load-bearing rather than defence in depth.
 */

test('rejects a request whose Host is not a local name', async ({ request, baseURL }) => {
  // A DNS-rebinding attack arrives at the right socket with the wrong Host.
  const response = await request.get(`${baseURL}/`, {
    headers: { host: 'attacker.example.com' },
    maxRedirects: 0,
  })
  expect(response.status()).toBe(403)
})

test('serves normally for a local Host', async ({ request, baseURL }) => {
  const response = await request.get(`${baseURL}/`, { headers: { host: 'dashboard.localhost' } })
  expect(response.status()).toBe(200)
})

test.describe('route param guards', () => {
  test.beforeEach(() => seedStateDir([]))
  test.afterEach(() => seedStateDir([]))

  test('refuses to fetch a hostname that is not a registered route', async ({ request }) => {
    // Without the lookup guard this would be an arbitrary-URL fetcher.
    for (const target of [
      'evil.example.com',
      'http%3A%2F%2Fevil.example.com',
      '169.254.169.254',
      '..%2F..%2Fetc%2Fpasswd',
    ]) {
      expect((await request.get(`/api/favicon/${target}`)).status()).toBe(404)
    }
  })

  test('serves a favicon only for a registered route', async ({ request }) => {
    const app = await startFakeApp({ title: 'Has Favicon' })
    try {
      writeRoutes([{ hostname: 'iconned.localhost', port: app.port, pid: 0 }])

      const allowed = await request.get('/api/favicon/iconned.localhost')
      expect(allowed.status()).toBe(200)
      expect(allowed.headers()['content-type']).toContain('image/')

      const denied = await request.get('/api/favicon/unregistered.localhost')
      expect(denied.status()).toBe(404)
    } finally {
      await app.close()
    }
  })
})
