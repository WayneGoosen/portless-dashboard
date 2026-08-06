import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // `portless` is Node-only and must not be traced/bundled by Next's server
  // compiler — it resolves filesystem state at runtime.
  serverExternalPackages: ['portless'],

  // The E2E suite builds the app before running it. Without a separate output
  // directory that build overwrites `.next` underneath an already-running
  // installed service, which then serves HTML referencing chunk hashes that no
  // longer exist on disk — every asset 500s until the service is restarted.
  distDir: process.env.NEXT_DIST_DIR || '.next',
}

export default nextConfig
