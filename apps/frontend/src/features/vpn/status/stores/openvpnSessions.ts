import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import type { RowStatus } from '@/features/app/components/table/status'
import { actionSlice, listSlice } from '@/store/slices'
import { msg, text as verbatim, type Message } from '@shared/i18n/message'
import {
  ActionResultSchema,
  OpenvpnKillSchema,
  OpenvpnSessionsSchema,
} from '@shared/zod/vpn/status.dto'
import { count, epoch, openvpnName, openvpnType, states, text } from './values'

export type SessionAction = 'start' | 'restart' | 'stop' | 'kill'

/** A client connected to a server, or an instance that is not running or is a client itself. */
export interface OpenvpnSession {
  /** The instance's id, and for a connected client `_` and its real address. */
  id: string
  /** The instance's id. */
  instance: string
  /** A client connected to a server instance. */
  isClient: boolean
  /** The instance's description, else its id. */
  name: string
  /** As configured: empty without one. */
  description: string
  type: Message
  /** The instance's role as the firewall names it: "server" or "client". */
  role: string
  commonName: string
  username: string
  realAddress: string
  virtualAddress: string
  virtualIpv6: string
  /** In milliseconds, when known. */
  connectedAt: number | null
  /** As the firewall wrote it, when there is no time. */
  connectedSince: string
  sent: number | null
  received: number | null
  status: RowStatus
  actions: SessionAction[]
}

const failed = {
  start: msg('vpn.status.errors.start'),
  restart: msg('vpn.status.errors.restart'),
  stop: msg('vpn.status.errors.stop'),
  kill: msg('vpn.status.errors.kill'),
} as const

/** OpenVPN's instances and the clients connected to them (ServiceController). */
export const useOpenvpnSessionsStore = defineStore('vpn/status/openvpn-sessions', () => {
  const list = listSlice<OpenvpnSession>({
    loadFailed: msg('vpn.status.openvpn.errors.load'),
    async fetch() {
      const { rows } = OpenvpnSessionsSchema.parse(
        await getJson('/openvpn/service/search_sessions')
      )
      return rows.map((row): OpenvpnSession => {
        const reported = text(row.status)
        const isClient = !!row.is_client
        const instance = row.id.split('_')[0] ?? row.id
        const description = text(row.description)
        return {
          id: row.id,
          instance,
          isClient,
          name: description || instance,
          description,
          type: openvpnType(row.type),
          role: text(row.type),
          commonName: openvpnName(row.common_name),
          username: openvpnName(row.username),
          realAddress: text(row.real_address),
          virtualAddress: text(row.virtual_address),
          virtualIpv6: text(row.virtual_ipv6_address),
          connectedAt: epoch(row.connected_since__time_t_) ?? epoch(row.timestamp),
          connectedSince: text(row.connected_since),
          sent: count(row.bytes_sent),
          received: count(row.bytes_received),
          // An enabled instance that isn't running has no status.
          status: isClient
            ? states.connected
            : !reported
              ? states.stopped
              : reported === 'ok'
                ? states.running
                : reported === 'connected'
                  ? states.connected
                  : { severity: 'warning', label: verbatim(reported) },
          // Upstream's choice of buttons: a connected client can be killed, a
          // stopped instance started, a running one restarted or stopped.
          actions: isClient ? ['kill'] : reported ? ['restart', 'stop'] : ['start'],
        }
      })
    },
  })

  /**
   * Upstream kills by address and port, and falls back to the common name,
   * which disconnects every session of that name.
   */
  async function kill(session: OpenvpnSession): Promise<boolean> {
    const server_id = session.instance
    const attempt = async (session_id: string) =>
      OpenvpnKillSchema.parse(
        await postJson('/openvpn/service/kill_session', { server_id, session_id })
      ).status
    let status = await attempt(session.id.slice(server_id.length + 1))
    if (status === 'not_found' && session.commonName) status = await attempt(session.commonName)
    return status === 'killed'
  }

  /** Starts, restarts or stops an instance, or disconnects a client; then reloads. */
  const act = actionSlice<[session: OpenvpnSession, action: SessionAction]>({
    failed: (_, action) => failed[action],
    key: (session, action) => `${session.id}:${action}`,
    async run(session, action) {
      try {
        if (action === 'kill') {
          if (!(await kill(session))) return []
        } else {
          const response = await postJson(
            `/openvpn/service/${action}_service/{id}` as const,
            {},
            { id: session.instance },
            { timeout: 60_000 }
          )
          if (ActionResultSchema.parse(response).result !== 'ok') return []
        }
      } finally {
        await list.load()
      }
    },
  })

  const isLoaded = computed(() => list.loaded)

  return { list, act, isLoaded }
})
