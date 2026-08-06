'use client'

import { Check, Copy, TriangleAlert } from 'lucide-react'
import { useState } from 'react'

import type { HostsDrift } from '@/types'

const COMMAND = 'sudo portless hosts sync'

/**
 * Surfaces /etc/hosts drift rather than fixing it: the dashboard runs as the
 * developer's user and cannot write /etc/hosts, so offering a button that
 * would silently fail is worse than showing the command to run.
 */
export function DriftBanner({ drift }: { drift: HostsDrift }) {
  const [copied, setCopied] = useState(false)
  if (drift.missing.length === 0) return null

  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-status-starting/35 bg-status-starting/5 px-4 py-3 text-sm"
      data-testid="drift-banner"
    >
      <TriangleAlert className="size-4 shrink-0 text-status-starting" aria-hidden />
      <span className="text-fg-muted">
        <span className="font-mono text-fg">{drift.missing.length}</span>{' '}
        {drift.missing.length === 1 ? 'route is' : 'routes are'} missing from{' '}
        <span className="font-mono">/etc/hosts</span> — Safari and some resolvers will not reach{' '}
        {drift.missing.length === 1 ? 'it' : 'them'}.
      </span>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(COMMAND)
            setCopied(true)
            setTimeout(() => setCopied(false), 1600)
          } catch {
            /* clipboard unavailable */
          }
        }}
        className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-line bg-surface px-2.5 py-1.5 font-mono text-xs text-fg transition hover:border-line-strong hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:ml-auto sm:w-auto"
      >
        {copied ? (
          <Check className="size-3 text-status-up" aria-hidden />
        ) : (
          <Copy className="size-3" aria-hidden />
        )}
        {COMMAND}
      </button>
    </div>
  )
}
