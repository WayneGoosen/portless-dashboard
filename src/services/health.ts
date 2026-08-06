import net from 'node:net'

import { FRAMEWORK_SIGNATURES } from '@/data/frameworks'
import { isSelfRoute } from '@/lib/self'
import type { PortlessRoute, RouteHealth, RouteStatus } from '@/types'

/** If this code is running, the dashboard is by definition up. */
const SELF_HEALTH = (): RouteHealth => ({
  status: 'up',
  latencyMs: null,
  httpStatus: 200,
  title: 'portless dashboard',
  faviconUrl: null,
  framework: 'Next.js',
  checkedAt: Date.now(),
})

export const TCP_TIMEOUT_MS = 600
export const HTTP_TIMEOUT_MS = 2000
export const MAX_HTML_BYTES = 64 * 1024
export const PROBE_CONCURRENCY = 8
/** Consecutive failed probes required before a route flips from up to down. */
export const FAILURE_THRESHOLD = 2

/**
 * Hold a route at `starting` until it has missed enough probes in a row.
 * Dev servers routinely stop accepting connections for a moment while they
 * restart; flipping the card straight to `down` makes the grid flicker.
 */
export function reconcileStatus(probed: RouteStatus, consecutiveFailures: number): RouteStatus {
  if (probed !== 'down') return probed
  return consecutiveFailures >= FAILURE_THRESHOLD ? 'down' : 'starting'
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  '#39': "'",
  '#x27': "'",
}

function decodeEntities(input: string): string {
  return input.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    const key = entity.toLowerCase()
    if (key in ENTITIES) return ENTITIES[key]
    if (key.startsWith('#x')) {
      const code = Number.parseInt(key.slice(2), 16)
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    if (key.startsWith('#')) {
      const code = Number.parseInt(key.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    return match
  })
}

export interface PageMeta {
  title: string | null
  faviconUrl: string | null
}

/**
 * Pull the document title and best favicon out of a (possibly truncated) HTML
 * response. Regex rather than a parser because we only ever see the first 64KB
 * and never need correctness beyond `<head>`.
 */
export function parseTitleAndIcon(html: string, baseUrl: string): PageMeta {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const rawTitle = titleMatch ? decodeEntities(titleMatch[1]).replace(/\s+/g, ' ').trim() : ''
  const title = rawTitle ? rawTitle.slice(0, 120) : null

  let best: { href: string; score: number } | null = null
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = tag.match(/\brel\s*=\s*["']?([^"'>]+)/i)?.[1]?.toLowerCase()
    const href = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1]
    if (!rel || !href || !rel.includes('icon')) continue

    // Prefer a real favicon over an Apple touch icon or a mask icon.
    const score = rel.includes('apple') || rel.includes('mask') ? 1 : 2
    if (!best || score > best.score) best = { href, score }
  }

  let faviconUrl: string | null = null
  try {
    faviconUrl = new URL(best ? best.href : '/favicon.ico', baseUrl).toString()
  } catch {
    faviconUrl = null
  }

  return { title, faviconUrl }
}

/** Identify the dev server framework from response headers and HTML markers. */
export function detectFramework(headers: Record<string, string>, html: string): string | null {
  const poweredBy = headers['x-powered-by']?.toLowerCase() ?? ''
  const haystack = html.toLowerCase()

  for (const signature of FRAMEWORK_SIGNATURES) {
    if (signature.header && poweredBy.includes(signature.header)) return signature.name
    if (signature.markers?.some((marker) => haystack.includes(marker))) return signature.name
  }
  return null
}

/** Can we open a TCP connection to the target port? */
function tcpReachable(port: number, timeoutMs = TCP_TIMEOUT_MS): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port })
    const finish = (reachable: boolean) => {
      socket.destroy()
      resolve(reachable)
    }
    socket.setTimeout(timeoutMs)
    socket.once('connect', () => finish(true))
    socket.once('timeout', () => finish(false))
    socket.once('error', () => finish(false))
  })
}

async function readCappedText(response: Response): Promise<string> {
  if (!response.body) return ''
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  const chunks: string[] = []
  let total = 0
  try {
    while (total < MAX_HTML_BYTES) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      chunks.push(decoder.decode(value, { stream: true }))
    }
  } catch {
    // A truncated body is fine — we only need <head>.
  } finally {
    await reader.cancel().catch(() => {})
  }
  return chunks.join('')
}

/**
 * Resolve a redirect target, but only when it stays on the same origin.
 * Returns null for a non-redirect, a missing Location, or a cross-origin hop.
 */
export function sameOriginRedirect(
  response: Pick<Response, 'status'> & { headers: Pick<Headers, 'get'> },
  baseUrl: string,
): string | null {
  if (response.status < 300 || response.status >= 400) return null
  const location = response.headers.get('location')
  if (!location) return null

  try {
    const target = new URL(location, baseUrl)
    const base = new URL(baseUrl)
    if (target.origin !== base.origin) return null
    // A redirect back to where we already are would loop.
    return target.toString() === base.toString() ? null : target.toString()
  } catch {
    return null
  }
}

