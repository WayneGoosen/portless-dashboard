import fs from 'node:fs'

import { caTrustedPath, proxyPidPath, proxyPortPath, proxyTlsPath } from './paths'
import { isRouteAlive } from './store'
import type { HostsDrift, ProxyState } from '@/types'

function readTrimmed(file: string): string | null {
  try {
    return fs.readFileSync(file, 'utf8').trim()
  } catch {
    return null
  }
}

/** Read proxy daemon state from the files portless writes on start. */
export function readProxyState(): ProxyState {
  const rawPid = readTrimmed(proxyPidPath())
  const rawPort = readTrimmed(proxyPortPath())
  const rawTls = readTrimmed(proxyTlsPath())

  const pid = rawPid && /^\d+$/.test(rawPid) ? Number(rawPid) : null
  const port = rawPort && /^\d+$/.test(rawPort) ? Number(rawPort) : null

  return {
    running: pid !== null && pid > 0 && isRouteAlive(pid),
    pid,
    port,
    // portless writes "1" when the proxy is serving HTTPS.
    tls: rawTls === '1' || rawTls?.toLowerCase() === 'true',
    caTrusted: fs.existsSync(caTrustedPath()),
  }
}

/**
 * Compare the live route table against the portless-managed /etc/hosts block.
 *
 * Drift matters because Safari (and any resolver that doesn't special-case
 * `.localhost`) needs the hosts entries to reach a route at all.
 */
export function diffHosts(routeHostnames: string[], hostsEntries: string[]): HostsDrift {
  const routes = new Set(routeHostnames)
  const hosts = new Set(hostsEntries)
  return {
    missing: routeHostnames.filter((hostname) => !hosts.has(hostname)),
    stale: hostsEntries.filter((hostname) => !routes.has(hostname)),
  }
}
