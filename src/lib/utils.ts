import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Compact duration for card metadata: `4s`, `12m`, `3h 20m`, `2d 4h`. */
export function formatDuration(ms: number | null): string | null {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return null

  const seconds = Math.floor(ms / 1000)
  if (seconds < 60) return `${seconds}s`

  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    const remainder = minutes % 60
    return remainder ? `${hours}h ${remainder}m` : `${hours}h`
  }

  const days = Math.floor(hours / 24)
  const remainder = hours % 24
  return remainder ? `${days}d ${remainder}h` : `${days}d`
}

/** Shorten a filesystem path to `~/…/parent/leaf` for display. */
export function formatPath(cwd: string | null, home?: string): string | null {
  if (!cwd) return null
  const withTilde = home && cwd.startsWith(home) ? `~${cwd.slice(home.length)}` : cwd
  const segments = withTilde.split('/').filter(Boolean)
  if (segments.length <= 3) return withTilde
  return `${withTilde.startsWith('~') ? '~/' : '/'}…/${segments.slice(-2).join('/')}`
}
