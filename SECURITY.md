# Security Policy

## Reporting a vulnerability

**Please do not open a public issue for security problems.**

Use GitHub's private vulnerability reporting:
[Report a vulnerability](https://github.com/WayneGoosen/portless-dashboard/security/advisories/new).

Expect an acknowledgement within a few days. Please include what you can of: affected version,
reproduction steps, impact, and whether it needs a specific portless configuration.

## Threat model

This is a **local developer tool**, not a hosted service. It is intended to run on a developer's
own machine, bound to loopback, reading that machine's portless state. It has never been designed
to be exposed to a network, and doing so is out of scope for support — but making that hard is
very much in scope.

What makes it security-relevant despite being local:

- It **reads local filesystem state** (`~/.portless/`, process metadata via `ps`/`lsof`).
- It **spawns processes** — the `portless` CLI, for alias and prune actions.
- It **fetches from local origins** to probe dev servers and proxy favicons.

## Guards that are load-bearing

These are deliberate defences, each with tests. Changes that weaken them need a very good reason:

| Guard | Where | Why it matters |
|---|---|---|
| **Host allow-list** | `src/proxy.ts` | Rejects any request whose `Host` is not a local name, with 403. Prevents DNS rebinding — a malicious page resolving its domain to 127.0.0.1 to reach the dashboard from a victim's browser. |
| **Route-table lookup on `[hostname]` params** | `src/lib/portless/lookup.ts` | `/api/favicon/*` refuses hostnames not in the live route table. Without it, it is a general-purpose URL fetcher (SSRF). |
| **Same-origin-only favicon resolution** | `src/app/api/favicon/[hostname]/route.ts` | A page can declare `<link rel="icon">` on any host; we refuse to follow it off-origin. |
| **Same-origin-only redirect following** | `src/services/health.ts` | Health probes follow at most one redirect, and only within the same origin. |
| **Strict input validation** | `src/services/validation.ts` | Alias names and ports are allow-listed before becoming `execFile` arguments. |
| **`execFile`, never `exec`** | `src/app/actions.ts` | No shell, so no interpolation to escape. |
| **Loopback bind** | `scripts/service.mjs` | The installed service passes `-H 127.0.0.1`. Note that `next start` ignores the `HOSTNAME` env var — only the flag works. |

## Deliberate non-features

The dashboard cannot stop your dev servers, cannot start or stop the portless proxy, and cannot
write `/etc/hosts`. This is a scope decision, not an oversight: a page in a browser should not be
able to kill your work. `/etc/hosts` drift is surfaced as a command for you to run, rather than
attempted and silently failed.

## Supported versions

Pre-1.0. Only the latest commit on `main` is supported.