export interface ProbeResult {
  status: RouteStatus
  latencyMs: number | null
  httpStatus: number | null
  title: string | null
  faviconUrl: string | null
  framework: string | null
}

/**
 * Probe the dev server directly on 127.0.0.1 rather than through the proxy.
 * That needs no TLS trust and correctly reports an app as up even when the
 * portless proxy itself is stopped.
 */
export async function probeRoute(port: number): Promise<ProbeResult> {
  const empty: ProbeResult = {
    status: 'down',
    latencyMs: null,
    httpStatus: null,
    title: null,
    faviconUrl: null,
    framework: null,
  }

  if (!(await tcpReachable(port))) return empty

  const baseUrl = `http://127.0.0.1:${port}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS)
  const startedAt = performance.now()

  try {
    let response = await fetch(baseUrl, {
      signal: controller.signal,
      redirect: 'manual',
      headers: { accept: 'text/html,*/*' },
      cache: 'no-store',
    })
    const latencyMs = Math.round(performance.now() - startedAt)

    // Apps that redirect `/` to a real landing route (a dashboard, a login
    // page) would otherwise report no title. Follow one hop, but only within
    // the same origin so this never becomes a general-purpose fetcher.
    const next = sameOriginRedirect(response, baseUrl)
    if (next) {
      await response.body?.cancel().catch(() => {})
      response = await fetch(next, {
        signal: controller.signal,
        redirect: 'manual',
        headers: { accept: 'text/html,*/*' },
        cache: 'no-store',
      })
    }

    const headers: Record<string, string> = {}
    response.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value
    })

    const contentType = headers['content-type'] ?? ''
    const html = contentType.includes('html') ? await readCappedText(response) : ''
    if (!html) await response.body?.cancel().catch(() => {})

    // Resolve relative icon hrefs against the page we actually landed on.
    const meta = html
      ? parseTitleAndIcon(html, next ?? baseUrl)
      : { title: null, faviconUrl: `${baseUrl}/favicon.ico` }

    return {
      status: 'up',
      latencyMs,
      httpStatus: response.status,
      title: meta.title,
      faviconUrl: meta.faviconUrl,
      framework: detectFramework(headers, html),
    }
  } catch {
    // The port accepts connections but produced no HTTP response in time —
    // almost always a dev server still compiling its first build.
    return { ...empty, status: 'starting' }
  } finally {
    clearTimeout(timer)
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let cursor = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++
      results[index] = await fn(items[index])
    }
  })
  await Promise.all(workers)
  return results
}

/**
 * Stateful wrapper around `probeRoute` that applies the failure threshold and
 * carries the last known title/favicon/framework across a restart, so cards
 * keep their identity while an app is rebuilding.
 */
export class HealthMonitor {
  private failures = new Map<string, number>()
  private lastKnown = new Map<string, Pick<ProbeResult, 'title' | 'faviconUrl' | 'framework'>>()

  async check(routes: PortlessRoute[]): Promise<Map<string, RouteHealth>> {
    const live = new Set(routes.map((route) => route.hostname))
    for (const hostname of this.failures.keys()) {
      if (!live.has(hostname)) this.failures.delete(hostname)
    }
    for (const hostname of this.lastKnown.keys()) {
      if (!live.has(hostname)) this.lastKnown.delete(hostname)
    }

    const entries = await mapWithConcurrency(routes, PROBE_CONCURRENCY, async (route) => {
      // Never probe ourselves: the request would render this very page, whose
      // render starts another sweep, which probes again — unbounded recursion.
      if (isSelfRoute(route)) {
        this.failures.set(route.hostname, 0)
        return [route.hostname, SELF_HEALTH()] as const
      }

      const probe = await probeRoute(route.port)

      const failures = probe.status === 'up' ? 0 : (this.failures.get(route.hostname) ?? 0) + 1
      this.failures.set(route.hostname, failures)

      if (probe.status === 'up') {
        this.lastKnown.set(route.hostname, {
          title: probe.title,
          faviconUrl: probe.faviconUrl,
          framework: probe.framework,
        })
      }
      const remembered = this.lastKnown.get(route.hostname)

      const health: RouteHealth = {
        status: reconcileStatus(probe.status, failures),
        latencyMs: probe.latencyMs,
        httpStatus: probe.httpStatus,
        title: probe.title ?? remembered?.title ?? null,
        faviconUrl: probe.faviconUrl ?? remembered?.faviconUrl ?? null,
        framework: probe.framework ?? remembered?.framework ?? null,
        checkedAt: Date.now(),
      }
      return [route.hostname, health] as const
    })

    return new Map(entries)
  }
}
