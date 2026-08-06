# portless dashboard

A live dashboard for every URL configured with [portless](https://portless.sh).

`portless list` prints a flat table. This shows the same routes as a grid of cards with live
health, response latency, page titles, favicons, framework detection and process uptime —
updating the moment a route appears or disappears.

```
https://foundry-map.localhost  ->  localhost:4322  (alias)
https://finance-app.localhost  ->  localhost:4727  (pid 49385)
```

That is what portless gives you. This turns it into something you can glance at.

![portless dashboard, light theme](assets/dashboard-light.png#only-light)
![portless dashboard, dark theme](assets/dashboard-dark.png#only-dark)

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

See [Install](install.md) for the foreground alternatives, options and uninstall.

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

## Actions

Non-destructive only: register an alias, remove an alias, and prune routes whose owning process
has exited.

Stopping dev servers and starting or stopping the proxy are deliberately left to the terminal — a
browser tab should not be able to kill your work. `/etc/hosts` drift is surfaced as a copyable
command rather than attempted and silently failed, because the dashboard runs as your user and
cannot write that file.

## Where to go next

- **[Install](install.md)** — background service, foreground, configuration, uninstall
- **[How it works](how-it-works.md)** — reading portless state, the SSE stream, self-reference
- **[Security](security.md)** — threat model and the guards that are load-bearing
- **[Contributing](contributing.md)** — setup, test layout, scope
