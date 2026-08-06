import fs from 'node:fs'

import { stateDir } from '@/lib/portless/paths'
import { buildSnapshot } from '@/services/snapshot'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const HEALTH_SWEEP_MS = 3000
const HEARTBEAT_MS = 15000
/** portless writes routes.json under a lock, so one change fires several events. */
const WATCH_DEBOUNCE_MS = 150

/**
 * Server-sent stream of complete dashboard snapshots.
 *
 * Two triggers: a filesystem watch on the portless state directory for instant
 * reaction to a route appearing or disappearing, and a periodic sweep that
 * refreshes health and latency for routes that have not otherwise changed.
 *
 * Each message carries a whole snapshot rather than a delta — route counts are
 * tiny, and it removes any chance of client-side reconciliation drift.
 */
export function GET(request: Request) {
  const encoder = new TextEncoder()
  let teardown: () => void = () => {}

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false
      let sending = false

      const write = (chunk: string) => {
        if (closed) return
        try {
          controller.enqueue(encoder.encode(chunk))
        } catch {
          closed = true
        }
      }

      // Overlapping snapshots would interleave probe results; skip instead.
      const push = async () => {
        if (closed || sending) return
        sending = true
        try {
          write(`event: snapshot\ndata: ${JSON.stringify(await buildSnapshot())}\n\n`)
        } catch (error) {
          write(`event: snapshot-error\ndata: ${JSON.stringify({ message: String(error) })}\n\n`)
        } finally {
          sending = false
        }
      }

      let debounce: ReturnType<typeof setTimeout> | null = null
      let watcher: fs.FSWatcher | null = null

      try {
        // Watch the directory rather than the file: portless replaces
        // routes.json atomically, which detaches a file-level watch.
        watcher = fs.watch(stateDir(), (_event, filename) => {
          if (filename && !filename.toString().startsWith('routes.json')) return
          if (debounce) clearTimeout(debounce)
          debounce = setTimeout(push, WATCH_DEBOUNCE_MS)
        })
        watcher.on('error', () => {
          watcher?.close()
          watcher = null
        })
      } catch {
        // No state directory yet — the periodic sweep still covers us.
        watcher = null
      }

      const sweep = setInterval(push, HEALTH_SWEEP_MS)
      const heartbeat = setInterval(() => write(': keep-alive\n\n'), HEARTBEAT_MS)

      teardown = () => {
        if (closed) return
        closed = true
        clearInterval(sweep)
        clearInterval(heartbeat)
        if (debounce) clearTimeout(debounce)
        watcher?.close()
        try {
          controller.close()
        } catch {
          // Already closed by the runtime.
        }
      }

      request.signal.addEventListener('abort', () => teardown())
      await push()
    },

    cancel() {
      teardown()
    },
  })

  return new Response(stream, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      // Disable proxy buffering so events arrive immediately.
      'x-accel-buffering': 'no',
    },
  })
}
