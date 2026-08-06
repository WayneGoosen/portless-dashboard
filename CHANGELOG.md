# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Live dashboard of every portless route, as a card grid with status, time-to-first-byte latency,
  page title, favicon, detected framework, PID, uptime and working directory.
- Server-sent event stream (`/api/events`) combining a watch on the portless state directory with
  a 3s health sweep, so routes appear and disappear without a reload.
- Health probing against `http://127.0.0.1:<port>` directly, so status stays accurate even when
  the portless proxy is stopped.
- Framework detection for Next.js, Nuxt, SvelteKit, Astro, Remix, Angular, Vite, Docusaurus,
  Storybook, React and Express.
- Proxy status bar (daemon state, port, TLS mode, CA trust) and an `/etc/hosts` drift banner that
  surfaces a copyable `sudo portless hosts sync`.
- Non-destructive actions: register an alias, remove an alias, prune stale routes.
- Favicon proxy at `/api/favicon/[hostname]`, restricted to registered routes.
- Light and dark themes, following system preference on first visit and persisting the choice.
  Responsive from 375px up.
- Background service installer (`npm run service:install`) — a launchd user agent on macOS or a
  systemd user unit on Linux, plus portless alias registration.
- Shared Claude Code configuration: `.claude/skills/`, `.mcp.json`, `agent-browser` devDependency.
- 133 Vitest unit tests and 23 Playwright E2E tests.

### Changed

- **Upgraded to Next.js 16.3 / React 19.2.** `src/middleware.ts` became `src/proxy.ts` per the
  framework's rename. ESLint moved to native flat config and is pinned to 9, because
  `eslint-config-next@16` vendors `eslint-plugin-react@7.37.5`, which cannot run on ESLint 10.
- **Node 24 is now required** (`engines`, `.nvmrc`). `agent-browser` 0.28+ does not run on older
  runtimes and npm silently resolves to 0.27.x instead of failing.
- **Removed screenshot thumbnails.** Playwright Chromium capture dominated resource use — roughly
  11.8% idle CPU and ~126 MB RSS, versus 0.0% and ~55 MB without it. This dropped the `playwright`
  and `sharp` runtime dependencies and the `/api/thumb` route.
- `ThemeToggle` reads the DOM class via `useSyncExternalStore` instead of mirroring it into state
  from an effect; `RouteFavicon` resets via `key` rather than an effect. Both were flagged by
  Next 16's `react-hooks/set-state-in-effect` rule.

### Fixed

- **Unbounded recursive self-probing.** Once the dashboard was itself a portless route, its health
  sweep fetched `/`, which rendered the page, which started another sweep — one chain per sweep.
  `src/lib/self.ts` now identifies the dashboard's own route and skips it.
- Port validation accepted `"3.5"` and `"3000; ls"` because `parseInt` truncates; it now requires
  the whole string to be digits.
- Horizontal overflow on mobile from long hostnames — grid items default to `min-width: auto` and
  needed `min-w-0` to shrink.
- Health probes now follow one same-origin redirect, so apps that redirect `/` report a real title.
- The service installer waited on a port that the previous instance had not yet released, and
  trusted `launchctl load`'s exit code even though it returns 0 without registering anything. It
  now polls until the port frees and verifies the job actually registered.
- The installed service bound every interface rather than loopback: `next start` ignores the
  `HOSTNAME` environment variable, so the `-H` flag is passed explicitly.

[Unreleased]: https://github.com/WayneGoosen/portless-dashboard/commits/main
