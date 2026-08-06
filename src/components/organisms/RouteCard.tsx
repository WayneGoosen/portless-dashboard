'use client'

import { ArrowUpRight } from 'lucide-react'

import { Badge } from '@/components/atoms/Badge'
import { CopyButton } from '@/components/atoms/CopyButton'
import { LatencyMeter } from '@/components/atoms/LatencyMeter'
import { RouteFavicon } from '@/components/atoms/RouteFavicon'
import { StatusDot, statusLabel } from '@/components/atoms/StatusDot'
import { cn, formatDuration, formatPath } from '@/lib/utils'
import type { RouteView } from '@/types'

/** `api.myapp.localhost` → name `api.myapp`, suffix `.localhost`. */
export function splitHostname(hostname: string): { name: string; suffix: string } {
  const lastDot = hostname.lastIndexOf('.')
  if (lastDot <= 0) return { name: hostname, suffix: '' }
  return { name: hostname.slice(0, lastDot), suffix: hostname.slice(lastDot) }
}

export function RouteCard({ route, home }: { route: RouteView; home?: string }) {
  const { name, suffix } = splitHostname(route.hostname)
  const uptime = formatDuration(route.process?.uptimeMs ?? null)
  const cwd = formatPath(route.process?.cwd ?? null, home)

  return (
    <article
      data-testid="route-card"
      data-hostname={route.hostname}
      data-status={route.health.status}
      className={cn(
        'group relative flex flex-col gap-3 rounded-xl border border-line bg-surface p-3 transition',
        'hover:border-line-strong hover:bg-surface-hover',
        'focus-within:border-line-strong',
        route.health.status === 'down' && 'opacity-70 hover:opacity-100',
      )}
    >
      <div className="flex items-start gap-2.5 px-0.5">
        <span className="mt-0.5 flex items-center gap-2">
          <StatusDot status={route.health.status} />
          {/* Remount on either change so the failed-to-load state resets. */}
          <RouteFavicon
            key={`${route.hostname}:${route.health.status === 'up'}`}
            hostname={route.hostname}
            available={route.health.status === 'up'}
          />
        </span>

        <div className="min-w-0 flex-1">
          <a
            href={route.url}
            target="_blank"
            rel="noreferrer"
            title={`${route.url} — ${statusLabel(route.health.status)}`}
            className="block truncate font-mono text-sm font-medium text-fg after:absolute after:inset-0 after:z-1 after:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {name}
            <span className="text-fg-subtle">{suffix}</span>
          </a>
          <p className="mt-0.5 truncate text-xs text-fg-muted">
            {route.health.title ?? (route.kind === 'alias' ? 'Static alias' : 'No title')}
          </p>
        </div>

        <span className="relative z-2 flex items-center gap-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
          <CopyButton value={route.url} />
          <a
            href={route.url}
            target="_blank"
            rel="noreferrer"
            title="Open in a new tab"
            aria-label={`Open ${route.hostname} in a new tab`}
            className="inline-flex size-7 items-center justify-center rounded-md border border-line text-fg-muted transition hover:border-line-strong hover:bg-surface-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ArrowUpRight className="size-3.5" aria-hidden />
          </a>
        </span>
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line px-0.5 pt-2.5 font-mono text-[11px] text-fg-muted">
        <span className="tabular-nums" title="Target port on 127.0.0.1">
          :{route.port}
        </span>
        {route.kind === 'managed' && (
          <span className="tabular-nums text-fg-subtle" title="Owning process">
            pid {route.pid}
          </span>
        )}
        {uptime && (
          <span className="tabular-nums text-fg-subtle" title="Process uptime">
            {uptime}
          </span>
        )}
        <LatencyMeter latencyMs={route.health.status === 'up' ? route.health.latencyMs : null} />

        {/* Must wrap internally: several badges plus a long framework name
            overflow a narrow card otherwise. */}
        <span className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
          {route.isSelf && <Badge tone="accent">this app</Badge>}
          {route.health.framework && <Badge tone="accent">{route.health.framework}</Badge>}
          <Badge>{route.kind}</Badge>
          {route.tailscaleUrl && (
            <Badge tone="accent">{route.tailscaleFunnel ? 'funnel' : 'tailnet'}</Badge>
          )}
          {!route.inHostsFile && (
            <Badge tone="starting" className="normal-case">
              no hosts entry
            </Badge>
          )}
        </span>
      </div>

      {cwd && (
        <p className="truncate px-0.5 font-mono text-[10px] text-fg-subtle" title={route.process?.cwd ?? ''}>
          {cwd}
        </p>
      )}
    </article>
  )
}
