import { defineStore } from 'pinia'
import { applySlice } from '@/store/slices'
import { openvpnSource } from '../../sources'

/**
 * OpenVPN as a whole (OpenVPN\Api\ServiceController): one apply for its
 * instances, overrides and keys. It has no switch of its own: each instance is
 * enabled on its own.
 */
export const useOpenvpnServiceStore = defineStore('vpn/openvpn/service', () => {
  const apply = applySlice(openvpnSource)
  return { apply }
})
