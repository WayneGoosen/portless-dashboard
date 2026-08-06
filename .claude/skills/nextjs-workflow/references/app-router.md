# App Router — Patterns & Conventions

## Route groups

Use `(group)` folders to share layouts/middleware logic without affecting URLs.

```
app/
  (marketing)/            # public — /, /about, /pricing
    layout.tsx            # marketing shell
    page.tsx              # /
    about/page.tsx        # /about
  (app)/                  # authenticated — /dashboard, /settings
    layout.tsx            # auth guard + AppShell
    dashboard/page.tsx    # /dashboard
    settings/page.tsx     # /settings
```

## Layouts

Layouts wrap their segment + children. They persist across navigation (no remount). Keep them thin.

```tsx
// src/app/(app)/layout.tsx
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AppShell } from '@/components/templates/AppShell'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  return <AppShell>{children}</AppShell>
}
```

Note: middleware is also doing auth protection. The layout-level check is belt-and-braces for direct server-render requests.

## Special files per segment

| File | Purpose |
|------|---------|
| `page.tsx` | Renders UI for a route. Required to expose the route publicly. |
| `layout.tsx` | Wraps children, persists across navigation. |
| `loading.tsx` | Suspense fallback while page streams. |
| `error.tsx` | Error boundary. Must be `'use client'`. |
| `not-found.tsx` | Rendered by `notFound()` calls within the segment. |
| `route.ts` | HTTP route handler (GET/POST/etc.). Cannot coexist with `page.tsx`. |
| `template.tsx` | Like layout but remounts on navigation. Rare. |

## Server Actions

Server actions are async functions marked with `'use server'`. They run on the server and can be called from client components as if they were local async functions.

Two styles:

### Inline (in a server component)
```tsx
export default function Page() {
  async function create(formData: FormData) {
    'use server'
    // ...
  }
  return <form action={create}>...</form>
}
```

### Module-level (preferred for reuse)
```tsx
// src/app/(app)/tasks/actions.ts
'use server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function createTask(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('unauthorized')

  const title = String(formData.get('title') ?? '').trim()
  if (!title) return { error: 'Title required' }

  const { error } = await supabase.from('tasks').insert({ user_id: user.id, title })
  if (error) return { error: error.message }
  revalidatePath('/tasks')
  return { ok: true }
}
```

Rules:
- Always re-check auth inside the action. Never trust client-provided user IDs.
- Validate inputs inside the action — the client is untrusted.
- Call `revalidatePath()` or `revalidateTag()` after mutations so server components refetch.
- Return serializable values only.

## Route handlers

Use for:
- Webhooks (Stripe, Supabase auth hooks, etc.)
- Endpoints consumed by a client `fetch()` call (rare — prefer Server Actions)
- Public API surface

```ts
// src/app/api/webhook/route.ts
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  const body = await request.json()
  // verify signature, process, etc.
  return NextResponse.json({ ok: true })
}

export const runtime = 'nodejs' // or 'edge'
```

## Streaming & Suspense

Wrap slow components in `<Suspense>` to stream. Put a `loading.tsx` per segment for automatic streaming of the route.

```tsx
import { Suspense } from 'react'

export default function Page() {
  return (
    <>
      <Header />  {/* renders immediately */}
      <Suspense fallback={<SkeletonList />}>
        <SlowList />  {/* streams in */}
      </Suspense>
    </>
  )
}
```

## Metadata & SEO

```tsx
// Static
export const metadata = {
  title: 'Dashboard',
  description: '...',
}

// Dynamic
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const item = await fetchItem(id)
  return { title: item.name }
}
```

In Next.js 15+, `params` and `searchParams` are Promises. Always `await` them. In 16 the
synchronous compatibility shim is gone, so this is enforced rather than advisory.

## Proxy (was Middleware)

One `src/proxy.ts` per app — Next.js 16 renamed `middleware.ts` to `proxy.ts`, and the exported
function with it. Use for: session refresh, route protection, host/origin checks, A/B
experiments, geolocation.

```ts
import type { NextRequest } from 'next/server'

export function proxy(request: NextRequest) {
  // e.g. return updateSession(request) when using Supabase auth
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
```

**`proxy` runs on the Node.js runtime, and that is not configurable.** This inverts the old
middleware rule — Node-only APIs are available here now. If you genuinely need the edge runtime,
keep using `middleware.ts`, which still works but is deprecated. Either way it runs on every
matched request, so keep it fast.

## Caching (Next.js 15+)

Defaults have changed — `fetch()` is no longer cached by default. Be explicit:

```tsx
// Opt into caching
const data = await fetch(url, { cache: 'force-cache' })
// Opt into revalidation
const data = await fetch(url, { next: { revalidate: 60 } })
// Tag-based
const data = await fetch(url, { next: { tags: ['tasks'] } })
// Then revalidate via: revalidateTag('tasks')
```

For Supabase queries, wrap in a cached function when it makes sense:

```tsx
import { unstable_cache } from 'next/cache'

export const getPublicTasks = unstable_cache(
  async () => {
    const supabase = await createClient()
    const { data } = await supabase.from('tasks').select('*').eq('public', true)
    return data
  },
  ['public-tasks'],
  { revalidate: 60, tags: ['public-tasks'] },
)
```

Do NOT cache queries that depend on the authenticated user — they'd leak across users.

## Error handling

```tsx
// src/app/(app)/dashboard/error.tsx
'use client'

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div>
      <h2>Something went wrong</h2>
      <button onClick={reset}>Try again</button>
    </div>
  )
}
```

Throw `notFound()` for 404 within server components. `error.tsx` catches everything else.
