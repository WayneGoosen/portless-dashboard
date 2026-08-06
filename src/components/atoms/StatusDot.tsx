import { cn } from '@/lib/utils'
import type { RouteStatus } from '@/types'

const STATUS_STYLES: Record<RouteStatus, { dot: string; ring: string; label: string }> = {
  up: { dot: 'bg-status-up', ring: 'bg-status-up/25', label: 'Up' },
  starting: { dot: 'bg-status-starting', ring: 'bg-status-starting/25', label: 'Starting' },
  down: { dot: 'bg-status-down', ring: 'bg-status-down/25', label: 'Down' },
}

export function statusLabel(status: RouteStatus): string {
  return STATUS_STYLES[status].label
}

export function StatusDot({
  status,
  className,
}: {
  status: RouteStatus
  className?: string
}) {
  const styles = STATUS_STYLES[status]
  return (
    <span
      className={cn('relative inline-flex size-2.5 shrink-0 items-center justify-center', className)}
      role="img"
      aria-label={styles.label}
      data-status={status}
      data-testid="status-dot"
    >
      <span className={cn('absolute inset-0 rounded-full', styles.ring)} />
      <span
        className={cn(
          'size-1.5 rounded-full',
          styles.dot,
          status === 'starting' && 'animate-status-pulse',
        )}
      />
    </span>
  )
}
