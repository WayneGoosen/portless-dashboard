# agent-browser vs Playwright

Written while setting both up for Next.js work. Short version: **they are not competitors.**
One is a probe for the edit-verify loop, the other is a regression suite. Using either for the
other's job goes badly.

## The one-line difference

| | agent-browser | Playwright |
|---|---|---|
| **Answers** | "What is the page doing *right now*?" | "Does this still work, every time, forever?" |
| **Lifetime** | Throwaway, one question | Committed, runs in CI |
| **Driven by** | An agent, ad hoc | A test runner |
| **Output** | Accessibility tree for a model to read | Pass/fail + trace |

## What agent-browser actually gives you

A CLI that drives Chrome and returns the **accessibility tree with stable refs** rather than
pixels or DOM soup. Real output from this dashboard:

```
- banner
  - heading "portless" [level=1, ref=e1]
  - form
    - textbox "Alias name" [required, ref=e4]
    - spinbutton "Target port" [required, ref=e5]
    - button "Add alias" [ref=e6]
  - button "Switch to light theme" [ref=e3]
```

Then `agent-browser click @e6`. The refs are the point: no CSS selectors to go stale, no pixel
coordinates, and the payload is small enough to read cheaply. It is shaped for a model's eyes.

It has no assertions, no retries, no parallelism, no reporting. That is not a gap — it is the
scope.

## What Playwright gives you

A full test framework: `expect` with auto-retry, fixtures, parallel workers, `webServer`
lifecycle, trace viewer, cross-browser, CI reporters. This repo's 23 E2E tests lean on all of it
— booting the app against a fixture state dir, driving throwaway servers on ephemeral ports, and
asserting things like "a card appears without a reload" that only mean anything as a *repeatable*
check.

Playwright's cost is ceremony. Writing a spec, a fixture and an assertion to answer "did my CSS
change land?" is the wrong trade.

## When each wins

**Reach for agent-browser when:**
- You just edited something and want to know if it works, once.
- You need the console, network log or a11y tree read back to you.
- You are inside `next-dev-loop` — it pairs `/_next/mcp` (what Next.js saw: routes, RSC, server
  errors) with agent-browser (what the browser saw: DOM, console, vitals). That pairing is the
  reason it is worth installing.
- The check is exploratory and you will throw it away.

**Reach for Playwright when:**
- The behaviour must never regress → it belongs in `tests/e2e/`.
- You need assertions with retry/timeout semantics.
- It runs in CI.
- You are debugging a flake and want the trace viewer.

**Rule of thumb:** if you would be annoyed to find this broken in a month, it is a Playwright
test. If you just want to look at something, it is agent-browser.

## Overlap worth knowing about

There is also a **Playwright MCP** server, which lets an agent drive Playwright interactively —
squarely in agent-browser's territory. Both are installed here. In practice:

- **Playwright MCP** is the better choice when you are already in a Playwright project and want
  the same selector engine and semantics you will later write tests against.
- **agent-browser** is lighter, returns a more compact a11y snapshot, and is what `next-dev-loop`
  shells out to. If you are not using that skill, Playwright MCP covers most of the same ground.

Having both is mild redundancy, not a conflict.

## Practical gotchas

- **agent-browser needs Node ≥ 24.** On older runtimes npm silently resolves to 0.27.x rather
  than failing, so you get an old build with no warning. This repo pins Node 24 via `engines`
  and `.nvmrc`. If something documented seems missing, check `agent-browser --version` against
  `npm view agent-browser version`.
- **It downloads its own Chrome** (~178 MB, Chrome for Testing) into `~/.agent-browser/browsers/`,
  separate from Playwright's browser cache. Two Chromiums on disk.
- **Run `agent-browser skills get core` before driving it** — the skill says so, and the command
  surface is not guessable.
- **Playwright's `webServer` is the piece agent-browser has no answer for.** Booting the app,
  waiting for readiness and tearing it down is test-runner work.

## Verdict for this setup

Keep both, for different jobs:

- `tests/e2e/*.spec.ts` in Playwright — the durable contract, run before every commit.
- agent-browser during development via `next-dev-loop` — the fast "does this actually work"
  check that catches what a green `tsc` cannot.

The failure mode to avoid is letting agent-browser checks *substitute* for tests. A thing
verified once interactively and never encoded is a thing that will break silently.
