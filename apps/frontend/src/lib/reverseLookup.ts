import { computed, reactive, ref } from 'vue'
import { getJson } from '@/lib/api'
import { ReverseLookupSchema } from '@shared/zod/reporting/insight.dto'

/** The names of those addresses that have one (`diagnostics/dns/reverse_lookup`). */
export async function lookUpNames(addresses: string[]): Promise<Map<string, string>> {
  if (addresses.length === 0) return new Map()
  const found = ReverseLookupSchema.parse(
    await getJson(
      '/diagnostics/dns/reverse_lookup',
      undefined,
      Object.fromEntries(addresses.map((address, i) => [`address[${i}]`, address])),
      // The firewall asks for them one after the other.
      { timeout: 60_000 }
    )
  )
  return new Map(
    Object.entries(found ?? {}).filter(
      (entry): entry is [string, string] => entry[1] !== false && entry[0] !== entry[1]
    )
  )
}

/** Upstream asks for the names of this many addresses at a time. */
const BATCH = 50

/**
 * Host names by address, from reverse DNS, looked up once each: null while
 * the lookup runs, '' for an address without one; `busy` while any lookup
 * runs. For a store to keep.
 */
export function hostNames() {
  const names = reactive(new Map<string, string | null>())
  const running = ref(0)
  const busy = computed(() => running.value > 0)

  /** Looks up the names of the addresses not looked up yet. A failed lookup leaves them nameless. */
  async function lookUp(addresses: readonly string[]) {
    const unknown = [...new Set(addresses)].filter((address) => address && !names.has(address))
    for (const address of unknown) names.set(address, null)
    const batches: string[][] = []
    for (let i = 0; i < unknown.length; i += BATCH) batches.push(unknown.slice(i, i + BATCH))
    if (batches.length === 0) return
    running.value++
    try {
      await Promise.all(
        batches.map(async (batch) => {
          const found = await lookUpNames(batch).catch(() => new Map<string, string>())
          for (const address of batch) names.set(address, found.get(address) ?? '')
        })
      )
    } finally {
      running.value--
    }
  }

  return { names, busy, lookUp }
}
