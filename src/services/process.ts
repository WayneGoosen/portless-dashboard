import { execFile } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'

import type { ProcessInfo } from '@/types'

const run = promisify(execFile)
const EXEC_TIMEOUT_MS = 1500

/** A process's working directory does not change, so it is safe to cache. */
const cwdCache = new Map<number, string | null>()

/**
 * Parse the `ps -o etime=` format into milliseconds.
 * Accepts `MM:SS`, `HH:MM:SS`, and `DD-HH:MM:SS`.
 */
export function parseEtime(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null

  const [daysPart, clockPart] = trimmed.includes('-')
    ? trimmed.split('-', 2)
    : [null, trimmed]

  const segments = clockPart.split(':').map((segment) => Number.parseInt(segment, 10))
  if (segments.some((segment) => !Number.isFinite(segment))) return null

  let seconds = 0
  if (segments.length === 2) seconds = segments[0] * 60 + segments[1]
  else if (segments.length === 3) seconds = segments[0] * 3600 + segments[1] * 60 + segments[2]
  else return null

  if (daysPart !== null) {
    const days = Number.parseInt(daysPart, 10)
    if (!Number.isFinite(days)) return null
    seconds += days * 86400
  }
  return seconds * 1000
}

/** Extract the cwd path from `lsof -Fn` field output. */
export function parseLsofCwd(output: string): string | null {
  const line = output
    .split('\n')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith('n/'))
  return line ? line.slice(1) : null
}

async function readCwd(pid: number): Promise<string | null> {
  if (cwdCache.has(pid)) return cwdCache.get(pid) ?? null

  let cwd: string | null = null
  try {
    const { stdout } = await run('lsof', ['-a', '-d', 'cwd', '-p', String(pid), '-Fn'], {
      timeout: EXEC_TIMEOUT_MS,
    })
    cwd = parseLsofCwd(stdout)
  } catch {
    cwd = null
  }

  cwdCache.set(pid, cwd)
  return cwd
}

/**
 * Best-effort process detail for a managed route. Every field is optional —
 * `ps`/`lsof` may be unavailable or the process may belong to another user.
 */
export async function readProcessInfo(pid: number): Promise<ProcessInfo | null> {
  if (!Number.isInteger(pid) || pid <= 0) return null

  let uptimeMs: number | null = null
  let command: string | null = null

  try {
    const { stdout } = await run('ps', ['-p', String(pid), '-o', 'etime=,comm='], {
      timeout: EXEC_TIMEOUT_MS,
    })
    const line = stdout.trim()
    const separator = line.search(/\s/)
    if (separator > 0) {
      uptimeMs = parseEtime(line.slice(0, separator))
      const raw = line.slice(separator).trim()
      command = raw ? path.basename(raw) : null
    } else if (line) {
      uptimeMs = parseEtime(line)
    }
  } catch {
    return null
  }

  return {
    pid,
    uptimeMs,
    startedAt: uptimeMs === null ? null : Date.now() - uptimeMs,
    command,
    cwd: await readCwd(pid),
  }
}

/** Drop cache entries for processes that are no longer running. */
export function forgetProcess(pid: number): void {
  cwdCache.delete(pid)
}
