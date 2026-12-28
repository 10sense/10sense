import { defineStore } from 'pinia'
import { applySlice } from '@/store/slices'
import { useGatewayGroupsStore } from './gatewayGroups'
import { useGatewaysStore } from './gateways'
import { gatewaysSource } from '../sources'

/**
 * Applying gateway and gateway group changes (`/routing/settings/reconfigure`).
 * Both share it: their reconfigure actions run the same backend command.
 */
export const useGatewayApplyStore = defineStore('routing/gateway-apply', () => {
  const apply = applySlice(gatewaysSource, {
    async afterApply() {
      const groups = useGatewayGroupsStore()
      await useGatewaysStore().list.load()
      if (groups.list.rows.length > 0) await groups.list.load()
    },
  })
  return { apply }
})
