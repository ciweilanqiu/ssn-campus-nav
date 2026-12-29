/** Runs every check except full routing parity, four at a time. Logs go to the
 * system temp folder. Pass a pattern to run some of them: npm run check -- admin
 * Needs Google Chrome and Python 3.10 or newer. */
import { spawn, spawnSync } from 'node:child_process'
import { createWriteStream, mkdtempSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontend = fileURLToPath(new URL('..', import.meta.url))
const only = new RegExp(process.argv[2] || '.')
const logs = mkdtempSync(join(tmpdir(), 'campus-checks-'))

// Leftover Python settings can point at another installation.
const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }
for (const name of ['VIRTUAL_ENV', 'PYTHONHOME', 'PYTHONPATH']) delete env[name]
// Windows can have a python3 that only opens the Store, so try running each one.
const interpreter = ['python3', 'python', 'py -3'].find(name =>
  spawnSync(name + ' -c "import sys; sys.exit(sys.version_info < (3, 10))"', { shell: true, env, windowsHide: true }).status === 0)
if (!interpreter) throw new Error('Install Python 3.10 or newer, then run the checks again.')
const python = script => ({ name: script.split(' ')[0], command: interpreter + ' ../backend/scripts/' + script })

// The .cjs scripts need a separate preview server, so they stay manual.
const scripts = (await readdir(join(frontend, 'scripts'))).filter(name => /^verify_.*\.mjs$/.test(name))
const checks = [
  ...scripts.map(name => ({ name, command: 'node scripts/' + name })),
  { name: 'lint', command: 'npm run lint' },
  { name: 'render_tiles', command: 'node scripts/render_tiles.mjs --check' },
  python('route_quality_test.py 200'), python('validate_walkway_graph.py'), python('bake_static_data.py --check'),
].filter(check => only.test(check.name))

const failed = []
const run = ({ name, command }) => new Promise(resolve => {
  const started = Date.now()
  const log = createWriteStream(join(logs, name + '.log'))
  const child = spawn(command, { cwd: frontend, env, shell: true, windowsHide: true })
  child.stdout.pipe(log, { end: false })
  child.stderr.pipe(log, { end: false })
  child.on('close', code => {
    log.end()
    if (code !== 0) failed.push(name)
    console.log(code === 0 ? 'PASS' : 'FAIL', name, Math.round((Date.now() - started) / 1000) + 's')
    resolve()
  })
})

// Map motion measures frames and navigation load starts 100 clients at once, so
// each runs alone after the others. The network budget is the longest and counts
// requests on a virtual clock, so it starts first.
const last = checks.filter(check => ['verify_map_motion.mjs', 'verify_navigation_load.mjs'].includes(check.name))
const queue = checks.filter(check => !last.includes(check))
  .sort((a, b) => Number(b.name.includes('network_budget')) - Number(a.name.includes('network_budget')))

if (!process.argv[2]) await run({ name: 'build', command: 'npm run build:cloudflare' })
if (!failed.length) {
  await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await run(queue.shift()) }))
  for (const check of last) await run(check)
}
if (!checks.length) failed.push('no check matches ' + only)
console.log(failed.length ? `${failed.length} failed: ${failed.join(', ')}` : 'All checks passed.', 'Logs:', logs)
process.exitCode = failed.length ? 1 : 0
