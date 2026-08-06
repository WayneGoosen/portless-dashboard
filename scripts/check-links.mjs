#!/usr/bin/env node
/**
 * Verify that every relative link in the repo's markdown points at a file that
 * is actually tracked by git.
 *
 * `mkdocs build --strict` already covers pages inside the site, but README.md
 * and the root files are not part of that build, so a link there can rot
 * unnoticed. Checking against `git ls-files` rather than the filesystem also
 * catches the case where a file exists locally but was never committed — which
 * is exactly how a broken docs link reached CI once already.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

// Tracked files, plus untracked ones git would pick up on the next commit.
// Ignored files are excluded, so a link into build output still fails. In CI the
// working tree is the committed tree, making this exactly what the repo ships.
const tracked = new Set(
  execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean),
)

const markdown = [...tracked].filter(
  (file) => file.endsWith('.md') && !file.startsWith('.claude/'),
)

// Matches [text](target); skips anchors, absolute URLs and mail links.
const LINK = /\[[^\]]*\]\(([^)]+)\)/g

let broken = 0
let checked = 0

for (const file of markdown) {
  const body = fs.readFileSync(file, 'utf8')

  for (const [, rawTarget] of body.matchAll(LINK)) {
    const target = rawTarget.trim().split('#')[0].split(' ')[0]
    if (!target || /^(https?:|mailto:|#)/.test(target)) continue

    checked += 1
    const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file), target))
    if (!tracked.has(resolved) && !tracked.has(`${resolved}/index.md`)) {
      console.error(`  ✗ ${file} → ${target}`)
      broken += 1
    }
  }
}

if (broken > 0) {
  console.error(`\n${broken} broken link${broken === 1 ? '' : 's'} (of ${checked} checked).`)
  console.error('Targets must exist and not be gitignored, or CI will not see them.')
  process.exit(1)
}

console.log(`✓ ${checked} relative markdown links resolve to tracked files.`)
