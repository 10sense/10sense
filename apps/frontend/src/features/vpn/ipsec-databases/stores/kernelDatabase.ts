import { computed } from 'vue'
import { postJson } from '@/lib/api'
import { actionSlice, listSlice } from '@/store/slices'
import { msg, type Message } from '@shared/i18n/message'
import { KernelDeleteSchema } from '@shared/zod/vpn/ipsec.dto'

/** The IPsec tunnel a kernel entry belongs to, by its reqid; empty strings when none. */
export interface Tunnel {
  reqid: string
  /** The connection (phase 1): its uuid, or the legacy tunnel's ikeid. */
  ikeid: string
  phase1: string
  phase2: string
}

export const tunnelOf = (row: {
  reqid: string
  ikeid: string
  phase1desc: string
  phase2desc: string
}): Tunnel => ({
  reqid: row.reqid,
  ikeid: row.ikeid,
  phase1: row.phase1desc,
  phase2: row.phase2desc,
})

/** `address[port]`, as setkey writes it; without the port when it is any. */
export const withPort = (address: string, port: string) =>
  port && port !== 'any' ? `${address}[${port}]` : address

export interface KernelDatabaseOptions<Row> {
  /** The controller: `sad` or `spd`. */
  database: 'sad' | 'spd'
  fetch(): Promise<Row[]>
  loadFailed: Message
  dropFailed: Message
  dropped: Message
}

/**
 * One of the kernel's IPsec databases, as setkey reports it: its entries, and
 * dropping one (`<database>/delete/<id>`), which takes effect at once and
 * reloads the list. A dropped entry that strongSwan still needs comes back.
 */
export function kernelDatabaseSlices<Row extends { id: string }>(
  options: KernelDatabaseOptions<Row>
) {
  const list = listSlice<Row>({ loadFailed: options.loadFailed, fetch: options.fetch })

  const drop = actionSlice<[entry: Row]>({
    failed: options.dropFailed,
    done: options.dropped,
    key: (entry) => entry.id,
    async run(entry) {
      try {
        const answer = await postJson(
          `/ipsec/${options.database}/delete/{id}` as const,
          {},
          { id: entry.id }
        )
        const { result, status } = KernelDeleteSchema.parse(answer)
        if (result !== 'ok') return []
        // The id no longer matched (e.g. a rekeyed SA): nothing was dropped.
        if (status !== 'found') return [msg('vpn.ipsec_databases.gone')]
      } finally {
        await list.load()
      }
    },
  })

  /** The list has loaded, and not failed: an id it lacks is gone. */
  const isLoaded = computed(() => list.empty !== null && !list.error)

  return { list, drop, isLoaded }
}
