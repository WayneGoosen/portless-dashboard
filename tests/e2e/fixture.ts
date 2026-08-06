import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import type { AddressInfo } from 'node:net'

import { FIXTURE_DIR } from '../../playwright.config'

export interface FixtureRoute {
  hostname: string
  port: number
  pid: number
}

export const routesFile = () => path.join(FIXTURE_DIR, 'routes.json')

/** Seed the fixture state directory the dashboard reads instead of ~/.portless. */
export function seedStateDir(routes: FixtureRoute[] = []): void {
  fs.mkdirSync(FIXTURE_DIR, { recursive: true })
  fs.writeFileSync(path.join(FIXTURE_DIR, 'proxy.port'), '443')
  fs.writeFileSync(path.join(FIXTURE_DIR, 'proxy.tls'), '1')
  fs.writeFileSync(path.join(FIXTURE_DIR, 'ca.trusted'), 'fixture')
  writeRoutes(routes)
}

export function writeRoutes(routes: FixtureRoute[]): void {
  fs.mkdirSync(FIXTURE_DIR, { recursive: true })
  fs.writeFileSync(routesFile(), JSON.stringify(routes, null, 2))
}

export function readRoutes(): FixtureRoute[] {
  try {
    return JSON.parse(fs.readFileSync(routesFile(), 'utf8'))
  } catch {
    return []
  }
}

export interface FakeApp {
  port: number
  close: () => Promise<void>
}

/**
 * A throwaway dev server on an ephemeral port. The dashboard probes routes at
 * `http://127.0.0.1:<port>`, so this is indistinguishable from a real app.
 */
export function startFakeApp(options: {
  title?: string
  poweredBy?: string
  body?: string
  redirectTo?: string
} = {}): Promise<FakeApp> {
  const { title = 'Fake App', poweredBy, body = '', redirectTo } = options

  const server = http.createServer((request, response) => {
    if (redirectTo && request.url === '/') {
      response.writeHead(307, { location: redirectTo, 'content-type': 'text/html' })
      response.end('')
      return
    }

    if (request.url === '/favicon.ico') {
      // Smallest valid GIF, so the favicon proxy has something real to serve.
      const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')
      response.writeHead(200, { 'content-type': 'image/gif' })
      response.end(gif)
      return
    }

    const headers: Record<string, string> = { 'content-type': 'text/html; charset=utf-8' }
    if (poweredBy) headers['x-powered-by'] = poweredBy
    response.writeHead(200, headers)
    response.end(`<!doctype html><html><head><title>${title}</title></head><body>${body}</body></html>`)
  })

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo
      resolve({
        port,
        close: () =>
          new Promise<void>((done) => {
            server.closeAllConnections?.()
            server.close(() => done())
          }),
      })
    })
  })
}
