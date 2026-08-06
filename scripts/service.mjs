#!/usr/bin/env node
/**
 * Install the dashboard as a background service that survives logout and
 * reboot, and register it with portless so it lives at a stable URL.
 *
 *   node scripts/service.mjs install [--port 7717] [--name dashboard]
 *   node scripts/service.mjs uninstall
 *   node scripts/service.mjs status
 *   node scripts/service.mjs logs
 *
 * macOS uses a launchd user agent; Linux uses a systemd user unit.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LABEL = 'com.portless.dashboard'
const DEFAULT_PORT = 7717
const DEFAULT_NAME = 'dashboard'

const NODE = process.execPath
const NEXT_BIN = path.join(REPO, 'node_modules', 'next', 'dist', 'bin', 'next')
// `next start` only honours -H; the HOSTNAME env var is ignored, so passing it
// as a flag is the only way to actually bind loopback instead of every address.
const BIND_HOST = '127.0.0.1'
// launchd and systemd do not inherit a login shell, so PATH must be explicit —
// and must include the directory holding `node` and the global `portless`.
const SERVICE_PATH = [
  path.dirname(NODE),
  '/opt/homebrew/bin',
  '/usr/local/bin',
  '/usr/bin',
  '/bin',
  '/usr/sbin',
  '/sbin',
].join(':')

const PLIST = path.join(os.homedir(), 'Library', 'LaunchAgents', `${LABEL}.plist`)
const UNIT = path.join(os.homedir(), '.config', 'systemd', 'user', 'portless-dashboard.service')
const LOG =
  process.platform === 'darwin'
    ? path.join(os.homedir(), 'Library', 'Logs', 'portless-dashboard.log')
    : path.join(os.homedir(), '.local', 'state', 'portless-dashboard.log')

const CONFIG_FILE = path.join(REPO, '.portless-dashboard', 'service.json')

function parseArgs(argv) {
  const args = { port: DEFAULT_PORT, name: DEFAULT_NAME, alias: true }
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--port') args.port = Number.parseInt(argv[++i], 10)
    else if (argv[i] === '--name') args.name = argv[++i]
    else if (argv[i] === '--no-alias') args.alias = false
  }
  if (!Number.isInteger(args.port) || args.port < 1 || args.port > 65535) {
    fail(`--port must be a whole number between 1 and 65535`)
  }
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(args.name)) {
    fail('--name must contain only lowercase letters, digits and hyphens')
  }
  return args
}

const log = (message) => console.log(message)
function fail(message) {
  console.error(`\n  error: ${message}\n`)
  process.exit(1)
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', ...options })
  return {
    ok: result.status === 0,
    stdout: (result.stdout ?? '').trim(),
    stderr: (result.stderr ?? '').trim(),
  }
}

function portlessAvailable() {
  return run('portless', ['--version']).ok
}

function plistBody(port) {
  const entries = [
    ['PORT', String(port)],
    ['NODE_ENV', 'production'],
    ['PATH', SERVICE_PATH],
  ]
    .map(([key, value]) => `\t\t<key>${key}</key>\n\t\t<string>${value}</string>`)
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
\t<key>Label</key>
\t<string>${LABEL}</string>
\t<key>ProgramArguments</key>
\t<array>
\t\t<string>${NODE}</string>
\t\t<string>${NEXT_BIN}</string>
\t\t<string>start</string>
\t\t<string>-H</string>
\t\t<string>${BIND_HOST}</string>
\t</array>
\t<key>WorkingDirectory</key>
\t<string>${REPO}</string>
\t<key>EnvironmentVariables</key>
\t<dict>
${entries}
\t</dict>
\t<key>RunAtLoad</key>
\t<true/>
\t<key>KeepAlive</key>
\t<true/>
\t<key>StandardOutPath</key>
\t<string>${LOG}</string>
\t<key>StandardErrorPath</key>
\t<string>${LOG}</string>
</dict>
</plist>
`
}

function unitBody(port) {
  return `[Unit]
Description=portless dashboard
After=network.target

[Service]
Type=simple
WorkingDirectory=${REPO}
ExecStart=${NODE} ${NEXT_BIN} start -H ${BIND_HOST}
Environment=PORT=${port}
Environment=NODE_ENV=production
Environment=PATH=${SERVICE_PATH}
Restart=always
RestartSec=3
StandardOutput=append:${LOG}
StandardError=append:${LOG}

[Install]
WantedBy=default.target
`
}

/** Is anything currently listening on this port? */
function portInUse(port) {
  return run('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN']).ok
}

