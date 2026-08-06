import { describe, expect, it } from 'vitest'

import {
  FAILURE_THRESHOLD,
  detectFramework,
  parseTitleAndIcon,
  reconcileStatus,
  sameOriginRedirect,
} from './health'

const BASE = 'http://127.0.0.1:3000'

describe('parseTitleAndIcon', () => {
  it('extracts the title and resolves a relative icon href', () => {
    const html = `
      <html><head>
        <title>My Dev Server</title>
        <link rel="icon" href="/assets/icon.svg" />
      </head><body></body></html>`

    expect(parseTitleAndIcon(html, BASE)).toEqual({
      title: 'My Dev Server',
      faviconUrl: `${BASE}/assets/icon.svg`,
    })
  })

  it('decodes entities and collapses whitespace in the title', () => {
    const html = '<title>\n  Acme &amp; Co &#8212;\n  Dashboard\n</title>'
    expect(parseTitleAndIcon(html, BASE).title).toBe('Acme & Co — Dashboard')
  })

  it('prefers a plain icon over an apple-touch-icon', () => {
    const html = `
      <link rel="apple-touch-icon" href="/apple.png">
      <link rel="shortcut icon" href="/real.ico">`
    expect(parseTitleAndIcon(html, BASE).faviconUrl).toBe(`${BASE}/real.ico`)
  })

  it('falls back to /favicon.ico when nothing is declared', () => {
    expect(parseTitleAndIcon('<html><head></head></html>', BASE)).toEqual({
      title: null,
      faviconUrl: `${BASE}/favicon.ico`,
    })
  })

  it('tolerates HTML truncated mid-head', () => {
    const html = '<html><head><title>Half a doc</title><link rel="icon" href="/i.png"'
    expect(parseTitleAndIcon(html, BASE).title).toBe('Half a doc')
  })

  it('keeps an absolute cross-origin icon href intact for the caller to judge', () => {
    const html = '<link rel="icon" href="https://cdn.example.com/i.png">'
    expect(parseTitleAndIcon(html, BASE).faviconUrl).toBe('https://cdn.example.com/i.png')
  })
})

describe('detectFramework', () => {
  it('reads the x-powered-by header', () => {
    expect(detectFramework({ 'x-powered-by': 'Next.js' }, '')).toBe('Next.js')
    expect(detectFramework({ 'x-powered-by': 'Express' }, '')).toBe('Express')
  })

  it('falls back to HTML markers', () => {
    expect(detectFramework({}, '<script src="/@vite/client"></script>')).toBe('Vite')
    expect(detectFramework({}, '<div id="__nuxt__"></div>')).toBe('Nuxt')
    expect(detectFramework({}, '<astro-island></astro-island>')).toBe('Astro')
  })

  it('prefers the more specific signature when several could match', () => {
    // A Next.js page also contains id="root"-style React markers.
    const html = '<div id="__next"></div><script src="/_next/static/chunks/main.js"></script>'
    expect(detectFramework({}, html)).toBe('Next.js')
  })

  it('returns null for an unrecognised server', () => {
    expect(detectFramework({}, '<html><body>hello</body></html>')).toBeNull()
  })
})

describe('reconcileStatus', () => {
  it('reports up and starting immediately', () => {
    expect(reconcileStatus('up', 0)).toBe('up')
    expect(reconcileStatus('starting', 5)).toBe('starting')
  })

  it('holds a route at starting until it crosses the failure threshold', () => {
    expect(reconcileStatus('down', 1)).toBe('starting')
    expect(reconcileStatus('down', FAILURE_THRESHOLD)).toBe('down')
    expect(reconcileStatus('down', FAILURE_THRESHOLD + 3)).toBe('down')
  })
})

describe('sameOriginRedirect', () => {
  const redirect = (status: number, location: string | null) => ({
    status,
    headers: { get: () => location },
  })

  it('resolves a relative same-origin Location', () => {
    expect(sameOriginRedirect(redirect(307, '/dashboard'), BASE)).toBe(`${BASE}/dashboard`)
  })

  it('refuses to follow a cross-origin redirect', () => {
    expect(sameOriginRedirect(redirect(302, 'http://evil.example.com/'), BASE)).toBeNull()
    expect(sameOriginRedirect(redirect(302, 'http://127.0.0.1:9999/'), BASE)).toBeNull()
  })

  it('ignores non-redirect responses and missing headers', () => {
    expect(sameOriginRedirect(redirect(200, '/somewhere'), BASE)).toBeNull()
    expect(sameOriginRedirect(redirect(302, null), BASE)).toBeNull()
  })

  it('does not loop on a redirect back to the same URL', () => {
    expect(sameOriginRedirect(redirect(307, '/'), BASE)).toBeNull()
  })
})
