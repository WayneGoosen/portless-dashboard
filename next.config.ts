import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // `portless` is Node-only and must not be traced/bundled by Next's server
  // compiler — it resolves filesystem state at runtime.
  serverExternalPackages: ['portless'],
}

export default nextConfig
