import { resolveRoute } from '@/lib/portless/lookup'
import { parseTitleAndIcon } from '@/services/health'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const FETCH_TIMEOUT_MS = 2500
const MAX_ICON_BYTES = 512 * 1024
const MEMO_TTL_MS = 60_000

interface CachedIcon {
  body: ArrayBuffer
  contentType: string
  at: number
}

const memo = new Map<string, CachedIcon>()

async function fetchWithTimeout(url: string): Promise<Response | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    return await fetch(url, { signal: controller.signal, cache: 'no-store', redirect: 'follow' })
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** Discover the declared icon href, but never leave the app's own origin. */
async function findIconUrl(origin: string): Promise<string> {
  const response = await fetchWithTimeout(origin)
  if (!response?.ok) return `${origin}/favicon.ico`

  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('html')) {
    await response.body?.cancel().catch(() => {})
    return `${origin}/favicon.ico`
  }

  const html = (await response.text()).slice(0, 64 * 1024)
  const { faviconUrl } = parseTitleAndIcon(html, origin)
  if (!faviconUrl) return `${origin}/favicon.ico`

  // A page can declare an icon on any host; refuse to become its fetcher.
  try {
    const candidate = new URL(faviconUrl)
    const expected = new URL(origin)
    if (candidate.host !== expected.host || candidate.protocol !== 'http:') {
      return `${origin}/favicon.ico`
    }
    return candidate.toString()
  } catch {
    return `${origin}/favicon.ico`
  }
}

export async function GET(_request: Request, { params }: { params: Promise<{ hostname: string }> }) {
  const { hostname } = await params

  const resolved = await resolveRoute(decodeURIComponent(hostname))
  if (!resolved) return new Response('Unknown route', { status: 404 })

  const key = resolved.route.hostname
  const cached = memo.get(key)
  if (cached && Date.now() - cached.at < MEMO_TTL_MS) {
    return new Response(cached.body, {
      headers: { 'content-type': cached.contentType, 'cache-control': 'private, max-age=60' },
    })
  }

  const iconUrl = await findIconUrl(resolved.origin)
  const response = await fetchWithTimeout(iconUrl)
  if (!response?.ok) return new Response('No favicon', { status: 404 })

  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.startsWith('image/')) {
    await response.body?.cancel().catch(() => {})
    return new Response('Not an image', { status: 404 })
  }

  const buffer = await response.arrayBuffer()
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_ICON_BYTES) {
    return new Response('Unusable favicon', { status: 404 })
  }

  memo.set(key, { body: buffer, contentType, at: Date.now() })

  return new Response(buffer, {
    headers: { 'content-type': contentType, 'cache-control': 'private, max-age=60' },
  })
}
