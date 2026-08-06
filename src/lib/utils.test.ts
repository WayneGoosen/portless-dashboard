import { describe, expect, it } from 'vitest'

import { formatDuration, formatPath } from './utils'

describe('formatDuration', () => {
  it.each([
    [0, '0s'],
    [45_000, '45s'],
    [59_999, '59s'],
    [60_000, '1m'],
    [3_540_000, '59m'],
    [3_600_000, '1h'],
    [4_800_000, '1h 20m'],
    [86_400_000, '1d'],
    [100_800_000, '1d 4h'],
  ])('formats %ims as %s', (ms, expected) => {
    expect(formatDuration(ms)).toBe(expected)
  })

  it.each([null, -1, Number.NaN, Number.POSITIVE_INFINITY])('returns null for %s', (input) => {
    expect(formatDuration(input)).toBeNull()
  })
})

describe('formatPath', () => {
  const home = '/Users/wayne'

  it('abbreviates the home directory', () => {
    expect(formatPath('/Users/wayne/dev', home)).toBe('~/dev')
  })

  it('elides the middle of a deep path', () => {
    expect(formatPath('/Users/wayne/Documents/development/GitHub/finance-app', home)).toBe(
      '~/…/GitHub/finance-app',
    )
  })

  it('leaves a short absolute path alone', () => {
    expect(formatPath('/srv/app')).toBe('/srv/app')
  })

  it('elides a deep path outside home', () => {
    expect(formatPath('/var/www/sites/example/current')).toBe('/…/example/current')
  })

  it('returns null for no path', () => {
    expect(formatPath(null, home)).toBeNull()
  })
})
