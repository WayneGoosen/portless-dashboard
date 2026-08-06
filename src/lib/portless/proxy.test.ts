import { describe, expect, it } from 'vitest'

import { diffHosts } from './proxy'

describe('diffHosts', () => {
  it('reports no drift when both sides agree', () => {
    expect(diffHosts(['a.localhost', 'b.localhost'], ['a.localhost', 'b.localhost'])).toEqual({
      missing: [],
      stale: [],
    })
  })

  it('flags a route with no hosts entry', () => {
    expect(diffHosts(['a.localhost', 'b.localhost'], ['a.localhost'])).toEqual({
      missing: ['b.localhost'],
      stale: [],
    })
  })

  it('flags a hosts entry with no route', () => {
    expect(diffHosts(['a.localhost'], ['a.localhost', 'gone.localhost'])).toEqual({
      missing: [],
      stale: ['gone.localhost'],
    })
  })

  it('handles drift in both directions at once', () => {
    expect(diffHosts(['new.localhost'], ['old.localhost'])).toEqual({
      missing: ['new.localhost'],
      stale: ['old.localhost'],
    })
  })

  it('treats an empty hosts block as every route missing', () => {
    expect(diffHosts(['a.localhost'], []).missing).toEqual(['a.localhost'])
  })
})
