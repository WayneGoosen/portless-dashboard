# How it works

```
Browser  ──SSE──►  /api/events  ──watch──►  ~/.portless/
                        │
                        ├── health sweep (3s)  ──►  http://127.0.0.1:<port>
                        └── snapshot           ──►  proxy.pid / proxy.port / proxy.tls

         ──img──►  /api/favicon/[hostname]
         ──action─►  Server Actions  ──►  `portless` CLI (alias / prune)
```

## Reading portless state

Reads go through portless's own Node API rather than reimplementing it:

| Export | Use |
|---|---|
| `RouteStore` | `loadRoutes()`, which filters entries whose owning process is gone |
| `formatUrl` | Canonical URL, omitting the port when it is the protocol default |
| `getManagedHostnames` | The current `/etc/hosts` block, for drift detection |
| `parseHostname` | Validation and TLD normalisation |

That way stale-route filtering and URL formatting match the CLI exactly.

portless is pre-1.0 and its README warns the on-disk format may change between releases, so
`src/lib/portless/store.ts` falls back to parsing `routes.json` directly and surfaces a warning
banner rather than failing.

**Mutations shell out to the `portless` CLI** — via `execFile`, never a shell — so locking and
hosts syncing always follow the supported path.

## Health probing

Probes hit the dev server **directly** on `http://127.0.0.1:<port>`, not through the proxy. That
needs no TLS trust and correctly reports an app as up even when the portless proxy is stopped.

Each probe opens a TCP connection first, then issues a capped `GET /`:

- **`up`** — responded to HTTP
- **`starting`** — TCP accepted but no HTTP response yet, i.e. still compiling
- **`down`** — nothing listening

A route is held at `starting` until it has missed **two consecutive** probes. Dev servers
routinely stop accepting connections for a moment while they restart, and flipping straight to
`down` made the grid flicker.

One same-origin redirect is followed, so apps that redirect `/` to a real landing route still
report a meaningful title. Cross-origin redirects are refused.

## Live updates

`/api/events` is a server-sent event stream with two triggers:

- a **filesystem watch** on the portless state directory, debounced 150ms because portless
  replaces `routes.json` atomically under a lock and one change fires several events
- a **3s health sweep** that refreshes status and latency for routes that have not otherwise
  changed

Each message carries a **complete snapshot** rather than a delta. Route counts are small, and it
removes any chance of client-side reconciliation drift.

## Self-reference

!!! danger "The dashboard must never health-probe its own route"
    When run under portless it becomes a route like any other. Probing it requests `/`, which
    renders the page, which starts another health sweep, which probes again — one chain per
    sweep, growing without bound. Observed in practice: hundreds of requests per minute and
    render times of ~2000ms.

`src/lib/self.ts` identifies the dashboard's own route from `PORTLESS_URL` (which portless exports
into the child process) falling back to `PORT` (so it still works when installed as a service and
registered as a static alias). That route is badged **this app** and reports `up` without a probe
— which is why it shows no latency.

There is a regression test for it, asserting on the *absence* of a latency meter, since latency is
what the probe measures.

## Layout

```
src/
├── app/                  routes, SSE stream, favicon handler, server actions
├── components/           atoms → molecules → organisms (atomic design)
├── hooks/                useRouteStream — EventSource subscription
├── lib/portless/         state directory, RouteStore wrapper, proxy state, route lookup
├── lib/self.ts           self-route detection
├── proxy.ts              Next.js request interception (Host allow-list)
└── services/             health probing, process info, snapshot assembly
```

!!! note "Two meanings of \"proxy\""
    `src/proxy.ts` is the Next.js 16 `proxy` convention, renamed from `middleware.ts`. It is
    unrelated to the portless proxy daemon that `src/lib/portless/proxy.ts` reports on.
