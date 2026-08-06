/**
 * Identify the dashboard's own route.
 *
 * When the dashboard is run through portless it becomes a route like any
 * other — and probing it would be recursive: the probe requests `/`, rendering
 * the page runs a health sweep, which probes `/` again. Each sweep spawns a new
 * chain and the server melts. Self-detection is what prevents that.
 */

/** portless exports `PORTLESS_URL` into the child process it runs. */
export function selfHostname(): string | null {
  const url = process.env.PORTLESS_URL?.trim()
  if (!url) return null
  try {
    return new URL(url).hostname.toLowerCase()
  } catch {
    return null
  }
}

/** portless assigns the child port via `PORT`; also set by `next start`. */
export function selfPort(): number | null {
  const port = Number.parseInt(process.env.PORT ?? '', 10)
  return Number.isInteger(port) && port > 0 ? port : null
}

/**
 * Match on hostname when portless told us who we are, and fall back to the
 * listening port so this still holds when the dashboard is started directly.
 */
export function isSelfRoute(route: { hostname: string; port: number }): boolean {
  const hostname = selfHostname()
  if (hostname && route.hostname.toLowerCase() === hostname) return true

  const port = selfPort()
  return port !== null && route.port === port
}
