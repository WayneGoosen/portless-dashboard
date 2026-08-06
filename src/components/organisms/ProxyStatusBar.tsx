import { cn } from '@/lib/utils'
import type { ProxyState } from '@/types'

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="text-[10px] tracking-wide text-fg-subtle uppercase">{label}</span>
      <span className="font-mono text-fg-muted">{children}</span>
    </span>
  )
}

/** Compact strip of proxy daemon facts, mirroring `portless doctor` at a glance. */
export function ProxyStatusBar({ proxy, stateDir }: { proxy: ProxyState; stateDir: string }) {
  return (
    <div
      className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-xs"
      data-testid="proxy-status"
    >
      <Item label="proxy">
        <span
          className={cn(proxy.running ? 'text-status-up' : 'text-status-down')}
          data-testid="proxy-running"
        >
          {proxy.running ? 'running' : 'stopped'}
        </span>
      </Item>
      {proxy.port !== null && <Item label="port">:{proxy.port}</Item>}
      <Item label="tls">{proxy.tls ? 'https/2' : 'http'}</Item>
      <Item label="ca">
        <span className={proxy.caTrusted ? undefined : 'text-status-starting'}>
          {proxy.caTrusted ? 'trusted' : 'untrusted'}
        </span>
      </Item>
      {proxy.pid !== null && <Item label="pid">{proxy.pid}</Item>}
      <span
        className="w-full truncate font-mono text-[10px] text-fg-subtle sm:ml-auto sm:w-auto"
        title={stateDir}
      >
        {stateDir}
      </span>
    </div>
  )
}