/**
 * Booting out a service is asynchronous — the old process can still hold the
 * port when the replacement tries to bind. That produces EADDRINUSE, and
 * KeepAlive then respawn-loops until launchd throttles the job away. Waiting
 * for the port to clear is what makes reinstall-over-running work.
 */
async function waitForPortFree(port, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (!portInUse(port)) return true
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  return false
}

async function loadService(port) {
  if (process.platform === 'darwin') {
    const domain = `gui/${process.getuid()}`
    // Remove any previous registration first; bootstrap fails on a duplicate.
    run('launchctl', ['bootout', `${domain}/${LABEL}`])
    if (!(await waitForPortFree(port))) {
      fail(
        `port ${port} is still in use after stopping the old service.\n` +
          `    Find the holder with:  lsof -nP -iTCP:${port} -sTCP:LISTEN`,
      )
    }

    const result = run('launchctl', ['bootstrap', domain, PLIST])
    if (!result.ok) {
      // Older macOS releases predate bootstrap.
      const legacy = run('launchctl', ['load', '-w', PLIST])
      if (!legacy.ok) {
        fail(
          `launchctl could not load the agent.\n` +
            `    bootstrap: ${result.stderr || '(no output)'}\n` +
            `    load:      ${legacy.stderr || '(no output)'}`,
        )
      }
    }

    // `launchctl load` exits 0 even when it does nothing, so confirm the job
    // actually registered rather than trusting the exit code.
    if (!run('launchctl', ['list']).stdout.includes(LABEL)) {
      fail(
        `the agent did not register with launchd.\n` +
          `    bootstrap said: ${result.stderr || '(no output)'}`,
      )
    }
    return
  }

  run('systemctl', ['--user', 'daemon-reload'])
  run('systemctl', ['--user', 'stop', 'portless-dashboard.service'])
  if (!(await waitForPortFree(port))) {
    fail(`port ${port} is still in use after stopping the old service.`)
  }
  const result = run('systemctl', ['--user', 'enable', '--now', 'portless-dashboard.service'])
  if (!result.ok) fail(`systemctl could not start the unit: ${result.stderr}`)
}

function unloadService() {
  if (process.platform === 'darwin') {
    const domain = `gui/${process.getuid()}`
    if (!run('launchctl', ['bootout', `${domain}/${LABEL}`]).ok) {
      run('launchctl', ['unload', '-w', PLIST])
    }
    return
  }
  run('systemctl', ['--user', 'disable', '--now', 'portless-dashboard.service'])
  run('systemctl', ['--user', 'daemon-reload'])
}

/** Force the agent to stop and respawn, without touching the plist. */
function restartService() {
  if (process.platform === 'darwin') {
    return run('launchctl', ['kickstart', '-k', `gui/${process.getuid()}/${LABEL}`]).ok
  }
  return run('systemctl', ['--user', 'restart', 'portless-dashboard.service']).ok
}

