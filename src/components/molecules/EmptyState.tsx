import { Terminal } from 'lucide-react'

export function EmptyState() {
  return (
    <div
      className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-line px-6 py-20 text-center"
      data-testid="empty-state"
    >
      <Terminal className="size-6 text-fg-subtle" aria-hidden />
      <div className="space-y-1">
        <p className="text-sm font-medium text-fg">No routes registered</p>
        <p className="max-w-md text-sm text-fg-muted">
          Run <code className="font-mono text-fg">portless</code> in a project, or register a static
          route with <code className="font-mono text-fg">portless alias &lt;name&gt; &lt;port&gt;</code>.
          This page updates the moment one appears.
        </p>
      </div>
    </div>
  )
}
