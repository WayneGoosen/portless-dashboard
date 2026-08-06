'use client'

import { useEffect, useRef, useState } from 'react'

import type { DashboardSnapshot } from '@/types'

export type StreamState = 'connecting' | 'live' | 'offline'

/**
 * Subscribe to the server-sent snapshot stream.
 *
 * The server sends a complete snapshot on every tick rather than deltas, so
 * there is no client-side reconciliation to get wrong — each message simply
 * replaces state. EventSource handles reconnection itself; we only mirror the
 * connection status for the header indicator.
 */
export function useRouteStream(initial: DashboardSnapshot) {
  const [snapshot, setSnapshot] = useState(initial)
  const [state, setState] = useState<StreamState>('connecting')
  // Guard against a stale message overwriting a newer one after a reconnect.
  const latest = useRef(initial.generatedAt)

  useEffect(() => {
    const source = new EventSource('/api/events')

    source.addEventListener('open', () => setState('live'))

    source.addEventListener('snapshot', (event) => {
      try {
        const next = JSON.parse((event as MessageEvent<string>).data) as DashboardSnapshot
        if (typeof next?.generatedAt !== 'number' || next.generatedAt < latest.current) return
        latest.current = next.generatedAt
        setSnapshot(next)
        setState('live')
      } catch {
        // Ignore a malformed frame; the next tick supersedes it.
      }
    })

    source.addEventListener('error', () => {
      setState(source.readyState === EventSource.CLOSED ? 'offline' : 'connecting')
    })

    return () => source.close()
  }, [])

  return { snapshot, state }
}
