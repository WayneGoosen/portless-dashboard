---
name: nextjs-workflow
description: This skill should be used when building Next.js applications with the App Router (Next.js 16, React 19). It prescribes a starter repo layout, atomic-design component organization, Tailwind v4 styling, optional Supabase integration, and Vitest + Playwright testing, plus the Next.js 16 breaking changes and upgrade landmines. Triggers on starting a new Next.js project, adding features, refactoring component structure, upgrading Next.js, or any task touching `src/app/`, `next.config.*`, React Server Components, Server Actions, route handlers, `proxy.ts`, or `middleware.ts`.
---

# Next.js Workflow

## Purpose

Provide a consistent workflow for Next.js App Router projects: folder layout, atomic-design component organization, routing conventions (route groups, layouts, server vs client components), data fetching patterns, testing, and styling. The goal is that every Next.js project in this setup looks and behaves the same way, so context switches are cheap.

## When to use

Use this skill when:
- Starting a new Next.js project (scaffolding, initial layout).
- Adding a new feature, page, component, API route, or server action.
- Refactoring existing Next.js components or pages.
- Deciding where a file should live (atom? molecule? feature?).
- Making "server component vs client component" decisions.
- Setting up or extending tests (Vitest unit tests, Playwright E2E).

## Stack (opinionated)

- **Framework**: Next.js 16 (App Router only, never Pages Router)
- **React**: 19.2 (server components by default)
- **Language**: TypeScript, `strict: true`
- **Styling**: Tailwind CSS v4 (via `@tailwindcss/postcss`, no `tailwind.config.js`)
- **Icons**: `lucide-react`
- **Animation**: `motion` (Framer Motion v12+)
- **Testing**: Vitest (unit) + Playwright (E2E)
- **Path alias**: `@/*` → `./src/*`
- **Bundler**: Turbopack (the default in 16 for both `dev` and `build`)
- **Lint**: ESLint flat config, **pinned to ESLint 9** — see the version trap below

**Data/Auth is project-dependent, not assumed.** When the project uses Supabase, reach for
`@supabase/ssr` + `@supabase/supabase-js` and the `supabase-workflow` skill. Plenty of projects
have no database at all (local tools, dashboards over filesystem or API state) — in that case
skip every Supabase section here rather than inventing a data layer.

## Read the bundled docs before writing Next.js code

Next.js 16 ships its full API reference inside the installed package at
`node_modules/next/dist/docs/`. It is version-matched to the exact release in `package.json`,
so it beats training data every time. `next dev` also writes a managed
`<!-- BEGIN:nextjs-agent-rules -->` block into `CLAUDE.md`/`AGENTS.md` pointing at it.

Consult it whenever an API's current shape is uncertain — config options, caching, route
conventions. It is a local file read, so it is cheap.

## Starter repo layout

```
project-root/
├── src/
│   ├── app/                          # App Router — routes only, thin pages
│   │   ├── (marketing)/              # Route group: public pages
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx
│   │   ├── (app)/                    # Route group: authenticated pages
│   │   │   ├── layout.tsx            # Requires auth, wraps in AppShell
│   │   │   ├── dashboard/
│   │   │   │   └── page.tsx
│   │   │   └── settings/
│   │   │       └── page.tsx
│   │   ├── api/                      # Route handlers
│   │   │   └── <resource>/
│   │   │       └── route.ts
│   │   ├── auth/
│   │   │   └── callback/route.ts     # OAuth callback
│   │   ├── layout.tsx                # Root layout (fonts, providers, <html>)
│   │   ├── page.tsx                  # Landing
│   │   ├── globals.css               # Tailwind @import + CSS vars
│   │   ├── not-found.tsx
│   │   └── error.tsx
│   │
│   ├── components/                   # ATOMIC DESIGN
│   │   ├── atoms/                    # Smallest: Button, Input, Label, Icon, Badge, Spinner
│   │   ├── molecules/                # 2-5 atoms: FormField, Card, Toast, SearchBar
│   │   ├── organisms/                # Complex: Header, Sidebar, TaskCard, FeedbackPanel
│   │   └── templates/                # Page layouts: AppShell, AuthLayout, MarketingShell
│   │
│   ├── features/                     # (optional) Feature-specific non-UI code
│   │   └── <feature>/
│   │       ├── hooks/
│   │       ├── services/
│   │       └── types.ts
│   │
│   ├── hooks/                        # Cross-feature hooks: useAuth, useDebounce
│   ├── lib/                          # Clients + pure utils
│   │   ├── supabase/                 # (only if the project uses Supabase)
│   │   └── utils.ts                  # cn(), formatters, etc.
│   ├── services/                     # Pure business logic, no framework deps
│   ├── data/                         # Static data/constants
│   ├── types.ts                      # Shared types (or src/types/*.ts)
│   └── proxy.ts                      # Request interception (renamed from middleware.ts in 16)
│
├── tests/
│   └── e2e/                          # Playwright tests
├── public/
├── .env.example
├── next.config.ts
├── postcss.config.mjs                # { plugins: { "@tailwindcss/postcss": {} } }
├── tsconfig.json
├── vitest.config.ts
└── playwright.config.ts
```

