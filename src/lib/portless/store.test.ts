import { describe, expect, it } from 'vitest'

import { isRouteAlive, normaliseRoute, parseRoutesFile, routeUrl } from './store'

describe('normaliseRoute', () => {
  it('accepts a minimal entry', () => {
    expect(normaliseRoute({ hostname: 'app.localhost', port: 3000, pid: 42 })).toEqual({
      hostname: 'app.localhost',
      port: 3000,
      pid: 42,
    })
  })

  it('carries through tailscale metadata when present', () => {
    const route = normaliseRoute({
      hostname: 'app.localhost',
      port: 3000,
      pid: 1,
      tailscaleUrl: 'https://box.ts.net',
      tailscaleFunnel: true,
      tailscaleHttpsPort: 443,
    })
    expect(route).toMatchObject({
      tailscaleUrl: 'https://box.ts.net',
      tailscaleFunnel: true,
      tailscaleHttpsPort: 443,
    })
  })

  it('defaults a missing pid to 0, marking a static alias', () => {
    expect(normaliseRoute({ hostname: 'a.localhost', port: 80 })?.pid).toBe(0)
  })

  it.each<[unknown, string]>([
    [{ port: 3000, pid: 0 }, 'no hostname'],
    [{ hostname: '', port: 3000, pid: 0 }, 'an empty hostname'],
    [{ hostname: 'a.localhost', port: 0, pid: 0 }, 'port 0'],
    [{ hostname: 'a.localhost', port: 70000, pid: 0 }, 'an out-of-range port'],
    [{ hostname: 'a.localhost', port: 3000.5, pid: 0 }, 'a fractional port'],
    [{ hostname: 'a.localhost', port: '3000', pid: 0 }, 'a string port'],
    [null, 'null'],
    ['nope', 'a string'],
  ])('rejects %j (%s)', (input) => {
    expect(normaliseRoute(input)).toBeNull()
  })
})

describe('parseRoutesFile', () => {
  it('keeps aliases, whose pid of 0 has no owning process', () => {
    const routes = parseRoutesFile(
      JSON.stringify([{ hostname: 'alias.localhost', port: 4322, pid: 0 }]),
    )
    expect(routes).toHaveLength(1)
    expect(routes[0].pid).toBe(0)
  })

  it('keeps a route owned by this live process', () => {
    const routes = parseRoutesFile(
      JSON.stringify([{ hostname: 'live.localhost', port: 3000, pid: process.pid }]),
    )
    expect(routes).toHaveLength(1)
  })

  it('drops a route whose owning process is gone', () => {
    // PID 2^22 is above the default pid_max on macOS and Linux.
    const routes = parseRoutesFile(
      JSON.stringify([{ hostname: 'dead.localhost', port: 3000, pid: 4194303 }]),
    )
    expect(routes).toEqual([])
  })

  it('drops malformed entries but keeps the good ones', () => {
    const routes = parseRoutesFile(
      JSON.stringify([{ hostname: 'ok.localhost', port: 3000, pid: 0 }, { nope: true }, 7]),
    )
    expect(routes.map((route) => route.hostname)).toEqual(['ok.localhost'])
  })

  it.each(['', 'not json', '{}', 'null', '[', '"a string"'])(
    'returns an empty list for %j rather than throwing',
    (input) => {
      expect(parseRoutesFile(input)).toEqual([])
    },
  )
})

describe('isRouteAlive', () => {
  it('treats pid 0 as alive because it denotes an alias', () => {
    expect(isRouteAlive(0)).toBe(true)
  })

  it('detects the current process', () => {
    expect(isRouteAlive(process.pid)).toBe(true)
  })

  it('rejects a nonsensical pid', () => {
    expect(isRouteAlive(-1)).toBe(false)
    expect(isRouteAlive(1.5)).toBe(false)
  })
})

describe('routeUrl', () => {
  it('omits the port when it is the protocol default', async () => {
    await expect(routeUrl('app.localhost', 443, true)).resolves.toBe('https://app.localhost')
    await expect(routeUrl('app.localhost', 80, false)).resolves.toBe('http://app.localhost')
  })

  it('includes a non-default port', async () => {
    await expect(routeUrl('app.localhost', 8443, true)).resolves.toBe('https://app.localhost:8443')
  })
})