async function pollServer(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/`, {
        headers: { host: 'localhost' },
      })
      if (response.ok) return true
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  return false
}

/**
 * Wait for the service to answer, restarting it once if it does not.
 *
 * Observed when switching Node versions: the agent spawns and even logs
 * "Ready", but never binds — typically because the previous version's process
 * was still shutting down. The job is live, so KeepAlive sees nothing wrong and
 * never respawns it. One kickstart clears it.
 */
async function waitForServer(port, timeoutMs = 45_000) {
  if (await pollServer(port, timeoutMs)) return true

  log('  … not responding yet, restarting the agent once')
  if (!restartService()) return false
  return pollServer(port, timeoutMs)
}

async function install(argv) {
  const { port, name, alias } = parseArgs(argv)

  if (process.platform !== 'darwin' && process.platform !== 'linux') {
    fail(`${process.platform} is not supported; run \`npm run start\` yourself instead.`)
  }
  if (!fs.existsSync(NEXT_BIN)) fail('Dependencies are missing — run `npm install` first.')

  log('\n  portless dashboard — install\n')

  log('  building…')
  try {
    execFileSync('npm', ['run', 'build'], { cwd: REPO, stdio: 'pipe' })
  } catch (error) {
    fail(`build failed:\n${error.stdout?.toString() ?? error.message}`)
  }
  log('  ✓ built')

  fs.mkdirSync(path.dirname(LOG), { recursive: true })
  if (process.platform === 'darwin') {
    fs.mkdirSync(path.dirname(PLIST), { recursive: true })
    fs.writeFileSync(PLIST, plistBody(port))
    log(`  ✓ wrote ${PLIST.replace(os.homedir(), '~')}`)
  } else {
    fs.mkdirSync(path.dirname(UNIT), { recursive: true })
    fs.writeFileSync(UNIT, unitBody(port))
    log(`  ✓ wrote ${UNIT.replace(os.homedir(), '~')}`)
  }

  await loadService(port)
  log('  ✓ service loaded (starts at login, restarts on crash)')

  if (!(await waitForServer(port))) {
    fail(`the service did not answer on port ${port}. Check the log:\n    tail -f ${LOG}`)
  }
  log(`  ✓ responding on http://127.0.0.1:${port}`)

  let url = `http://localhost:${port}`
  if (alias) {
    if (!portlessAvailable()) {
      log('\n  ! `portless` is not on PATH, so no alias was registered.')
    } else {
      const result = run('portless', ['alias', name, String(port)], { cwd: REPO })
      if (result.ok) {
        url = `https://${name}.localhost`
        log(`  ✓ registered portless alias ${name} → :${port}`)
      } else {
        log(`\n  ! could not register the alias: ${result.stderr || result.stdout}`)
      }
    }
  }

  fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true })
  fs.writeFileSync(CONFIG_FILE, JSON.stringify({ port, name, alias, url }, null, 2))

  log(`\n  running in the background at  ${url}\n`)
  log(`  logs       tail -f ${LOG}`)
  log('  stop it    npm run service:uninstall\n')
}

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'))
  } catch {
    return { port: DEFAULT_PORT, name: DEFAULT_NAME, alias: true }
  }
}

function uninstall() {
  const { name, alias } = readConfig()
  log('\n  portless dashboard — uninstall\n')

  unloadService()
  log('  ✓ service stopped')

  for (const file of [PLIST, UNIT, CONFIG_FILE]) {
    if (fs.existsSync(file)) {
      fs.rmSync(file)
      log(`  ✓ removed ${file.replace(os.homedir(), '~')}`)
    }
  }

  if (alias && portlessAvailable()) {
    const result = run('portless', ['alias', '--remove', name])
    log(result.ok ? `  ✓ removed portless alias ${name}` : `  ! alias ${name} was not registered`)
  }

  log('')
}

async function status() {
  const { port, url } = readConfig()

  const listed =
    process.platform === 'darwin'
      ? run('launchctl', ['list']).stdout.includes(LABEL)
      : run('systemctl', ['--user', 'is-enabled', 'portless-dashboard.service']).ok

  let responding = false
  try {
    responding = (await fetch(`http://127.0.0.1:${port}/`, { headers: { host: 'localhost' } })).ok
  } catch {
    responding = false
  }

  log('')
  log(`  service     ${listed ? 'installed' : 'not installed'}`)
  log(`  responding  ${responding ? `yes, on :${port}` : 'no'}`)
  log(`  url         ${url ?? `http://localhost:${port}`}`)
  log(`  log         ${LOG}`)
  log('')
  if (!listed || !responding) process.exitCode = 1
}

const [command, ...rest] = process.argv.slice(2)

switch (command) {
  case 'install':
    await install(rest)
    break
  case 'uninstall':
    uninstall()
    break
  case 'status':
    await status()
    break
  case 'logs':
    if (!fs.existsSync(LOG)) fail(`no log yet at ${LOG}`)
    spawnSync('tail', ['-f', LOG], { stdio: 'inherit' })
    break
  default:
    log(`
  portless dashboard service

    npm run service:install     build, install and start in the background
    npm run service:uninstall   stop and remove
    npm run service:status      is it installed and responding?
    npm run service:logs        follow the log

  install options:
    --port <n>    port to listen on (default ${DEFAULT_PORT})
    --name <s>    portless alias name (default "${DEFAULT_NAME}")
    --no-alias    skip portless alias registration
`)
    process.exitCode = command ? 1 : 0
}
