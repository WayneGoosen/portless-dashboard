import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { isSelfRoute, selfHostname, selfPort } from './self'

const original = { url: process.env.PORTLESS_URL, port: process.env.PORT }

beforeEach(() => {
  delete process.env.PORTLESS_URL
  delete process.env.PORT
})

afterEach(() => {
  process.env.PORTLESS_URL = original.url
  process.env.PORT = original.port
  if (original.url === undefined) delete process.env.PORTLESS_URL
  if (original.port === undefined) delete process.env.PORT
})

describe('selfHostname', () => {
  it('reads the hostname portless exports', () => {
    process.env.PORTLESS_URL = 'https://dashboard.localhost'
    expect(selfHostname()).toBe('dashboard.localhost')
  })

  it('ignores a port in the URL', () => {
    process.env.PORTLESS_URL = 'https://dashboard.localhost:8443'
    expect(selfHostname()).toBe('dashboard.localhost')
  })

  it('returns null when unset or unparseable', () => {
    expect(selfHostname()).toBeNull()
    process.env.PORTLESS_URL = 'not a url'
    expect(selfHostname()).toBeNull()
  })
})

describe('selfPort', () => {
  it('reads PORT', () => {
    process.env.PORT = '4878'
    expect(selfPort()).toBe(4878)
  })

  it('returns null for a missing or junk PORT', () => {
    expect(selfPort()).toBeNull()
    process.env.PORT = 'abc'
    expect(selfPort()).toBeNull()
  })
})

/**
 * Regression guard. Without this check the dashboard probes its own route:
 * the probe renders the page, the render starts a sweep, the sweep probes
 * again — one chain per sweep, growing without bound until the server dies.
 */
describe('isSelfRoute', () => {
  it('matches the dashboard route by hostname', () => {
    process.env.PORTLESS_URL = 'https://dashboard.localhost'
    process.env.PORT = '4878'
    expect(isSelfRoute({ hostname: 'dashboard.localhost', port: 9999 })).toBe(true)
  })

  it('matches by port when portless did not export a URL', () => {
    process.env.PORT = '4878'
    expect(isSelfRoute({ hostname: 'anything.localhost', port: 4878 })).toBe(true)
  })

  it('does not match another app', () => {
    process.env.PORTLESS_URL = 'https://dashboard.localhost'
    process.env.PORT = '4878'
    expect(isSelfRoute({ hostname: 'finance-app.localhost', port: 4727 })).toBe(false)
  })

  it('matches nothing when the dashboard is not running under portless', () => {
    expect(isSelfRoute({ hostname: 'dashboard.localhost', port: 4878 })).toBe(false)
  })

  it('is case-insensitive on the hostname', () => {
    process.env.PORTLESS_URL = 'https://dashboard.localhost'
    expect(isSelfRoute({ hostname: 'Dashboard.Localhost', port: 1 })).toBe(true)
  })
})
