# Starter Setup — Scaffolding a New Project

## 1. Create the Next.js app

```bash
npx create-next-app@latest my-app \
  --typescript --tailwind --app --src-dir --import-alias "@/*" --no-eslint
cd my-app
```

Pick: TypeScript yes, Tailwind yes, `src/` yes, App Router yes, alias `@/*`. Skip ESLint if preferred or configure separately.

## 2. Install baseline dependencies

```bash
npm install @supabase/supabase-js @supabase/ssr lucide-react motion clsx tailwind-merge
npm install -D vitest @vitejs/plugin-react @testing-library/react @testing-library/jest-dom jsdom @playwright/test
npx playwright install --with-deps chromium
```

## 3. Create the atomic design directories

```bash
mkdir -p src/components/atoms src/components/molecules src/components/organisms src/components/templates
mkdir -p src/lib/supabase src/hooks src/services src/data tests/e2e
mkdir -p "src/app/(app)" "src/app/(marketing)" src/app/api src/app/auth/callback
```

Add placeholder `.gitkeep` files or a first component per directory.

## 4. Core files

### `src/lib/utils.ts`
```ts
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

### `src/app/globals.css`
```css
@import "tailwindcss";

@theme {
  --color-brand-500: oklch(0.65 0.2 250);
  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
}

html { font-family: var(--font-sans); }
html.dark { color-scheme: dark; }
body { @apply bg-white text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100; }
```

### `src/app/layout.tsx`
```tsx
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'App',
  description: '...',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
```

### `.env.example`
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### `postcss.config.mjs`
```js
export default {
  plugins: { "@tailwindcss/postcss": {} },
}
```

### `tsconfig.json` — ensure
```json
{
  "compilerOptions": {
    "strict": true,
    "paths": { "@/*": ["./src/*"] }
  }
}
```

## 5. Supabase clients (skip entirely if the project has no database)

Only when the project actually uses Supabase: follow the `supabase-workflow` skill's
`references/auth.md` for the clients (`client.ts`, `server.ts`, and the session-refresh helper),
wired into `src/proxy.ts` — Next.js 16 renamed `middleware.ts` to `proxy.ts`.

Projects with no datastore skip this step rather than scaffolding an unused data layer.

## 6. First atoms

Create at minimum:
- `src/components/atoms/Button.tsx`
- `src/components/atoms/Input.tsx`
- `src/components/atoms/Label.tsx`

(See `references/atomic-design.md` for templates.)

## 7. First template

`src/components/templates/AppShell.tsx` wrapping a Header organism.

## 8. Testing setup

See `references/testing.md` for `vitest.config.ts` and `playwright.config.ts`.

## 9. Scripts in `package.json`

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "typecheck": "tsc --noEmit"
  }
}
```

## 10. First commit structure

```bash
git init
git add -A
git commit -m "chore: scaffold Next.js app with atomic design layout"
```

## 11. CLAUDE.md

Create a project-level `CLAUDE.md` referencing both skills:

```md
# Project

Uses the `nextjs-workflow` and `supabase-workflow` skills.

## Stack
Next.js 16 App Router, React 19, Tailwind v4, Supabase, Vitest, Playwright.

## Commands
- `npm run dev`
- `npm run build`
- `npm test`
- `npm run test:e2e`
```
