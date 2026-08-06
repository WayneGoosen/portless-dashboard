# portless-dashboard

[![CI](https://github.com/WayneGoosen/portless-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/WayneGoosen/portless-dashboard/actions/workflows/ci.yml)
[![Docs](https://github.com/WayneGoosen/portless-dashboard/actions/workflows/pages.yml/badge.svg)](https://waynegoosen.github.io/portless-dashboard/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A524-brightgreen.svg)](.nvmrc)

A live dashboard for every URL configured with [portless](https://portless.sh).

`portless list` prints a flat table. This shows the same routes as a grid of cards with live
health, response latency, page titles, favicons, framework detection and process uptime —
updating the moment a route appears or disappears.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dashboard-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dashboard-light.png">
  <img alt="Six portless routes as a card grid — status dots, response latency, framework badges, and the dashboard's own route marked 'this app'" src="docs/assets/dashboard-light.png">
</picture>

📖 **[Documentation](https://waynegoosen.github.io/portless-dashboard/)**

## Quick start

Requires **Node 24** and [portless](https://portless.sh).

```bash
git clone https://github.com/WayneGoosen/portless-dashboard.git
cd portless-dashboard
nvm use
npm install
npm run service:install
```

That builds the app, installs a background service that starts at login, and registers a portless
alias — so it lands at **`https://dashboard.localhost`**.

Prefer the foreground? `portless` runs it tied to your terminal, or `npm run dev` without portless
at all. Full options, configuration and uninstall in the
[install guide](https://waynegoosen.github.io/portless-dashboard/install/).

## What it shows

| On each card | What you get |
|---|---|
| **Status** | `up` / `starting` / `down`, probed every 3s |
| **Latency** | time to first byte, with a four-bar meter |
| **Identity** | page `<title>`, favicon, and detected framework (Next.js, Vite, Astro, Nuxt, …) |
| **Process** | pid, uptime, and working directory for managed routes |
| **Proxy** | daemon state, port, TLS mode, CA trust |
| **Drift** | routes missing from the portless-managed `/etc/hosts` block |

Routes with `pid 0` are static aliases (`portless alias`); the rest are managed dev servers.

Actions are non-destructive only — register an alias, remove an alias, prune stale routes.
Stopping dev servers and starting or stopping the proxy are deliberately left to the terminal, and
`/etc/hosts` drift is surfaced as a copyable command rather than attempted and silently failed.

## Development

```bash
npm run dev          # Next.js dev server
npm run lint
npm run type-check
npm test             # Vitest unit tests
npm run test:e2e     # Playwright E2E (builds, then runs against fixture state)
```

The E2E suite points `PORTLESS_DIR` at a fixture directory and drives throwaway HTTP servers on
ephemeral ports, so it never touches your real portless state.

This repo also carries its own Claude Code configuration — `.claude/skills/`, `.mcp.json` and an
`agent-browser` devDependency — so contributors get the same Next.js tooling without configuring
anything. See the [install guide](https://waynegoosen.github.io/portless-dashboard/install/).

## Documentation

| Page | Covers |
|---|---|
| [Install](https://waynegoosen.github.io/portless-dashboard/install/) | Background service, foreground, configuration, uninstall |
| [How it works](https://waynegoosen.github.io/portless-dashboard/how-it-works/) | Reading portless state, the SSE stream, self-reference |
| [SECURITY.md](SECURITY.md) | Threat model, the load-bearing guards, private reporting |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Setup, how the tests are arranged, what's out of scope |
| [CHANGELOG.md](CHANGELOG.md) | What has changed |
| [Engineering notes](docs/engineering-notes.md) | Non-obvious lessons — self-probing, launchd, the Next 16 upgrade |

## Licence

[MIT](LICENSE) © Wayne Goosen
