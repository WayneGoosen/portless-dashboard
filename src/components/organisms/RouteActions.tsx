'use client'

import { Loader2, Plus, Trash2 } from 'lucide-react'
import { useActionState, useState, useTransition } from 'react'

import { addAlias, pruneRoutes } from '@/app/actions'
import { cn } from '@/lib/utils'
import type { ActionResult } from '@/types'

const INPUT_CLASS =
  'h-8 rounded-md border border-line bg-canvas px-2.5 font-mono text-xs text-fg placeholder:text-fg-subtle focus-visible:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent'

const BUTTON_CLASS =
  'inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-xs text-fg-muted transition hover:border-line-strong hover:bg-surface-hover hover:text-fg disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

/**
 * The only mutations this dashboard offers, all non-destructive: register a
 * static alias, and prune routes whose owning process is gone. Stopping dev
 * servers is deliberately left to the terminal.
 */
export function RouteActions() {
  const [addState, addAction, adding] = useActionState<ActionResult | null, FormData>(addAlias, null)
  const [pruneState, setPruneState] = useState<ActionResult | null>(null)
  const [pruning, startPrune] = useTransition()

  const feedback = addState ?? pruneState

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Inputs flex to fill a narrow screen, then settle to fixed widths once
          there is room for the whole bar on one line. */}
      <form action={addAction} className="flex min-w-0 flex-1 items-center gap-2 lg:flex-none">
        <input
          name="name"
          required
          placeholder="name"
          aria-label="Alias name"
          pattern="[a-zA-Z0-9.\-]+"
          className={cn(INPUT_CLASS, 'min-w-0 flex-1 lg:w-28 lg:flex-none')}
        />
        <input
          name="port"
          required
          type="number"
          min={1}
          max={65535}
          placeholder="port"
          aria-label="Target port"
          className={cn(INPUT_CLASS, 'w-16 shrink-0 tabular-nums lg:w-20')}
        />
        <button type="submit" disabled={adding} className={cn(BUTTON_CLASS, 'shrink-0')}>
          {adding ? (
            <Loader2 className="size-3 animate-spin" aria-hidden />
          ) : (
            <Plus className="size-3" aria-hidden />
          )}
          <span className="hidden sm:inline">Add alias</span>
          <span className="sm:hidden">Add</span>
        </button>
      </form>

      <button
        type="button"
        disabled={pruning}
        onClick={() => startPrune(async () => setPruneState(await pruneRoutes()))}
        title="Remove routes whose owning process has exited"
        className={cn(BUTTON_CLASS, 'shrink-0')}
      >
        {pruning ? (
          <Loader2 className="size-3 animate-spin" aria-hidden />
        ) : (
          <Trash2 className="size-3" aria-hidden />
        )}
        Prune
      </button>

      {feedback && (
        <span
          role="status"
          data-testid="action-feedback"
          className={cn(
            'w-full truncate font-mono text-[11px] lg:w-auto lg:max-w-64',
            feedback.ok ? 'text-status-up' : 'text-status-down',
          )}
        >
          {feedback.message}
        </span>
      )}
    </div>
  )
}
