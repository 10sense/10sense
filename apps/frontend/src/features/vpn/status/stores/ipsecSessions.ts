import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import type { RowStatus } from '@/features/app/components/table/status'
import { actionSlice, dataSlice, listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import {
  ActionResultSchema,
  IpsecPhase1Schema,
  IpsecPhase2Schema,
} from '@shared/zod/vpn/status.dto'
import { count, list as items, since, states, text } from './values'

export type SessionAction = 'connect' | 'disconnect'

/** A connection (phase 1), up or down. */
export interface IpsecSession {
  /** The connection's name in swanctl. */
  id: string
  /** Its description, else its name. */
  name: string
  /** As configured: empty without one. */
  description: string
  connected: boolean
  version: string
  /** IKEv1, which strongSwan deprecates. */
  deprecated: boolean
  localId: string
  localAddress: string
  remoteId: string
  remoteAddress: string
  localAuth: string
  remoteAuth: string
  /** When its newest SA was installed, in milliseconds. */
  installed: number | null
  bytesIn: number | null
  bytesOut: number | null
  status: RowStatus
}

/** A child SA (phase 2) of a connection that is up. */
export interface IpsecChild {
  id: string
  /** Its description, else its name in swanctl. */
  name: string
  /** As configured: empty without one. */
  description: string
  localSubnets: string[]
  remoteSubnets: string[]
  state: string
  installed: number | null
  spiIn: string
  spiOut: string
  bytesIn: number | null
  bytesOut: number | null
}

const failed = {
  connect: msg('vpn.status.errors.connect'),
  disconnect: msg('vpn.status.errors.disconnect'),
} as const

/** IPsec's connections and their child SAs (SessionsController). */
export const useIpsecSessionsStore = defineStore('vpn/status/ipsec-sessions', () => {
  const list = listSlice<IpsecSession>({
    loadFailed: msg('vpn.status.ipsec.errors.load'),
    async fetch() {
      const { rows } = IpsecPhase1Schema.parse(await getJson('/ipsec/sessions/search_phase1'))
      const now = Date.now()
      return rows.map((row): IpsecSession => {
        const version = text(row.version)
        return {
          id: row.name,
          name: text(row.phase1desc) || row.name,
          description: text(row.phase1desc),
          connected: row.connected,
          version,
          deprecated: version === '1' || version.toLowerCase().includes('ikev1'),
          localId: text(row['local-id']),
          localAddress: text(row['local-addrs']),
          remoteId: text(row['remote-id']),
          remoteAddress: text(row['remote-addrs']),
          localAuth: text(row['local-class']),
          remoteAuth: text(row['remote-class']),
          installed: since(row['install-time'], now),
          bytesIn: row.connected ? count(row['bytes-in']) : null,
          bytesOut: row.connected ? count(row['bytes-out']) : null,
          status: row.connected ? states.connected : states.disconnected,
        }
      })
    },
  })

  /** The child SAs of one connection. */
  const children = dataSlice<{ connection: string; rows: IpsecChild[] }, [connection: string]>({
    loadFailed: msg('vpn.status.ipsec.errors.load_phase2'),
    async fetch(connection) {
      // The action reads `id` from the POST body only (searchPhase2Action).
      const { rows } = IpsecPhase2Schema.parse(
        await postJson('/ipsec/sessions/search_phase2', { id: connection })
      )
      const now = Date.now()
      return {
        connection,
        rows: rows.map((row, index) => ({
          id: `${row.name}:${index}`,
          name: text(row.phase2desc) || row.name,
          description: text(row.phase2desc),
          localSubnets: items(row['local-ts']),
          remoteSubnets: items(row['remote-ts']),
          state: text(row.state),
          installed: since(row['install-time'], now),
          spiIn: text(row['spi-in']),
          spiOut: text(row['spi-out']),
          bytesIn: count(row['bytes-in']),
          bytesOut: count(row['bytes-out']),
        })),
      }
    },
  })

  /** Brings a connection up or down, then reloads. */
  const act = actionSlice<[session: IpsecSession, action: SessionAction]>({
    failed: (_, action) => failed[action],
    key: (session, action) => `${session.id}:${action}`,
    async run(session, action) {
      try {
        const response = await postJson(
          `/ipsec/sessions/${action}/{id}` as const,
          {},
          { id: session.id },
          { timeout: 60_000 }
        )
        if (ActionResultSchema.parse(response).result !== 'ok') return []
      } finally {
        await list.load()
      }
    },
  })

  const isLoaded = computed(() => list.empty !== null)

  return { list, children, act, isLoaded }
})
