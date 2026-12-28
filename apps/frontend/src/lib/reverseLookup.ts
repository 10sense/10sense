import { reactive, ref } from 'vue'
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

/** How long a failed lookup stands before its addresses may be looked up again (ms). */
const RETRY_AFTER = 120_000

/**
 * Host names by address, from reverse DNS, looked up once each: null while
 * the lookup waits or runs, '' for an address without one; `busy` while any
 * lookup runs. For a store to keep.
 *
 * One request at a time, as the firewall looks the addresses up one after the
 * other anyway: more requests would only wait for each other there.
 *
 * An address whose lookup failed is '' too, until it is asked for again
 * `RETRY_AFTER` later. It is then looked up in a batch half the size of the
 * one that failed, as a batch that timed out would time out again.
 */
export function hostNames() {
  const names = reactive(new Map<string, string | null>())
  /** The addresses whose lookup failed: when to look them up again, in a batch of which size. */
  const failed = new Map<string, { retryAt: number; size: number }>()
  /** The addresses waiting for their lookup, in the order asked for. */
  const queue: string[] = []
  let draining: Promise<void> | undefined
  const busy = ref(false)

  const isDue = (address: string) =>
    !names.has(address) || Date.now() > (failed.get(address)?.retryAt ?? Infinity)

  /** Looks up what waits, a batch at a time. */
  async function drain() {
    busy.value = true
    while (queue.length > 0) {
      const size = Math.min(
        ...queue.slice(0, BATCH).map((address) => failed.get(address)?.size ?? BATCH)
      )
      const batch = queue.splice(0, size)
      const found = await lookUpNames(batch).catch(() => null)
      const retryAt = Date.now() + RETRY_AFTER
      for (const address of batch) {
        names.set(address, found?.get(address) ?? '')
        if (found) failed.delete(address)
        else failed.set(address, { retryAt, size: Math.ceil(batch.length / 2) })
      }
    }
    busy.value = false
    draining = undefined
  }

  /**
   * Looks up the names of the addresses not looked up yet, or whose lookup
   * failed a while ago; done once no address waits any more.
   */
  async function lookUp(addresses: readonly string[]) {
    const due = [...new Set(addresses)].filter((address) => address && isDue(address))
    if (due.length === 0) return
    for (const address of due) {
      names.set(address, null)
      // Not due again while it waits.
      const retry = failed.get(address)
      if (retry) retry.retryAt = Infinity
    }
    queue.push(...due)
    await (draining ??= drain())
  }

  return { names, busy, lookUp }
}
