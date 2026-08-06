'use server'

import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

import { revalidatePath } from 'next/cache'

import { loadPortless } from '@/lib/portless/store'
import { validatePort, validateRouteName, type Validated } from '@/services/validation'
import type { ActionResult } from '@/types'

const run = promisify(execFile)
const CLI_TIMEOUT_MS = 15000

/**
 * Mutations shell out to the portless CLI rather than writing state directly,
 * so locking, hosts syncing and conflict handling always match the supported
 * path. `execFile` (never `exec`) means no shell, so no interpolation risk.
 */
function cli(): string {
  return process.env.PORTLESS_BIN?.trim() || 'portless'
}

async function runCli(args: string[]): Promise<ActionResult> {
  try {
    const { stdout } = await run(cli(), args, { timeout: CLI_TIMEOUT_MS })
    revalidatePath('/')
    return { ok: true, message: stdout.trim() || 'Done.' }
  } catch (error) {
    const err = error as NodeJS.ErrnoException & { stderr?: string; stdout?: string }
    if (err.code === 'ENOENT') {
      return { ok: false, message: 'The `portless` CLI was not found on PATH.' }
    }
    const detail = (err.stderr || err.stdout || err.message || '').trim()
    return { ok: false, message: detail.split('\n').slice(-3).join(' ') || 'Command failed.' }
  }
}

/**
 * Validate first with our own allow-list, then let portless canonicalise the
 * hostname (it appends the configured TLD). The allow-list runs first so a
 * rejected value never reaches portless or an argument vector.
 */
async function normaliseName(input: string): Promise<Validated<string>> {
  const validated = validateRouteName(input)
  if (!validated.ok) return validated

  const mod = await loadPortless()
  if (mod?.parseHostname) {
    try {
      return { ok: true, value: mod.parseHostname(validated.value) }
    } catch (error) {
      return { ok: false, error: (error as Error).message }
    }
  }
  return {
    ok: true,
    value: validated.value.includes('.') ? validated.value : `${validated.value}.localhost`,
  }
}

export async function addAlias(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const name = await normaliseName(String(formData.get('name') ?? ''))
  if (!name.ok) return { ok: false, message: name.error }

  const port = validatePort(String(formData.get('port') ?? ''))
  if (!port.ok) return { ok: false, message: port.error }

  const result = await runCli(['alias', name.value, String(port.value)])
  return result.ok ? { ok: true, message: `Registered ${name.value} → :${port.value}` } : result
}

export async function removeAlias(hostname: string): Promise<ActionResult> {
  const name = await normaliseName(hostname)
  if (!name.ok) return { ok: false, message: name.error }

  const result = await runCli(['alias', '--remove', name.value])
  return result.ok ? { ok: true, message: `Removed ${name.value}` } : result
}

export async function pruneRoutes(): Promise<ActionResult> {
  return runCli(['prune'])
}
