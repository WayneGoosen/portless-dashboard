import { NextResponse, type NextRequest } from 'next/server'

/**
 * Next.js request interception — this is the framework's `proxy` convention
 * (formerly `middleware.ts`), NOT the portless proxy daemon that `lib/portless`
 * talks to. The two senses of "proxy" are unrelated.
 *
 * Only serve requests whose Host is a local name.
 *
 * This dashboard reads local filesystem state and spawns the portless CLI, so
 * it must never answer a request that arrived via a public DNS name pointed at
 * this machine — that is the DNS-rebinding attack. Checking Host (rather than
 * relying on the listen address) also keeps it safe if the server ends up bound
 * to a LAN interface.
 */
const ALLOWED_EXACT = new Set(['localhost', '127.0.0.1', '[::1]', '::1', '0.0.0.0'])

export function isAllowedHost(hostHeader: string | null): boolean {
  if (!hostHeader) return false
  const host = hostHeader.trim().toLowerCase()
  // Strip the port, but keep bracketed IPv6 literals intact.
  const withoutPort = host.startsWith('[')
    ? host.slice(0, host.indexOf(']') + 1)
    : host.split(':')[0]

  if (ALLOWED_EXACT.has(withoutPort)) return true
  // portless routes: <name>.localhost, or a custom TLD like <name>.test
  return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.(localhost|test)$/.test(withoutPort);
}

export function proxy(request: NextRequest) {
  if (!isAllowedHost(request.headers.get('host'))) {
    return new NextResponse('Forbidden: portless-dashboard only serves local hosts.', {
      status: 403,
    })
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