## Atomic Design rules

Every component goes in exactly one level. Choose by **dependency direction** (lower levels never import from higher levels):

| Level | Purpose | Can import from | Examples |
|-------|---------|-----------------|----------|
| **atoms** | Single-purpose primitives. No business logic. | nothing in components/ | `Button`, `Input`, `Label`, `Icon`, `Badge`, `Spinner`, `Avatar` |
| **molecules** | Small compositions of atoms. Still reusable, minimal logic. | atoms | `FormField` (Label+Input+Error), `Card`, `Toast`, `SearchBar`, `Dropdown` |
| **organisms** | Distinct sections of an interface. May contain business logic, fetch no data themselves (receive via props). | atoms, molecules | `Header`, `Sidebar`, `TaskCard`, `FeedbackPanel`, `HistoryPanel` |
| **templates** | Page-level skeletons defining layout. No page-specific data. | atoms, molecules, organisms | `AppShell`, `AuthLayout`, `MarketingShell`, `TwoColumnLayout` |

**Where pages live**: in `src/app/**/page.tsx`. App Router route segments act as "pages" in atomic design terminology. Pages compose templates + organisms and fetch data.

**Naming**: PascalCase filenames matching the default export — `Button.tsx` exports `Button`. One component per file. Co-locate component-specific types in the file; promote to `types.ts` when shared.

**Where to put app-specific but not-reusable components**: still in the atomic level that matches their composition complexity. `TaskCard` is an organism even if it's only used on one page. Resist the urge to create a `components/app/` escape hatch — it grows without discipline.

**shadcn/ui integration**: if using shadcn, place generated primitives in `src/components/atoms/` (not the default `components/ui/`). Some atoms that combine multiple primitives (like a `Combobox`) belong in `molecules/`.

See `references/atomic-design.md` for detailed decision rules, file templates, and worked examples.

## Next.js 16 breaking changes worth memorising

| Change | What to do |
|---|---|
| `middleware.ts` → **`proxy.ts`** | Rename file *and* the exported function to `proxy`. No `edge` runtime — it is nodejs-only and not configurable. Config flags renamed too (`skipMiddlewareUrlNormalize` → `skipProxyUrlNormalize`). |
| **`next lint` removed** | Run `eslint` directly. `next build` no longer lints. The `eslint` key in `next.config` is removed — leaving it fails the build. |
| **Turbopack by default** | `dev` and `build` both use it. A `webpack` config now *fails* the build; use `--webpack` to opt out. Drop `--turbopack` flags from scripts. |
| **Async request APIs enforced** | `cookies()`, `headers()`, `draftMode()`, `params`, `searchParams` are Promise-only. The 15.x sync compatibility shim is gone. |
| `revalidateTag(tag)` | Now requires a second `cacheLife` arg: `revalidateTag('posts', 'max')`. Use `updateTag()` in Server Actions for read-your-writes. |
| **PPR flags removed** | `experimental.ppr` / `experimental_ppr` / `dynamicIO` / `useCache` are gone. Opt in with top-level `cacheComponents: true` instead — and that is a real migration, not a rename. |
| Parallel routes | Every `@slot` now needs an explicit `default.js` or the build fails. |
| Removed outright | AMP, `serverRuntimeConfig`/`publicRuntimeConfig`, `next/legacy/image`, `unstable_rootParams`. |
| Minimums | Node 20.9+, TypeScript 5.1+. |

