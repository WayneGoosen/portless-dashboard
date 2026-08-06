import os from 'node:os'
import path from 'node:path'

/**
 * Resolve the portless state directory.
 *
 * `PORTLESS_DIR` is the testability seam: point it at a fixture directory so
 * tests never read or write the developer's real portless state.
 */
export function stateDir(): string {
  const override = process.env.PORTLESS_DIR?.trim()
  return override ? path.resolve(override) : path.join(os.homedir(), '.portless')
}

export const routesPath = () => path.join(stateDir(), 'routes.json')
export const proxyPidPath = () => path.join(stateDir(), 'proxy.pid')
export const proxyPortPath = () => path.join(stateDir(), 'proxy.port')
export const proxyTlsPath = () => path.join(stateDir(), 'proxy.tls')
export const caTrustedPath = () => path.join(stateDir(), 'ca.trusted')
