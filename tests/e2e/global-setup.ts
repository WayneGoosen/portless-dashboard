import { seedStateDir } from './fixture'

/**
 * The state directory must exist before `next start` boots, because the SSE
 * endpoint sets up an fs.watch on it at connection time.
 */
export default function globalSetup() {
  seedStateDir([])
}
