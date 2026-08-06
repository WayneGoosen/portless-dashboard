# Engineering notes

Non-obvious things learned building this, kept because each one cost real debugging time and
would otherwise be re-learned. Most are general rather than specific to this repo.

If you are contributing, the sections on **self-probing**, **launchd**, and the **Next.js 16
upgrade** are the ones most likely to save you an afternoon.

## Run the thing in its real environment, not just the tests

The worst bug in this project — unbounded recursive self-probing — passed every unit and E2E
test. It only appeared when the dashboard was launched under `portless` and therefore became
one of its own routes. The test fixtures never contained a route pointing back at the
dashboard, so the recursion had no way to exist.

**Rule:** when a tool observes a class of thing, check what happens when it observes *itself*.
Monitors, crawlers, log tailers, proxies and dashboards all have this failure mode. Add the
self-referential case to the fixtures explicitly.

**Rule:** finish verification by running the real binary in the real environment and watching
its output for a while. A steady request rate and flat latency are the signal; a scrolling wall
of identical log lines is the tell.

## Assert on the mechanism, not on a proxy for it

The first version of the self-probe regression test counted `GET /` requests via
`page.on('response')`. That could never have failed — the recursion happens server-side, and
the browser cannot see it. The test would have passed against the broken code.

**Rule:** before writing an assertion, ask "would this actually fail against the bug?" If the
observation point cannot see the failure, find one that can. Here it was latency: the probe is
what measures it, so its absence on the self card is direct evidence the probe was skipped.

## `parseInt` is not validation

`Number.parseInt("3000; ls")` returns `3000`. `Number.parseInt("3.5")` returns `3`. Both look
like successful validation and both silently discard what the user actually typed.

**Rule:** to validate a numeric string, match the whole string with a regex first, then convert.
Same for anything that becomes a command argument.

## CSS transforms are invisible to text assertions

`toContainText('NEXT.JS')` failed against a badge styled with `uppercase`, because the DOM text
is still `Next.js` — the casing is presentational. Cost a full test-suite round trip.

**Rule:** assert on DOM text, not rendered appearance. If the visual casing matters, assert on
the computed style instead.

## Grid and flex children need `min-w-0` to shrink

Grid items default to `min-width: auto`, meaning they refuse to shrink below their content's
intrinsic minimum. One long unbreakable hostname blew out the whole mobile layout by 37px,
even though the text inside had `truncate`.

**Rule:** any flex or grid child containing potentially long unbreakable text needs `min-w-0`
on *every* level between the container and the truncating element. Test with a deliberately
long value in the fixtures.

## Stopping a service is asynchronous — wait for the port, not the command

`launchctl bootout` returns before the old process has released its socket. Bootstrapping the
replacement immediately gave `EADDRINUSE`, `KeepAlive` respawn-looped, and launchd eventually
threw the job away — leaving an install that reported success and a service that was gone.

**Rule:** after stopping a service and before starting its replacement, poll the actual
resource (the listening port) until it is free, with a timeout and a real error message. Never
assume the stop command returning means the resource is released.

**Rule:** test the *upgrade* path, not just the clean install. Reinstall-over-running is the
case users hit every time and the one a first-install test never exercises.

## `next start` ignores HOSTNAME — only `-H` binds

I set `HOSTNAME=127.0.0.1` in the service file and documented "binds loopback only". It was
listening on `*:7717` the whole time. The env var is only read by the standalone server.

**Rule:** verify a bind address with `lsof -nP -iTCP:<port> -sTCP:LISTEN` rather than trusting
the config. A security claim in a README needs the same evidence as a test assertion.

## `pkill -f` misses processes that rename themselves

`pkill -f "next start"` left an orphan behind, because Next renames the process to
`next-server (v15.x)` once it forks. It then held the port and broke the next install, which
looked like a product bug for several minutes.

**Rule:** when cleaning up, verify by resource (`lsof -t -iTCP:<port>`) rather than by command
name, and check `ps -o ppid=` — a PPID of 1 means an orphan a previous cleanup missed.

## An upgrade codemod's own output is not verified — build immediately after

The Next 16 `upgrade` codemod added `export const instant = false` to two route files. That
export **fails the build** unless `cacheComponents` is enabled, which it wasn't. The codemod
also left behind a `next.config.ts` option that the same release removed, and bumped ESLint to
a major version its own companion config cannot run.

**Rule:** treat codemod output as an unreviewed patch. Build, typecheck, lint and test straight
after, before touching anything else, so failures are unambiguously attributable to it.

**Rule:** when a tool upgrades peer tooling for you, check the peer ranges it just created.
`eslint-config-next@16` vendors `eslint-plugin-react@7.37.5` capped at eslint `^9.7`, so the
codemod's jump to ESLint 10 was self-defeating. `npm view <pkg> peerDependencies` settles it.

## Verify a research doc's claims before acting on them

A generated report recommended cloning `vercel-labs/next-skills` (deprecated — skills moved
into `vercel/next.js`), installing an MCP server that explicitly requires Next 16 while the
project was on 15, and re-installing two plugins that were already present. Roughly half the
prescribed work was wrong or redundant.

**Rule:** for any doc recommending installs, verify each claim cheaply first — `npm view <pkg>`,
an HTTP status on the repo, `ls` the path it says exists — and check what is already installed.
Corrupted artifacts in the source text (stray `[span_N]` markers here) are a strong signal that
specifics were fabricated even where the direction is sound.

## `launchctl load` exits 0 while doing nothing

An install reported success and left no running service. `launchctl bootstrap` had failed
(stale registration), the fallback `launchctl load -w` returned exit 0 without registering
anything, and the code trusted that exit code. Three debugging rounds went into the *service*
before the fault turned out to be in the *installer*.

**Rule:** for commands that manage state, verify the state afterwards rather than trusting the
exit code — here, `launchctl list | grep <label>`. Report the underlying tool's stderr when
falling back, or the real error stays invisible.

**Rule:** when a health check fails, confirm which side is broken before fixing either. A
two-second `for i in $(seq 1 20)` poll showed the service binding in 2s, proving the service was
fine and the detection was not. That should have been the first move, not the fourth.

## Switching Node versions moves every global binary

`nvm install 24` starts with an empty global prefix, so `portless` — which this project shells
out to — would have vanished from PATH. `nvm install 24 --reinstall-packages-from=22` carries
them across.

**Rule:** before switching runtime versions, run `npm ls -g --depth=0` and check whether
anything there is a runtime dependency of the project. Also re-run any installer that baked in
an absolute interpreter path; this repo's launchd plist hardcodes the node binary.

## npm silently resolves to an older version when engines don't match

`npm i -D agent-browser` on Node 22 installed 0.27.0 without comment because 0.28+ requires
Node 24. No error, no warning — just a quietly outdated package whose documented commands are
missing.

**Rule:** after installing, compare the resolved version against `npm view <pkg> version`. If
they differ, check `engines`. Pin the runtime with `.nvmrc` plus a `package.json` `engines`
field so collaborators do not silently get a different build.

## Check the library before writing the logic

portless exports a full Node API (`RouteStore`, `formatUrl`, `parseHostname`,
`getManagedHostnames`). Reading `dist/index.d.ts` first meant reusing its stale-route filtering,
URL formatting and hostname validation instead of reimplementing four things slightly wrong.
`parseHostname` in particular already rejected shell metacharacters.

**Rule:** read the dependency's type definitions before writing code that duplicates it.
