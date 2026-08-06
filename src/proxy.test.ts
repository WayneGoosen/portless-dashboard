import { describe, expect, it } from 'vitest'

import { isAllowedHost } from './proxy'

describe('isAllowedHost', () => {
  it.each([
    'localhost',
    'localhost:7717',
    '127.0.0.1',
    '127.0.0.1:3000',
    '[::1]:7717',
    'dashboard.localhost',
    'api.myapp.localhost',
    'myapp.test',
    'MyApp.Localhost',
  ])('allows %j', (host) => {
    expect(isAllowedHost(host)).toBe(true)
  })

  // Rejecting these is what stops a public DNS name pointed at this machine
  // from reaching a dashboard that reads local state and spawns processes.
  it.each([
    ['evil.com', 'a public domain'],
    ['localhost.evil.com', 'a lookalike suffix'],
    ['192.168.1.50:7717', 'a LAN address'],
    ['10.0.0.1', 'a private range address'],
    ['attacker.io:7717', 'a rebinding host'],
    ['notlocalhost', 'a bare name'],
    ['localhost.evil.test.com', 'a nested lookalike'],
    ['', 'an empty host'],
  ])('rejects %j (%s)', (host) => {
    expect(isAllowedHost(host)).toBe(false)
  })

  it('rejects a missing Host header', () => {
    expect(isAllowedHost(null)).toBe(false)
  })
})
