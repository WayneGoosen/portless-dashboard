#!/usr/bin/env node
/**
 * Stand-in for the portless CLI so the mutation tests never touch the real
 * install or the developer's ~/.portless. It applies alias add/remove and
 * prune to the fixture routes.json, mirroring what portless would do.
 */
import fs from 'node:fs'
import path from 'node:path'

const stateDir = process.env.PORTLESS_DIR
if (!stateDir) {
  console.error('fake-portless requires PORTLESS_DIR')
  process.exit(1)
}

const routesPath = path.join(stateDir, 'routes.json')

function load() {
  try {
    return JSON.parse(fs.readFileSync(routesPath, 'utf8'))
  } catch {
    return []
  }
}

function save(routes) {
  fs.mkdirSync(stateDir, { recursive: true })
  fs.writeFileSync(routesPath, JSON.stringify(routes, null, 2))
}

const [command, ...args] = process.argv.slice(2)

if (command === 'alias' && args[0] === '--remove') {
  const hostname = args[1]
  save(load().filter((route) => route.hostname !== hostname))
  console.log(`Removed ${hostname}`)
} else if (command === 'alias') {
  const [hostname, port] = args
  const routes = load().filter((route) => route.hostname !== hostname)
  routes.push({ hostname, port: Number(port), pid: 0 })
  save(routes)
  console.log(`Registered ${hostname} -> localhost:${port}`)
} else if (command === 'prune') {
  console.log('Pruned 0 stale routes')
} else {
  console.error(`fake-portless: unsupported command ${command}`)
  process.exit(1)
}
