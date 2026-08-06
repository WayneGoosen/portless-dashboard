import fs from 'node:fs'

import { routesPath, stateDir } from './paths'
import type { PortlessRoute } from '@/types'

type PortlessModule = typeof import('portless')

let moduleCache: PortlessModule | null | undefined

/**
 * Load the `portless` package lazily.
 *
 * portless is pre-1.0 and its README warns the on-disk format may change
 * between releases, so every use site must tolerate this returning null.
 */
export async function loadPortless(): Promise<PortlessModule | null> {
  if (moduleCache !== undefined) return moduleCache
  try {
    moduleCache = await import('portless')
  } catch {
    moduleCache = null
  }
  return moduleCache
}

/** A pid of 0 marks a static alias, which has no owning process to check. */
export function isRouteAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid < 0) return false
  if (pid === 0) return true
  try {
    process.kill(pid, 0)
    return true
  } catch (err) {
    // EPERM means the process exists but belongs to another user.
    return (err as NodeJS.ErrnoException).code === 'EPERM'
  }
}

/** Validate and normalise one entry from routes.json, or reject it. */
export function normaliseRoute(value: unknown): PortlessRoute | null {
  if (typeof value !== 'object' || value === null) return null
  const raw = value as Record<string, unknown>

  const hostname = typeof raw.hostname === 'string' ? raw.hostname.trim() : ''
  const port = typeof raw.port === 'number' ? raw.port : Number.NaN
  const pid = typeof raw.pid === 'number' ? raw.pid : 0

  if (!hostname) return null
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null

  const route: PortlessRoute = { hostname, port, pid: Number.isInteger(pid) ? pid : 0 }
  if (typeof raw.tailscaleUrl === 'string') route.tailscaleUrl = raw.tailscaleUrl
  if (typeof raw.tailscaleHttpsPort === 'number') route.tailscaleHttpsPort = raw.tailscaleHttpsPort
  if (typeof raw.tailscaleFunnel === 'boolean') route.tailscaleFunnel = raw.tailscaleFunnel
  return route
}

/** Parse a routes.json payload, dropping malformed and dead-process entries. */
export function parseRoutesFile(contents: string): PortlessRoute[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(contents)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  return parsed
    .map(normaliseRoute)
    .filter((route): route is PortlessRoute => route !== null)
    .filter((route) => isRouteAlive(route.pid))
}

export interface ReadRoutesResult {
  routes: PortlessRoute[]
  warning: string | null
}

/**
 * Read the live route table.
 *
 * Prefers portless's own `RouteStore` so stale-route filtering and lock
 * handling match the CLI exactly, and falls back to parsing routes.json
 * directly if the package is missing or has changed shape.
 */
export async function readRoutes(): Promise<ReadRoutesResult> {
  const mod = await loadPortless()

  if (mod?.RouteStore) {
    try {
      const store = new mod.RouteStore(stateDir(), { onWarning: () => {} })
      const loaded = store.loadRoutes()
      if (Array.isArray(loaded)) {
        const routes = loaded
          .map(normaliseRoute)
          .filter((route): route is PortlessRoute => route !== null)
        return { routes, warning: null }
      }
    } catch {
      // Fall through to the direct read below.
    }
  }

  const warning = mod
    ? 'Could not read routes via the portless API — falling back to routes.json. The state format may have changed.'
    : 'The `portless` package could not be loaded — reading routes.json directly.'

  try {
    return { routes: parseRoutesFile(fs.readFileSync(routesPath(), 'utf8')), warning }
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      // No routes file yet just means nothing has been registered.
      return { routes: [], warning: mod ? null : warning }
    }
    return { routes: [], warning }
  }
}

/** Build the canonical proxied URL for a hostname. */
export async function routeUrl(hostname: string, proxyPort: number, tls: boolean): Promise<string> {
  const mod = await loadPortless()
  if (mod?.formatUrl) {
    try {
      return mod.formatUrl(hostname, proxyPort, tls)
    } catch {
      // Fall through.
    }
  }
  const scheme = tls ? 'https' : 'http'
  const isDefaultPort = (tls && proxyPort === 443) || (!tls && proxyPort === 80)
  return isDefaultPort ? `${scheme}://${hostname}` : `${scheme}://${hostname}:${proxyPort}`
}

/** Hostnames currently written into the portless-managed /etc/hosts block. */
export async function managedHostnames(): Promise<string[]> {
  const mod = await loadPortless()
  if (!mod?.getManagedHostnames) return []
  try {
    return mod.getManagedHostnames()
  } catch {
    return []
  }
}
