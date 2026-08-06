'use client'

import { ThemeToggle } from '@/components/atoms/ThemeToggle'
import { DriftBanner } from '@/components/molecules/DriftBanner'
import { ProxyStatusBar } from '@/components/organisms/ProxyStatusBar'
import { RouteActions } from '@/components/organisms/RouteActions'
import { RouteGrid } from '@/components/organisms/RouteGrid'
import { useRouteStream, type StreamState } from '@/hooks/useRouteStream'
import { cn } from '@/lib/utils'
import type { DashboardSnapshot } from '@/types'

const STREAM_LABEL: Record<StreamState, string> = {
  connecting: 'connecting',
  live: 'live',
  offline: 'offline',
}

function StreamIndicator({ state }: { state: StreamState }) {
  return (
    <span
      className="flex items-center gap-1.5 font-mono text-[11px] text-fg-muted"
      data-testid="stream-state"
      data-state={state}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          state === 'live' && 'bg-status-up',
          state === 'connecting' && 'animate-status-pulse bg-status-starting',
          state === 'offline' && 'bg-status-down',
        )}
        aria-hidden
      />
      {STREAM_LABEL[state]}
    </span>
  )
}

/**
 * Owns the SSE subscription and re-renders everything downstream from each
 * snapshot. The server-rendered `initial` keeps the first paint complete, so
 * the page is useful before the stream connects.
 */
export function LiveDashboard({
  initial,
  home,
}: {
  initial: DashboardSnapshot
  home?: string
}) {
  const { snapshot, state } = useRouteStream(initial)
  const up = snapshot.routes.filter((route) => route.health.status === 'up').length

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur-md">
        {/* Wraps to two rows on narrow screens: identity and status stay on the
            first row, the action bar drops to its own full-width row below. */}
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-baseline gap-3">
            <h1 className="font-mono text-sm font-semibold tracking-tight text-fg">portless</h1>
            <p className="truncate font-mono text-[11px] text-fg-muted" data-testid="route-summary">
              <span className="text-fg">{snapshot.routes.length}</span>{' '}
              {snapshot.routes.length === 1 ? 'route' : 'routes'} ·{' '}
              <span className={up > 0 ? 'text-status-up' : undefined}>{up} up</span>
            </p>
          </div>

          <div className="order-last w-full lg:order-none lg:ml-auto lg:w-auto">
            <RouteActions />
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-3 lg:ml-0">
            <StreamIndicator state={state} />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:px-6 sm:py-6">
        {snapshot.warning && (
          <p
            className="rounded-lg border border-status-starting/35 bg-status-starting/5 px-4 py-3 text-sm text-fg-muted"
            data-testid="warning"
          >
            {snapshot.warning}
          </p>
        )}
        <ProxyStatusBar proxy={snapshot.proxy} stateDir={snapshot.stateDir} />
        <DriftBanner drift={snapshot.drift} />
        <RouteGrid routes={snapshot.routes} home={home} />
      </main>
    </div>
  )
}
