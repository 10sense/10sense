import { defineStore } from 'pinia'
import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { vpnApplySlice } from '../../serviceSlices'

/**
 * OpenVPN as a whole (OpenVPN\Api\ServiceController): one apply for its
 * instances, overrides and keys. It has no switch of its own: each instance is
 * enabled on its own.
 */
export const useOpenvpnServiceStore = defineStore('vpn/openvpn/service', () => {
  const apply = vpnApplySlice('openvpn', 'vpn.openvpn.applied', () =>
    postJson('/openvpn/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT })
  )
  return { apply }
})
