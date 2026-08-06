# Contributing

Thanks for taking a look. This is a small, focused tool — a live dashboard for
[portless](https://portless.sh) routes — and contributions are welcome.

## Setup

Requires **Node 24** (`agent-browser` needs it, and `engines` enforces it) and
[portless](https://portless.sh) installed globally.

```bash
git clone https://github.com/WayneGoosen/portless-dashboard.git
cd portless-dashboard
nvm use                  # reads .nvmrc
npm install
npm run dev              # http://localhost:3000
# or:
portless                 # https://dashboard.localhost
```

Optional, only if you want the `next-dev-loop` browser tooling:

```bash
npm run setup:browser    # one-time ~178 MB Chrome for Testing download
```

## Before you open a PR

```bash
npm run lint
npm run type-check
npm test                 # Vitest
npm run test:e2e         # Playwright — builds first, then runs
```

CI runs exactly these, so a green local run should mean a green PR.

## How the tests are arranged

- **Unit (Vitest)** — `src/**/*.test.ts`, colocated with the code. Pure functions: parsing,
  validation, health state transitions, hosts diffing.
- **E2E (Playwright)** — `tests/e2e/`. Boots the real app against a **fixture state directory**
  and drives throwaway HTTP servers on ephemeral ports.

**The E2E suite never touches your real portless state.** That is the `PORTLESS_DIR` environment
variable, and `PORTLESS_BIN` points at a CLI stub (`tests/e2e/fake-portless.mjs`). Please keep it
that way — a test that writes to `~/.portless` can destroy a contributor's working setup.

## Things worth knowing before you change code

**Never health-probe the dashboard's own route.** When run under portless it becomes a route like
any other; probing it renders the page, which starts another health sweep, which probes again.
One chain per sweep, growing without bound. `src/lib/self.ts` prevents this and there is a
regression test for it.

**Read via the portless library, mutate via the CLI.** Reads go through portless's own Node API
(`RouteStore`, `formatUrl`, `getManagedHostnames`) so stale-route filtering matches the CLI
exactly. Mutations shell out to the `portless` binary so locking and hosts syncing follow the
supported path.

**Probe dev servers directly on `127.0.0.1:<port>`, not through the proxy.** No TLS trust needed,
and it stays accurate when the proxy is stopped.

**The security guards in [SECURITY.md](https://github.com/WayneGoosen/portless-dashboard/blob/main/SECURITY.md) are load-bearing.** The Host allow-list and
the route-table lookup on `[hostname]` params are the difference between a local dashboard and an
SSRF proxy. Both have tests.

**Next.js 16 specifics** — `src/proxy.ts` is the framework's request-interception convention
(renamed from `middleware.ts`), unrelated to the portless proxy daemon. ESLint is pinned to 9
because `eslint-config-next@16` vendors a plugin that cannot run on ESLint 10.

More context in [docs/engineering-notes.md](https://github.com/WayneGoosen/portless-dashboard/blob/main/docs/engineering-notes.md).

## Scope

Deliberately **not** in scope, so please discuss before building:

- Stopping dev servers, or starting/stopping the portless proxy, from the UI. A browser tab
  should not be able to kill your work.
- Writing `/etc/hosts`. The dashboard runs as your user and cannot; drift is surfaced as a
  command instead.

## Bug reports

The most useful report includes `portless list` output, the contents of `~/.portless/routes.json`
with anything sensitive redacted, your Node and Next.js versions, and what the dashboard showed
versus what you expected. There is an issue template that asks for these.

## Commits and PRs

No strict commit convention. Please write a description that explains *why*, keep unrelated
changes in separate PRs, and add a test for any bug you fix — the suite is the main defence
against regressions here.

## Code of conduct

This project follows the [Contributor Covenant](https://github.com/WayneGoosen/portless-dashboard/blob/main/CODE_OF_CONDUCT.md).
