import { stateDir } from '@/lib/portless/paths'
import { diffHosts, readProxyState } from '@/lib/portless/proxy'
import { managedHostnames, readRoutes, routeUrl } from '@/lib/portless/store'
import { isSelfRoute } from '@/lib/self'
import { HealthMonitor } from '@/services/health'
import { readProcessInfo } from '@/services/process'
import type { DashboardSnapshot, RouteView } from '@/types'

/**
 * One monitor per server process so the failure counters and remembered page
 * metadata survive across requests and SSE ticks.
 */
let monitor: HealthMonitor | null = null

export function healthMonitor(): HealthMonitor {
  monitor ??= new HealthMonitor()
  return monitor
}

/** Read every source of truth and assemble the full dashboard state. */
export async function buildSnapshot(): Promise<DashboardSnapshot> {
  const [{ routes, warning }, proxy, hostsEntries] = await Promise.all([
    readRoutes(),
    Promise.resolve(readProxyState()),
    managedHostnames(),
  ])

  const health = await healthMonitor().check(routes)
  // Fall back to the conventional HTTPS proxy port so URLs stay correct even
  // when the proxy is stopped and proxy.port is absent.
  const proxyPort = proxy.port ?? (proxy.tls ? 443 : 80)
  const hostsSet = new Set(hostsEntries)

  const views = await Promise.all(
    routes.map(async (route): Promise<RouteView> => {
      const [url, processInfo] = await Promise.all([
        routeUrl(route.hostname, proxyPort, proxy.tls),
        route.pid > 0 ? readProcessInfo(route.pid) : Promise.resolve(null),
      ])

      return {
        ...route,
        url,
        kind: route.pid === 0 ? 'alias' : 'managed',
        health: health.get(route.hostname) ?? {
          status: 'down',
          latencyMs: null,
          httpStatus: null,
          title: null,
          faviconUrl: null,
          framework: null,
          checkedAt: Date.now(),
        },
        process: processInfo,
        inHostsFile: hostsSet.has(route.hostname),
        isSelf: isSelfRoute(route),
      }
    }),
  )

  views.sort((a, b) => a.hostname.localeCompare(b.hostname))

  return {
    routes: views,
    proxy,
    drift: diffHosts(
      routes.map((route) => route.hostname),
      hostsEntries,
    ),
    stateDir: stateDir(),
    warning,
    generatedAt: Date.now(),
  }
}
