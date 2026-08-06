# Atomic Design — Decision Rules & Templates

## Deciding the level for a new component

Ask in order:

1. **Does it have no internal structure (it IS a primitive)?** → `atoms/`
2. **Is it a small group of atoms with one clear purpose?** → `molecules/`
3. **Is it a distinct section of the UI users would name ("the header", "the task card")?** → `organisms/`
4. **Is it a page skeleton with slots but no page-specific data?** → `templates/`
5. **Is it rendering a route?** → `src/app/**/page.tsx` (not in components/)

## Import rules (enforce discipline)

- `atoms/` imports: nothing from `components/`. May import from `lib/utils`, `lucide-react`.
- `molecules/` imports: only `atoms/`.
- `organisms/` imports: `atoms/`, `molecules/`. May import feature hooks/services.
- `templates/` imports: `atoms/`, `molecules/`, `organisms/`.
- `app/**/page.tsx` imports: any of the above.

If an atom needs to import an organism, something is wrong — the organism is trying to be reused as a primitive.

## Examples (concrete)

### Atoms
`Button.tsx`, `Input.tsx`, `Label.tsx`, `Icon.tsx`, `Badge.tsx`, `Spinner.tsx`, `Avatar.tsx`, `Switch.tsx`, `Checkbox.tsx`, `Link.tsx` (wrapper for next/link with styles), `Separator.tsx`

### Molecules
`FormField.tsx` (Label + Input + error text), `Card.tsx`, `Toast.tsx`, `SearchBar.tsx` (Input + Icon + clear Button), `DropdownMenu.tsx`, `Tabs.tsx`, `Alert.tsx` (Icon + text)

### Organisms
`Header.tsx`, `Sidebar.tsx`, `Footer.tsx`, `LoginForm.tsx`, `TaskCard.tsx`, `TaskList.tsx`, `FeedbackPanel.tsx`, `HistoryPanel.tsx`, `CommentThread.tsx`

### Templates
`AppShell.tsx` (Header + Sidebar + main slot), `AuthLayout.tsx` (centered card container), `MarketingShell.tsx` (Header + Footer), `TwoColumnLayout.tsx`

## File templates

### Atom template (`src/components/atoms/Button.tsx`)

```tsx
import { cn } from '@/lib/utils'
import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'destructive'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

const variants: Record<Variant, string> = {
  primary: 'bg-brand-500 text-white hover:bg-brand-600',
  secondary: 'bg-neutral-100 text-neutral-900 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-100',
  ghost: 'bg-transparent hover:bg-neutral-100 dark:hover:bg-neutral-800',
  destructive: 'bg-red-600 text-white hover:bg-red-700',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
}

export function Button({ variant = 'primary', size = 'md', className, ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center rounded-md font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  )
}
```

### Molecule template (`src/components/molecules/FormField.tsx`)

```tsx
import { Label } from '@/components/atoms/Label'
import { Input } from '@/components/atoms/Input'
import type { InputHTMLAttributes } from 'react'

interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
}

export function FormField({ label, error, id, ...props }: FormFieldProps) {
  const fieldId = id ?? props.name
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={fieldId}>{label}</Label>
      <Input id={fieldId} aria-invalid={!!error} {...props} />
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
```

### Organism template (`src/components/organisms/TaskCard.tsx`)

```tsx
import { Card } from '@/components/molecules/Card'
import { Badge } from '@/components/atoms/Badge'
import { Button } from '@/components/atoms/Button'
import type { Task } from '@/types'

interface TaskCardProps {
  task: Task
  onStart?: (taskId: string) => void
}

export function TaskCard({ task, onStart }: TaskCardProps) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-semibold">{task.title}</h3>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">{task.description}</p>
        </div>
        <Badge>{task.level}</Badge>
      </div>
      {onStart && (
        <Button size="sm" onClick={() => onStart(task.id)} className="mt-4">
          Start
        </Button>
      )}
    </Card>
  )
}
```

### Template template (`src/components/templates/AppShell.tsx`)

```tsx
import { Header } from '@/components/organisms/Header'
import type { ReactNode } from 'react'

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8">{children}</main>
    </div>
  )
}
```

## Migrating a flat `components/` to atomic

1. **Inventory**: list every component with one-line purpose.
2. **Categorize**: label each as atom/molecule/organism/template. When unsure, err one level up (an over-complex "atom" will be wrong; an "organism" that could be a molecule is harmless).
3. **Move in dependency order**: atoms first, then molecules, then organisms, then templates. Move + update imports per batch — don't try to move everything at once.
4. **Fix imports** with find-and-replace:
   - `from '@/components/Button'` → `from '@/components/atoms/Button'`
5. **Run typecheck after each batch** to catch missed imports: `npx tsc --noEmit`.
6. **Commit per batch** so each migration step is revertible.

## shadcn/ui integration

When `npx shadcn-ui@latest add button` generates into `components/ui/`:
- Configure `components.json` to put primitives into `src/components/atoms/` instead.
- Some shadcn components (like `form`, `dialog` with trigger patterns) are really molecules — move them.
- Treat shadcn output as a starting point; customize for your design tokens.

## Common mistakes

- **Organism that fetches its own data**: fetch in the page/server component, pass via props.
- **"Just this once" app-specific components folder**: don't. Put it in the right level — `TaskCard` is an organism whether reused or not.
- **Giant organisms**: if an organism is >200 lines, look for molecules to extract.
- **Templates doing data fetching**: templates are pure layout. Pages fetch.
- **Atoms with variants exploding**: if `Button` has 15 variants, split into `Button` and `IconButton`.
