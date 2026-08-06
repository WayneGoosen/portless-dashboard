import { describe, expect, it } from 'vitest'

import { parseEtime, parseLsofCwd } from './process'

describe('parseEtime', () => {
  it('parses MM:SS', () => {
    expect(parseEtime('05:30')).toBe(330_000)
  })

  it('parses HH:MM:SS', () => {
    expect(parseEtime('01:18:03')).toBe((3600 + 18 * 60 + 3) * 1000)
  })

  it('parses DD-HH:MM:SS', () => {
    expect(parseEtime('2-03:04:05')).toBe((2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000)
  })

  it('tolerates the leading whitespace ps pads with', () => {
    expect(parseEtime('   12:00 ')).toBe(720_000)
  })

  it.each(['', '   ', 'abc', '1', '1:2:3:4', 'x-01:00:00'])('returns null for %j', (input) => {
    expect(parseEtime(input)).toBeNull()
  })
})

describe('parseLsofCwd', () => {
  it('picks the path field out of lsof -Fn output', () => {
    const output = 'p49385\nfcwd\nn/Users/wayne/Documents/development/GitHub/finance-app\n'
    expect(parseLsofCwd(output)).toBe('/Users/wayne/Documents/development/GitHub/finance-app')
  })

  it('returns null when no path field is present', () => {
    expect(parseLsofCwd('p49385\nfcwd\n')).toBeNull()
    expect(parseLsofCwd('')).toBeNull()
  })

  it('ignores non-path n-fields', () => {
    expect(parseLsofCwd('p1\nnnot-a-path\n')).toBeNull()
  })
})
