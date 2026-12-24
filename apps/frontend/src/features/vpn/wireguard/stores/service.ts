import { defineStore } from 'pinia'
import { getJson, postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { WireguardGeneralSchema } from '@shared/zod/vpn/record.dto'
import { enableSwitchSlice, vpnApplySlice } from '../../serviceSlices'

/**
 * WireGuard as a whole (Wireguard\Api\ServiceController and GeneralController):
 * one apply for instances and peers, and the "Enable WireGuard" switch.
 */
export const useWireguardServiceStore = defineStore('vpn/wireguard/service', () => {
  const apply = vpnApplySlice('wireguard', 'vpn.wireguard.applied', () =>
    postJson('/wireguard/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT })
  )
  const enabled = enableSwitchSlice({
    apply,
    async read() {
      const { general } = WireguardGeneralSchema.parse(await getJson('/wireguard/general/get'))
      return general.enabled === '1'
    },
    async write(on) {
      const body = { general: { enabled: on ? '1' : '0' } }
      const { result } = SaveResultSchema.parse(await postJson('/wireguard/general/set', body))
      return result === 'saved'
    },
  })
  return { apply, enabled }
})
