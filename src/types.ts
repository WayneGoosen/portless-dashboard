/** A route as portless stores it in `routes.json`. */
export interface PortlessRoute {
  hostname: string
  port: number
  /** 0 means a static alias (`portless alias`); non-zero is a managed dev server. */
  pid: number
  tailscaleUrl?: string
  tailscaleHttpsPort?: number
  tailscaleFunnel?: boolean
}

/**
 * `up` — responded to HTTP.
 * `starting` — TCP accepted but no HTTP response yet (compiling), or a single
 *   missed probe that has not yet crossed the failure threshold.
 * `down` — nothing listening on the target port.
 */
export type RouteStatus = 'up' | 'starting' | 'down'

export interface RouteHealth {
  status: RouteStatus
  /** Time to first byte, in ms. */
  latencyMs: number | null
  httpStatus: number | null
  title: string | null
  /** Absolute favicon URL on the target origin, or null. */
  faviconUrl: string | null
  framework: string | null
  checkedAt: number
}

export interface ProcessInfo {
  pid: number
  startedAt: number | null
  uptimeMs: number | null
  command: string | null
  cwd: string | null
}

export interface RouteView extends PortlessRoute {
  /** Canonical proxied URL, e.g. `https://myapp.localhost`. */
  url: string
  kind: 'alias' | 'managed'
  health: RouteHealth
  process: ProcessInfo | null
  inHostsFile: boolean
  /** True for the dashboard's own route — never health-probed (it would recurse). */
  isSelf: boolean
}

export interface ProxyState {
  running: boolean
  pid: number | null
  port: number | null
  tls: boolean
  caTrusted: boolean
}

export interface HostsDrift {
  /** Routes present in routes.json but absent from the /etc/hosts block. */
  missing: string[]
  /** Hostnames in the /etc/hosts block with no matching route. */
  stale: string[]
}

export interface DashboardSnapshot {
  routes: RouteView[]
  proxy: ProxyState
  drift: HostsDrift
  stateDir: string
  /** Non-fatal problem to surface in the UI (e.g. state format mismatch). */
  warning: string | null
  generatedAt: number
}

export interface ActionResult {
  ok: boolean
  message: string
}
