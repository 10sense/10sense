import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openDb } from '../db'

const root = fileURLToPath(new URL('../..', import.meta.url))

/** A migrated database in a temporary folder. Call `close` when done. */
export function createTestDb() {
  const dir = mkdtempSync(join(tmpdir(), 'multiadmin-'))
  const url = `file:${join(dir, 'test.db')}`
  execFileSync(join(root, 'node_modules/.bin/prisma'), ['migrate', 'deploy'], {
    cwd: root,
    env: { ...process.env, MULTIADMIN_DATABASE_URL: url },
    stdio: 'pipe',
  })
  const db = openDb(url)
  return {
    db,
    async close() {
      await db.$disconnect()
      rmSync(dir, { recursive: true, force: true })
    },
  }
}
