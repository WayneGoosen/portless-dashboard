/**
 * Input validation for the mutating actions.
 *
 * These values become `execFile` arguments for the portless CLI. `execFile`
 * spawns without a shell, so there is no interpolation to escape, but the
 * allow-list here is the primary guarantee: nothing outside `[a-z0-9.-]` ever
 * reaches an argument vector.
 */

export type Validated<T> = { ok: true; value: T } | { ok: false; error: string }

/** Matches portless's own hostname rules: lowercase alphanumerics, hyphens, dots. */
const NAME_PATTERN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/

export function validateRouteName(input: string): Validated<string> {
  const trimmed = input.trim().toLowerCase()
  if (!trimmed) return { ok: false, error: 'Name is required.' }
  if (trimmed.length > 253) return { ok: false, error: 'Name is too long.' }

  // Accept a pasted URL by stripping the scheme and path.
  const bare = trimmed.replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/:\d+$/, '')

  if (!NAME_PATTERN.test(bare)) {
    return {
      ok: false,
      error: 'Name may contain only lowercase letters, digits, hyphens and dots.',
    }
  }
  return { ok: true, value: bare }
}

export function validatePort(input: string | number): Validated<number> {
  const invalid = { ok: false, error: 'Port must be a whole number between 1 and 65535.' } as const

  let port: number
  if (typeof input === 'number') {
    port = input
  } else {
    // parseInt would happily read "3.5" as 3 and "3000; ls" as 3000, silently
    // accepting input the user did not mean. Require the whole string.
    const trimmed = input.trim()
    if (!/^\d{1,5}$/.test(trimmed)) return invalid
    port = Number(trimmed)
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) return invalid
  return { ok: true, value: port }
}
