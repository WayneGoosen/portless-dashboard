import { cn } from '@/lib/utils'

/** Four bars, filled fewer as latency grows. Sub-50ms is a full meter. */
export function latencyBars(latencyMs: number): number {
  if (latencyMs < 50) return 4
  if (latencyMs < 150) return 3
  if (latencyMs < 500) return 2
  return 1
}

export function LatencyMeter({
  latencyMs,
  className,
}: {
  latencyMs: number | null
  className?: string
}) {
  if (latencyMs === null) return null
  const filled = latencyBars(latencyMs)

  return (
    <span
      className={cn('inline-flex items-center gap-1.5', className)}
      title={`${latencyMs}ms time to first byte`}
      data-testid="latency"
    >
      <span className="flex items-end gap-px" aria-hidden>
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={cn(
              'w-0.5 rounded-full transition-colors',
              index < filled ? 'bg-status-up' : 'bg-fg-subtle/30',
            )}
            style={{ height: `${4 + index * 2}px` }}
          />
        ))}
      </span>
      <span className="font-mono text-[11px] tabular-nums">{latencyMs}ms</span>
    </span>
  )
}
