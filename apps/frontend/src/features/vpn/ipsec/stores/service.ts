import { defineStore } from 'pinia'
import { getJson, postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { ApplyResultSchema, IpsecEnabledSchema } from '@shared/zod/vpn/record.dto'
import { enableSwitchSlice, vpnApplySlice } from '../../serviceSlices'

/**
 * IPsec as a whole (IPsec\Api\ServiceController): one apply for all its
 * records, and the "Enable IPsec" switch (ConnectionsController::toggle).
 */
export const useIpsecServiceStore = defineStore('vpn/ipsec/service', () => {
  const apply = vpnApplySlice('ipsec', 'vpn.ipsec.applied', () =>
    postJson('/ipsec/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT })
  )
  const enabled = enableSwitchSlice({
    apply,
    async read() {
      return IpsecEnabledSchema.parse(await getJson('/ipsec/connections/is_enabled')).enabled
    },
    async write(on) {
      const answer = await postJson(
        '/ipsec/connections/toggle/{enabled}',
        {},
        { enabled: on ? '1' : '0' }
      )
      return ApplyResultSchema.parse(answer).status === 'ok'
    },
  })
  return { apply, enabled }
})
