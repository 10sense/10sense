import { chmodSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const defaultFile = fileURLToPath(new URL('../data/multiadmin.db', import.meta.url))

/**
 * The SQLite database to use. The default one lives in a folder only its owner
 * can enter, because it holds API secrets in plain text.
 */
export function databaseUrl(): string {
  const override = process.env.MULTIADMIN_DATABASE_URL
  if (override) return override
  const dir = dirname(defaultFile)
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  chmodSync(dir, 0o700)
  return `file:${defaultFile}`
}
