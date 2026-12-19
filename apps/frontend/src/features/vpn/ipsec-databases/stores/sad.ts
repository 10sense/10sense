import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { msg } from '@shared/i18n/message'
import { SadSearchSchema, type SadSearchRow } from '@shared/zod/vpn/ipsec.dto'
import { kernelDatabaseSlices, tunnelOf, type Tunnel } from './kernelDatabase'

/** A security association: the keys of one direction of a child SA. */
export interface SadEntry {
  /** setkey's entry, hashed by the firewall. */
  id: string
  source: string
  destination: string
  /** `esp`, `ah` or `ipcomp`. */
  protocol: string
  spi: string
  mode: string
  state: string
  replay: string
  encryption: string
  authentication: string
  /** When it was made, as setkey writes it. */
  created: string
  lastUsed: string
  /** What passed through it; null when setkey does not say. */
  bytes: number | null
  tunnel: Tunnel
}

function toEntry(row: SadSearchRow): SadEntry {
  const bytes = Number.parseInt(row.bytes_current, 10)
  return {
    id: row.id,
    source: row.src,
    destination: row.dst,
    protocol: row.satype,
    spi: row.spi,
    mode: row.mode,
    state: row.state,
    replay: row.replay,
    encryption: row.alg_enc,
    authentication: row.alg_auth,
    created: row.addtime_created,
    lastUsed: row.usetime_last,
    bytes: Number.isNaN(bytes) ? null : bytes,
    tunnel: tunnelOf(row),
  }
}

/** The kernel's security association database (SadController). */
export const useSadStore = defineStore('vpn/ipsec-databases/sad', () =>
  kernelDatabaseSlices<SadEntry>({
    database: 'sad',
    async fetch() {
      const { rows } = SadSearchSchema.parse(await getJson('/ipsec/sad/search'))
      return rows.map(toEntry)
    },
    loadFailed: msg('vpn.ipsec_databases.sad.errors.load'),
    dropFailed: msg('vpn.ipsec_databases.sad.errors.drop'),
    dropped: msg('vpn.ipsec_databases.sad.notify.dropped'),
  })
)
