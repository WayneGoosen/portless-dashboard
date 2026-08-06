import { cn } from '@/lib/utils'

type BadgeTone = 'neutral' | 'accent' | 'up' | 'starting' | 'down'

const TONES: Record<BadgeTone, string> = {
  neutral: 'border-line text-fg-muted',
  accent: 'border-accent/40 text-accent',
  up: 'border-status-up/40 text-status-up',
  starting: 'border-status-starting/40 text-status-starting',
  down: 'border-status-down/40 text-status-down',
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode
  tone?: BadgeTone
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] leading-4 tracking-tight uppercase',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
