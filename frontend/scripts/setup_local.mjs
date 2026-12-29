/** Prepares the local database for npm run dev:cloudflare and adds a local Super Admin.
 * Everything stays on this computer: it needs no Cloudflare account and never uses --remote.
 * The random access key goes to frontend/local-admin.key, which Git ignores. */
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { digest, newKey } from '../worker/auth.js'

const cli = fileURLToPath(new URL('../node_modules/cf/bin/cf', import.meta.url))
const config = readFileSync(new URL('../cloudflare.config.ts', import.meta.url), 'utf8')
const database = config.match(/bindings\.d1\(\{[^}]*\bid: '([^']+)'/)?.[1]
if (!database) throw new Error('No D1 database ID in cloudflare.config.ts.')

function query(sql, params) {
  const result = spawnSync(process.execPath, [cli, 'd1', 'raw', database, '--local', '--body', JSON.stringify({ sql, params })], {
    cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8',
  })
  if (result.error || result.status !== 0) throw new Error('The local database command failed.\n' + (result.stderr || result.stdout || result.error))
}

const key = newKey()
query(readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'))
// Running this again replaces the key.
query(`INSERT INTO admins (id,username,role,key_hash) VALUES ('local-admin','local-admin','superadmin',?)
  ON CONFLICT(id) DO UPDATE SET key_hash=excluded.key_hash`, [await digest(key)])
writeFileSync(new URL('../local-admin.key', import.meta.url), key + '\n', { mode: 0o600 })
console.log('Local database ready. Sign in at /admin as local-admin with the key in frontend/local-admin.key.')
