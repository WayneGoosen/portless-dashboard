# Install

Requires **Node 24** — `agent-browser` needs it and `engines` enforces it — plus
[portless](https://portless.sh) installed globally.

## As a background service

The way you probably want it: always on, starts at login, restarts if it crashes, reachable at a
stable URL.

```bash
git clone https://github.com/WayneGoosen/portless-dashboard.git
cd portless-dashboard
nvm use                  # reads .nvmrc
npm install
npm run service:install
```

That builds the app, installs a launchd user agent (macOS) or systemd user unit (Linux), starts
it on port 7717, and registers a portless alias — so it lands at:

```
https://dashboard.localhost
```

| Command | What it does |
|---|---|
| `npm run service:install` | build, install and start in the background |
| `npm run service:status` | is it installed and responding? |
| `npm run service:logs` | follow the log |
| `npm run service:uninstall` | stop it, remove the agent, drop the alias |

Options: `--port <n>` (default 7717), `--name <s>` (alias name, default `dashboard`), and
`--no-alias` to skip portless registration.

```bash
npm run service:install -- --port 8080 --name devs
```

Logs go to `~/Library/Logs/portless-dashboard.log` on macOS, `~/.local/state/` on Linux.

!!! warning "Re-run the installer after switching Node versions"
    launchd and systemd do not inherit a login shell, so the service file pins an explicit `PATH`
    containing the `node` binary in use at install time and the global `portless`. After an `nvm
    install`, the old path is stale and the service will fail to start.

The service binds `127.0.0.1` only, and the Host allow-list rejects anything else regardless.

## In the foreground

```bash
portless          # -> https://dashboard.localhost, tied to your terminal
npm run dev       # -> http://localhost:3000, no portless
```

`portless` runs the `dev` script through the proxy, assigning the child port via `PORT`.

## Optional browser tooling

Only needed for the `next-dev-loop` skill's browser half:

```bash
npm run setup:browser    # one-time ~178 MB Chrome for Testing download
```

This is separate from Playwright, which the test suite uses. `agent-browser` drives Chrome via the
accessibility tree for ad-hoc runtime checks during development; Playwright owns the durable E2E
tests in `tests/e2e/`.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `PORTLESS_DIR` | `~/.portless` | State directory to read. The testability seam. |
| `PORTLESS_BIN` | `portless` | CLI used for mutations. |

## Claude Code setup

The repo carries its own Claude Code configuration, so contributors get the same Next.js tooling
without configuring anything:

| Committed | What it gives you |
|---|---|
| `.claude/skills/nextjs-workflow/` | House conventions plus Next.js 16 breaking changes and upgrade landmines |
| `.claude/skills/next-dev-loop/` | Runtime verification against a running `next dev` |
| `.claude/skills/next-cache-components-*`, `next-partial-prefetching-adoption` | Official Vercel skills |
| `.mcp.json` | `next-devtools` MCP — proxies to `/_next/mcp` for routes, server errors, logs |
| `agent-browser` (devDependency) | Drives Chrome via the accessibility tree |
| `CLAUDE.md` | Project rules, plus the managed block pointing at version-matched docs in `node_modules/next/dist/docs/` |

Claude Code prompts once to approve the project-scoped MCP server in `.mcp.json`. Personal
overrides belong in `.claude/settings.local.json`, which is gitignored.
