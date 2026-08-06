import { readRoutes } from './store'
import type { PortlessRoute } from '@/types'

export interface ResolvedRoute {
  route: PortlessRoute
  /** Direct origin on loopback, for metadata and asset fetches. */
  origin: string
}

/**
 * Look a hostname up in the live route table.
 *
 * Every route handler that takes a `[hostname]` param MUST go through this and
 * reject a miss. Without it, `/api/favicon/...` would happily fetch any URL an
 * attacker put in the path.
 */
export async function resolveRoute(hostname: string): Promise<ResolvedRoute | null> {
  const wanted = hostname.trim().toLowerCase()
  if (!wanted) return null

  const { routes } = await readRoutes()
  const route = routes.find((entry) => entry.hostname.toLowerCase() === wanted)
  if (!route) return null

  return { route, origin: `http://127.0.0.1:${route.port}` }
}
