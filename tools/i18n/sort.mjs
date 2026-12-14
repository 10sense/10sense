// Rewrites every packages/shared/i18n/locales/<namespace>/<lang>.json with keys
// sorted (code-unit order) at every level. Run `pnpm i18n:sort` after editing
// the catalog and after every Tolgee pull, then Prettier.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../packages/shared/i18n/locales', import.meta.url))

function sortKeys(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, sortKeys(value[key])])
  )
}

for (const ns of readdirSync(root, { withFileTypes: true })) {
  if (!ns.isDirectory()) continue
  for (const file of readdirSync(join(root, ns.name))) {
    if (!file.endsWith('.json')) continue
    const path = join(root, ns.name, file)
    const sorted = sortKeys(JSON.parse(readFileSync(path, 'utf8')))
    writeFileSync(path, `${JSON.stringify(sorted, null, 2)}\n`)
  }
}
