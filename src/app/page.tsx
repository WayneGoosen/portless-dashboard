import os from 'node:os'

import { LiveDashboard } from '@/components/organisms/LiveDashboard'
import { buildSnapshot } from '@/services/snapshot'

// Portless state is read live from disk on every request; nothing here is cacheable.
export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const initial = await buildSnapshot()
  return <LiveDashboard initial={initial} home={os.homedir()} />
}
