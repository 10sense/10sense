import { defineStore } from 'pinia'
import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { applySlice } from '@/store/slices'
import { useGatewayGroupsStore } from './gatewayGroups'
import { useGatewaysStore } from './gateways'

/**
 * Applying gateway and gateway group changes (`/routing/settings/reconfigure`).
 * Both share it: their reconfigure actions run the same backend command.
 */
export const useGatewayApplyStore = defineStore('routing/gateway-apply', () => {
  const apply = applySlice({
    applied: 'routing.gateways.apply.applied',
    id: 'apply:gateways',
    run: () =>
      postJson('/routing/settings/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
    async afterApply() {
      const groups = useGatewayGroupsStore()
      await useGatewaysStore().list.load()
      if (groups.list.rows.length > 0) await groups.list.load()
    },
  })
  return { apply }
})
