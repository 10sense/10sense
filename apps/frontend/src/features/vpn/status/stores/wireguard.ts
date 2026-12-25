import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import type { RowStatus } from '@/features/app/components/table/status'
import { listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { WireguardShowSchema } from '@shared/zod/vpn/status.dto'
import { count, list as items, since, states, text } from './values'

/** An instance or, under it, one of its peers. */
export interface WireguardEntry {
  id: string
  kind: 'instance' | 'peer'
  /** The interface, e.g. wg0. */
  device: string
  /** As configured, else the public key. */
  name: string
  /** As configured: empty without one. */
  description: string
  publicKey: string
  /** A peer's address and port; an instance's listen port. */
  endpoint: string
  allowedIps: string[]
  /** A peer's latest handshake, in milliseconds; null before the first. */
  handshake: number | null
  sent: number | null
  received: number | null
  status: RowStatus
}

/** WireGuard's instances and peers as `wg` sees them (ServiceController::showAction). */
export const useWireguardStatusStore = defineStore('vpn/status/wireguard', () => {
  const list = listSlice<WireguardEntry>({
    loadFailed: msg('vpn.status.wireguard.errors.load'),
    async fetch() {
      const { rows } = WireguardShowSchema.parse(await getJson('/wireguard/service/show'))
      const now = Date.now()
      return rows.map((row): WireguardEntry => {
        const peer = row.type === 'peer'
        const publicKey = text(row['public-key'])
        const peerStatus = row['peer-status']
        // Upstream looks names up by public key alone, so an instance sharing
        // its key with a peer gets the peer's name: use `ifname` for those.
        const description = text(peer ? row.name : row.ifname || row.name)
        return {
          id: `${row.if}:${row.type}:${publicKey}`,
          kind: peer ? 'peer' : 'instance',
          device: row.if,
          name: description || publicKey,
          description,
          publicKey,
          // `wg` writes "(none)" for a peer it hasn't heard from.
          endpoint: row.endpoint === '(none)' ? '' : text(row.endpoint),
          allowedIps: peer ? items(row['allowed-ips']).filter((ip) => ip !== '(none)') : [],
          handshake: peer ? since(row['latest-handshake-age'], now) : null,
          sent: count(row['transfer-tx']),
          received: count(row['transfer-rx']),
          status: !peer
            ? row.status === 'up'
              ? states.online
              : states.offline
            : peerStatus === 'online'
              ? states.online
              : peerStatus === 'stale'
                ? states.stale
                : states.offline,
        }
      })
    },
  })

  const isLoaded = computed(() => list.empty !== null)

  return { list, isLoaded }
})