## Upgrade landmines (all observed in a real 15 → 16 upgrade)

Run `npx @next/codemod@canary upgrade latest`, then **immediately build** — the codemod's own
output does not build clean:

1. **It adds `export const instant = false`** to route files. That export *fails the build*
   unless `cacheComponents` is enabled. Delete them unless you are actually adopting Cache
   Components.
2. **It leaves the now-removed `eslint` key** in `next.config.ts`. Delete it.
3. **It bumps ESLint to 10, which `eslint-config-next@16` cannot run** — the config vendors
   `eslint-plugin-react@7.37.5`, peer-capped at `^9.7`. Symptom:
   `TypeError: contextOrFilename.getFilename is not a function`. Fix: pin `eslint@^9`.
4. **It does not update imports of renamed modules.** Anything importing `./middleware` breaks.
5. It is **interactive** in places (`agents-md`), so it hangs in a non-TTY. Run `next dev` once
   instead — that writes the managed docs block itself.

ESLint flat config for 16 — no `FlatCompat`, which throws on a circular structure:

```js
// eslint.config.mjs
import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts']),
])
```

### The new react-hooks rules are worth obeying

Next 16 enables React Compiler-aware lint rules. `react-hooks/set-state-in-effect` in particular
flags real problems — do not suppress it:

- **Mirroring external state into `useState` via an effect** → use `useSyncExternalStore` with a
  server snapshot. Reading a DOM class, media query, or storage value is exactly this case.
- **Resetting state when a prop changes** → pass a `key` from the parent and let it remount.

## Server vs Client components — the default is server

**Default**: every component is a React Server Component (RSC). No `'use client'`.

**Add `'use client'` only when the component needs**:
- State hooks (`useState`, `useReducer`, `useRef`).
- Effect hooks (`useEffect`, `useLayoutEffect`).
- Browser-only APIs (`window`, `localStorage`, `IntersectionObserver`).
- Event handlers (`onClick`, `onChange`, `onSubmit`).
- Third-party libraries that use any of the above (Framer Motion, most form libs).

**Push `'use client'` as far down the tree as possible.** A Client Component can be rendered inside a Server Component, but everything inside a Client Component becomes client. Don't mark a page `'use client'` just because a button needs it — extract the button.

**Pattern: interactive island in a server page**

```tsx
// src/app/(app)/tasks/page.tsx — Server Component, fetches data
import { createClient } from '@/lib/supabase/server'
import { TaskList } from '@/components/organisms/TaskList'

export default async function TasksPage() {
  const supabase = await createClient()
  const { data: tasks } = await supabase.from('tasks').select('*')
  return <TaskList tasks={tasks ?? []} />
}
```

```tsx
// src/components/organisms/TaskList.tsx — Client, handles filter state
'use client'
import { useState } from 'react'
import type { Task } from '@/types'

export function TaskList({ tasks }: { tasks: Task[] }) {
  const [query, setQuery] = useState('')
  // ...
}
```

## Routing conventions

- **Route groups** `(name)` for organizing routes without affecting URL. Use them to share layouts (auth required vs public).
- **Dynamic segments** `[param]` for params, `[...slug]` for catch-all.
- **Parallel routes** `@slot` and **intercepting routes** `(.)foo` only when clearly justified — they add mental overhead.
- **Layouts** should be thin. Put data fetching in pages, not layouts, unless every child needs the data.
- **`loading.tsx`** for Suspense boundaries per segment.
- **`error.tsx`** must be a Client Component. Include a reset button.
- **`not-found.tsx`** for custom 404s.

