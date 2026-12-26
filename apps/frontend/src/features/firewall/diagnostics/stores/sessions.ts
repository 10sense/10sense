import { defineStore } from 'pinia'
import { ref } from 'vue'
import { postJson, toSearchParams } from '@/lib/api'
import { pagedSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SessionsSchema } from '@shared/zod/firewall/pfDiagnostics.dto'
import type { Endpoint } from '@/features/app/endpoint'
import { toEndpoint } from '../connection'

// pf's states as pftop shows them, with their age, expiry and traffic
// (Diagnostics FirewallController). Read only: dropping one is States' business.
//
// Upstream notes:
// - The firewall pages and sorts them. A search word that is an address or a
//   network matches the source, gateway or destination in it; any other word
//   the session's text.

export interface Session {
  /** The row's place, on its page: two rows can be one connection. */
  key: string
  /** What its drawer finds it by (`sessionId`). */
  id: string
  /** "in" or "out". */
  dir: string
  proto: string
  /** null where pf has none, e.g. the gateway of a session without route-to. */
  source: Endpoint | null
  gateway: Endpoint | null
  destination: Endpoint | null
  state: string
  /** Seconds. */
  age: number
  expire: number
  pkts: number
  bytes: number
  /** Bytes per second. */
  avg: number
  /** The rule's pf label (see `ruleEditPath`), and its description: empty without one. */
  rule: { label: string; descr: string }
}

/**
 * A session as one URL segment: "proto~dir~address~port~address~port", what
 * its drawer finds it by among the rows shown.
 */
export function sessionId({
  proto,
  dir,
  source,
  destination,
}: Pick<Session, 'proto' | 'dir' | 'source' | 'destination'>): string {
  return [proto, dir, source?.address, source?.port, destination?.address, destination?.port]
    .map((part) => part ?? '')
    .join('~')
}

export const useSessionsStore = defineStore('firewall/diagnostics/sessions', () => {
  /** Addresses, networks or words, as the firewall searches. */
  const search = ref('')
  /** The rule's label that each session shown was made by; the view takes it from the URL. */
  const rule = ref('')

  /** The page of the sessions that the table asks for (`DataTable`'s `update:options`). */
  const sessions = pagedSlice<Session>({
    loadFailed: msg('firewall.diagnostics.sessions.errors.load'),
    async fetch(query) {
      const { rows, total } = SessionsSchema.parse(
        await postJson('/diagnostics/firewall/query_pf_top', {
          ...toSearchParams({ ...query, search: search.value }),
          ...(rule.value ? { ruleid: rule.value } : {}),
        })
      )
      const offset = (query.page - 1) * query.itemsPerPage
      return {
        total,
        rows: rows.map((row, index): Session => {
          const source = toEndpoint(row.src_addr, row.src_port)
          const destination = toEndpoint(row.dst_addr, row.dst_port)
          return {
            key: String(offset + index),
            id: sessionId({ proto: row.proto, dir: row.dir, source, destination }),
            dir: row.dir,
            proto: row.proto,
            source,
            gateway: toEndpoint(row.gw_addr, row.gw_port),
            destination,
            state: row.state,
            age: row.age,
            expire: row.expire,
            pkts: row.pkts,
            bytes: row.bytes,
            avg: row.avg,
            rule: { label: row.label ?? '', descr: row.descr ?? '' },
          }
        }),
      }
    },
  })

  return { search, rule, sessions }
})
