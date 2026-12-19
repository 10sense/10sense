import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import {
  MemorySchema,
  type MallocType,
  type MemoryZone,
} from '@shared/zod/settings/activity/memory.dto'

/** A number the firewall did not give is undefined, which is not 0. */
type Amount = number | undefined

/** One kernel malloc type (`vmstat -m`). */
export interface MemoryType {
  /** The name, made unique (see `uniqueIds`); the same after a refresh. Names a drawer in the URL. */
  id: string
  /** As the firewall says; may be empty. */
  name: string
  inUse: Amount
  /** Bytes. */
  memoryUse: Amount
  requests: Amount
  /** The allocation sizes in bytes that the firewall listed; empty for large allocations. */
  sizes: number[]
}

/** One UMA zone (`vmstat -z`). */
export interface ZoneRow {
  /** Unique within the list, for the table only: zone names repeat. */
  id: string
  name: string
  /** Bytes per item. */
  itemSize: Amount
  /** 0 means the zone has no limit. */
  limit: Amount
  used: Amount
  free: Amount
  requests: Amount
  failures: Amount
}

export interface MemoryTotals {
  /** Bytes held by the malloc types; undefined when the list or one of its values is unknown. */
  types: Amount
  /** Bytes in use in the zones (item size times items used); undefined likewise. */
  zones: Amount
}

/**
 * A name's id is the name, with `#2`, `#3` ... on a repeat so that rows stay
 * distinct; a name that is empty becomes `#`. Both stay usable in a URL once
 * encoded and are stable as long as the firewall's order is.
 */
function uniqueIds(names: string[]): string[] {
  const taken = new Set<string>()
  return names.map((name) => {
    const base = name === '' ? '#' : name
    let id = base
    for (let n = 2; taken.has(id); n++) id = `${base}#${n}`
    taken.add(id)
    return id
  })
}

/** The sum, or undefined for no list or a value that is not known: a partial sum would understate. */
function sum(values: Amount[] | undefined): Amount {
  if (!values || values.some((value) => value === undefined)) return undefined
  return values.reduce<number>((total, value) => total + (value ?? 0), 0)
}

const toType = (item: MallocType, id: string): MemoryType =>
  Object.freeze({
    id,
    // Upstream renames `type` to `name`; the lab firewall still says `type`.
    name: item.type || item.name,
    inUse: item['in-use'],
    memoryUse: item['memory-use'],
    requests: item.requests,
    sizes: item.size.filter((size): size is number => size !== undefined),
  })

const toZone = (item: MemoryZone, id: string): ZoneRow =>
  Object.freeze({
    id,
    name: item.name,
    itemSize: item.size,
    limit: item.limit,
    used: item.used,
    free: item.free,
    requests: item.requests,
    failures: item.fail,
  })

/**
 * The kernel's memory statistics (OPNsense\Diagnostics\Api\SystemController,
 * `memory`, which runs `vmstat -m -z`). Read only. It runs on request, and a
 * reload keeps the rows on screen.
 *
 * Upstream bugs and quirks (see the DTO for the rest):
 * - Its totals add up bytes (types) and item counts (zones) and label both "k".
 *   The totals here are computed: the bytes of the types, and item size times
 *   items used for the zones.
 * - The zones overlap: some are caches on top of the page allocator (the two
 *   "vm pgcache" zones, the ZFS buffers), so the zone total is memory handed
 *   out, not memory on top of the types.
 * - Zone names repeat.
 *
 * The malloc types are the list; the zones come from the same answer.
 */
export const useMemoryStore = defineStore('settings/activity/memory', () => {
  /** The statistics have loaded at least once. */
  const isLoaded = ref(false)
  const zones = ref<ZoneRow[]>([])
  /** Whether the answer had the list: an answer without it makes its total unknown, not 0. */
  const hasTypes = ref(false)
  const hasZones = ref(false)

  let latest = 0
  const list = listSlice<MemoryType>({
    loadFailed: msg('settings.activity.statistics.errors.load'),
    async fetch() {
      const call = ++latest
      const body = MemorySchema.parse(await getJson('/diagnostics/system/memory'))
      const source = body.vmstat ?? body
      const types = source['malloc-statistics']?.memory
      const zoneItems = source['memory-zone-statistics']?.zone
      // `[]`, which upstream answers when the script fails, has neither.
      if (!types && !zoneItems) throw new Error('The answer has no memory statistics')
      const typeIds = uniqueIds((types ?? []).map((item) => item.type || item.name))
      const zoneIds = uniqueIds((zoneItems ?? []).map((item) => item.name))
      // The slice drops the rows of a call that is not the newest; so do the zones.
      if (call === latest) {
        zones.value = (zoneItems ?? []).map((item, i) => toZone(item, zoneIds[i] ?? ''))
        hasTypes.value = types !== undefined
        hasZones.value = zoneItems !== undefined
        isLoaded.value = true
      }
      return (types ?? []).map((item, i) => toType(item, typeIds[i] ?? ''))
    },
  })

  const totals = computed<MemoryTotals>(() => ({
    types: hasTypes.value ? sum(list.rows.map((row) => row.memoryUse)) : undefined,
    zones: hasZones.value
      ? sum(
          zones.value.map((zone) =>
            zone.itemSize === undefined || zone.used === undefined
              ? undefined
              : zone.itemSize * zone.used
          )
        )
      : undefined,
  }))

  return { list, zones, totals, isLoaded }
})
