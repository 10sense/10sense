import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { msg } from '@shared/i18n/message'
import { SpdSearchSchema, type SpdSearchRow } from '@shared/zod/vpn/ipsec.dto'
import { kernelDatabaseSlices, tunnelOf, withPort, type Tunnel } from './kernelDatabase'

/** A security policy: which traffic goes through IPsec, in one direction. */
export interface SpdEntry {
  /** setkey's policy, hashed by the firewall. */
  id: string
  /** `in` or `out`; '' when setkey does not say. */
  direction: string
  /** With the port, e.g. `10.0.0.0/24[any]` without it. */
  source: string
  destination: string
  /** The upper-layer protocol it matches, e.g. `any`. */
  upperspec: string
  /** `ipsec`, `none`, `discard`… */
  type: string
  /** The IPsec protocol, e.g. `esp`. */
  protocol: string
  mode: string
  level: string
  /** The tunnel's outer endpoints, source then destination; empty in transport mode. */
  endpoints: string[]
  tunnel: Tunnel
}

function toEntry(row: SpdSearchRow): SpdEntry {
  return {
    id: row.id,
    direction: row.dir,
    source: withPort(row.src, row.src_port),
    destination: withPort(row.dst, row.dst_port),
    upperspec: row.upperspec,
    type: row.type,
    protocol: row.proto,
    mode: row.mode,
    level: row.level,
    endpoints: row['src-dst'] ?? [],
    tunnel: tunnelOf(row),
  }
}

/** The kernel's security policy database (SpdController). */
export const useSpdStore = defineStore('vpn/ipsec-databases/spd', () =>
  kernelDatabaseSlices<SpdEntry>({
    database: 'spd',
    async fetch() {
      const { rows } = SpdSearchSchema.parse(await getJson('/ipsec/spd/search'))
      return rows.map(toEntry)
    },
    loadFailed: msg('vpn.ipsec_databases.spd.errors.load'),
    dropFailed: msg('vpn.ipsec_databases.spd.errors.drop'),
    dropped: msg('vpn.ipsec_databases.spd.notify.dropped'),
  })
)
