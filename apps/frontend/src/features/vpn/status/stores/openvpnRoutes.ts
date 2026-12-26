import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { listSlice } from '@/store/slices'
import { msg, type Message } from '@shared/i18n/message'
import { OpenvpnRoutesSchema } from '@shared/zod/vpn/status.dto'
import { epoch, openvpnName, openvpnType, text } from './values'

/** A network an OpenVPN server routes to one of its clients. */
export interface OpenvpnRoute {
  id: string
  network: string
  commonName: string
  /** The instance's description. */
  name: string
  type: Message
  realAddress: string
  /** In milliseconds, when known. */
  lastReferencedAt: number | null
  /** As the firewall wrote it, when there is no time. */
  lastReferenced: string
}

/** The routing tables of OpenVPN's server instances (ServiceController::searchRoutesAction). */
export const useOpenvpnRoutesStore = defineStore('vpn/status/openvpn-routes', () => {
  const list = listSlice<OpenvpnRoute>({
    loadFailed: msg('vpn.status.openvpn_routes.errors.load'),
    async fetch() {
      const { rows } = OpenvpnRoutesSchema.parse(await getJson('/openvpn/service/search_routes'))
      return rows.map((row) => ({
        id: `${row.id}:${text(row.virtual_address)}:${text(row.real_address)}`,
        // OpenVPN marks a cached route with a C right after its address.
        network: text(row.virtual_address).replace(/C$/, ''),
        commonName: openvpnName(row.common_name),
        name: text(row.description),
        type: openvpnType(row.type),
        realAddress: text(row.real_address),
        lastReferencedAt: epoch(row.last_ref__time_t_),
        lastReferenced: text(row.last_ref),
      }))
    },
  })

  return { list }
})