## Data fetching patterns

1. **Server Components fetch directly** — no API route needed for server-rendered data. Read the
   filesystem, call a service, or use the DB client directly.
2. **Server Actions** for mutations from forms — no API route needed.
3. **Route handlers (`app/api/*/route.ts`)** only when the endpoint is consumed by: a client component (needing runtime fetching), a webhook, or an external client.
4. **Never let privileged credentials reach a Client Component.** With Supabase that means
   `service_role` keys stay server-only; the same rule applies to any admin token or secret.
5. **Parallelise independent fetches** with `Promise.all()` rather than sequential `await`s —
   sequential awaits in a Server Component are the classic request waterfall.

```tsx
// Server Action example
'use server'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function createTask(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('unauthorized')

  await supabase.from('tasks').insert({
    user_id: user.id,
    title: formData.get('title') as string,
  })
  revalidatePath('/tasks')
}
```

## Styling with Tailwind v4

- No `tailwind.config.js` — configure via CSS `@theme` in `globals.css`.
- Use `cn()` helper from `lib/utils.ts` (clsx + tailwind-merge) for conditional classes.
- Dark mode via `class` strategy on `<html>`.
- Define design tokens as CSS variables in `@theme`.

```css
/* src/app/globals.css */
@import "tailwindcss";

@theme {
  --color-brand-500: oklch(0.65 0.2 250);
  --font-sans: "Inter", ui-sans-serif, system-ui;
}

html.dark { color-scheme: dark; }
```

## Environment variables

- `NEXT_PUBLIC_*` — exposed to browser. Only put truly public values here (Supabase URL, anon key, site URL).
- Everything else is server-only. Never prefix a secret with `NEXT_PUBLIC_`.
- Always maintain `.env.example` with all required keys and placeholder values.
- Access via `process.env.X` — Next.js inlines `NEXT_PUBLIC_*` at build time.

## Testing

**Unit tests** (Vitest) live next to the code or in `__tests__/`:
- Pure functions in `services/`, `lib/`, hooks.
- Components that have meaningful logic — mount with `@testing-library/react`.

**E2E tests** (Playwright) live in `tests/e2e/`:
- Critical user flows: signup, login, core feature happy path.
- Run against `npm run dev` or a built preview.

Always add tests for new services/utilities. For components, test behavior not implementation (what the user sees, not internal state).

## Development flow (new feature)

1. **Plan the route** — which route group does it belong to? `(app)` or `(marketing)`?
2. **Model the data** — only if the project has a datastore. With Supabase, use the
   `supabase-workflow` skill. With no database, skip straight to step 3.
3. **Build bottom-up atomically**:
   - Any new atoms needed? (usually no — reuse existing.)
   - New molecules? (sometimes.)
   - New organism for the feature's main surface. (almost always.)
   - New template if the layout differs from existing pages. (rarely.)
4. **Wire the page** — server component by default, fetch data, render the organism.
5. **Add interactivity** — extract client islands only where needed.
6. **Mutations** — Server Actions for form submits; route handlers only if a client needs to call fetch() directly.
7. **Tests** — unit for services/utils; Playwright for the happy path.
8. **Verify statically** — `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm test`,
   `npm run test:e2e`.
9. **Verify at runtime** — compiling is not working. With `next dev` running, use the
   `next-dev-loop` skill: `/_next/mcp` for what Next.js saw (routes, RSC, server errors,
   logs) and `agent-browser` for what the browser saw (DOM, console, network, vitals).
   Open the key interactive states rather than assuming a green build means a working app.

## Reference files

Load these on demand via Read:

- `references/atomic-design.md` — decision rules, file templates, migrating flat → atomic, shadcn/ui integration.
- `references/app-router.md` — route groups, layouts, server actions, streaming, metadata, middleware patterns.
- `references/starter-setup.md` — step-by-step commands to scaffold a new project with this exact layout.
- `references/testing.md` — Vitest config, Playwright config, testing patterns for server/client components.
