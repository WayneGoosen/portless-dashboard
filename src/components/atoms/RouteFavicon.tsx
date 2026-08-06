'use client'

import { Globe } from 'lucide-react'
import { useState } from 'react'

/**
 * The app's own favicon, proxied through the server, with a neutral fallback.
 *
 * Callers must pass a `key` that changes with `hostname`/`available` so the
 * failed state resets on remount — cheaper and clearer than resetting it from
 * an effect, which cascades a second render.
 */
export function RouteFavicon({ hostname, available }: { hostname: string; available: boolean }) {
  const [failed, setFailed] = useState(false)

  if (!available || failed) {
    return (
      <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden>
        <Globe className="size-3.5 text-fg-subtle" />
      </span>
    )
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element -- proxied through a
       local route handler; next/image cannot optimise a runtime-only origin. */
    <img
      src={`/api/favicon/${encodeURIComponent(hostname)}`}
      alt=""
      aria-hidden
      width={16}
      height={16}
      className="size-4 shrink-0 rounded-[3px] object-contain"
      onError={() => setFailed(true)}
    />
  )
}
