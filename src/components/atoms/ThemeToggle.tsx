'use client'

import { Moon, Sun } from 'lucide-react'
import { useSyncExternalStore } from 'react'

/** Re-read whenever anything changes the class list on <html>. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

const isLight = () => document.documentElement.classList.contains('light')

export function ThemeToggle() {
  /*
   * The inline script in layout.tsx applies the theme class before first paint,
   * so the DOM is the source of truth. Subscribing to it beats mirroring it
   * into state inside an effect, which would cascade an extra render on mount.
   * The server snapshot is `false` because the app is dark-first.
   */
  const light = useSyncExternalStore(subscribe, isLight, () => false)

  function toggle() {
    document.documentElement.classList.toggle('light', !light)
    try {
      localStorage.setItem('portless-theme', light ? 'dark' : 'light')
    } catch {
      // Private mode — the toggle still works for this session.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={light ? 'Switch to dark theme' : 'Switch to light theme'}
      title={light ? 'Switch to dark theme' : 'Switch to light theme'}
      className="inline-flex size-7 items-center justify-center rounded-md border border-line text-fg-muted transition hover:border-line-strong hover:bg-surface-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {light ? <Moon className="size-3.5" aria-hidden /> : <Sun className="size-3.5" aria-hidden />}
    </button>
  )
}
