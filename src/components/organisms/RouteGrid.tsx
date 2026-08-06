'use client'

import { AnimatePresence, motion } from 'motion/react'

import { EmptyState } from '@/components/molecules/EmptyState'
import { RouteCard } from '@/components/organisms/RouteCard'
import type { RouteView } from '@/types'

export function RouteGrid({ routes, home }: { routes: RouteView[]; home?: string }) {
  if (routes.length === 0) return <EmptyState />

  return (
    <div
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
      data-testid="route-grid"
      data-count={routes.length}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {routes.map((route) => (
          <motion.div
            key={route.hostname}
            layout
            // Grid items default to `min-width: auto`, so without this a long
            // unbreakable hostname sets a floor the card cannot shrink below.
            className="min-w-0"
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <RouteCard route={route} home={home} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
