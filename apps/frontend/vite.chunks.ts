import type { Rollup } from 'vite'

type ManualChunkMeta = Rollup.ManualChunkMeta

// One chunk per feature folder (the nav rail's sections, plus login, tools, mock and
// multiadmin), one for the code they share and one for Vuetify, so a page fetches a
// handful of files and every other page of its section is already loaded. Shared
// code ("ui") never imports a feature, so the chunks import each other in one
// direction only.

/** Who pays for which module. Rollup's default chunking places what this leaves out. */
function chunkForPath(id: string): string | undefined {
  const pkg = id.match(
    /\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?((?:@[^/]+\/)?[^/]+)\//
  )?.[1]
  if (pkg) {
    if (pkg === 'vuetify' || pkg.startsWith('@vuetify/')) return 'vuetify'
    // Chart.js and what only it uses.
    if (
      /^(chart\.js|chartjs-|vue-chartjs$|@robloche\/chartjs-|@kurkle\/color$|date-fns$)/.test(pkg)
    ) {
      return 'charts'
    }
    // Any other package (dompurify, qrcode, ...) loads with the first page that uses
    // it. A named chunk: Rollup merges only unnamed chunks, so it takes no other code.
    return pkg.replace(/^@/, '').replace('/', '-')
  }

  // The chart components with Chart.js, or every page would load it with "ui".
  if (id.includes('/apps/frontend/src/features/app/components/charts/')) return 'charts'
  const feature = id.match(/\/apps\/frontend\/src\/features\/([^/]+)\//)?.[1]
  if (feature) return feature === 'app' ? 'ui' : feature
  // Stores, lib, plugins and the API's schemas, which the shared stores import too.
  if (/\/apps\/frontend\/src\/|\/packages\/shared\//.test(id)) return 'ui'
  return undefined
}

/**
 * The modules the entry imports statically. They stay in the entry chunk: put into a
 * feature's chunk, they would make the entry import the whole chunk.
 */
function entryModules({ getModuleIds, getModuleInfo }: ManualChunkMeta): Set<string> {
  const seen = new Set<string>()
  const queue = [...getModuleIds()].filter((id) => getModuleInfo(id)?.isEntry)
  for (const id of queue) {
    if (seen.has(id)) continue
    seen.add(id)
    queue.push(...(getModuleInfo(id)?.importedIds ?? []))
  }
  return seen
}

/**
 * Zod and its configuration share a chunk, although the entry imports them. Every chunk
 * with a schema imports this one, so the configuration runs before any schema is created.
 * In the entry chunk it would run after the chunks the entry imports, schemas included.
 */
function isZod(id: string): boolean {
  return /\/node_modules\/zod\/|\/apps\/frontend\/src\/lib\/zodConfig\.ts$/.test(id)
}

// Rollup hands every call of one output the same `getModuleInfo`.
const entryCache = new WeakMap<ManualChunkMeta['getModuleInfo'], Set<string>>()

export const manualChunks: Rollup.GetManualChunk = (id, meta) => {
  let entry = entryCache.get(meta.getModuleInfo)
  if (!entry) {
    entry = entryModules(meta)
    entryCache.set(meta.getModuleInfo, entry)
  }
  if (isZod(id)) return 'zod'
  return entry.has(id) ? undefined : chunkForPath(id)
}
