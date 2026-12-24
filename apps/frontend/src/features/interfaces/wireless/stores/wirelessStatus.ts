import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getJson, postJson } from '@/lib/api'
import { actionSlice, dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import {
  WirelessDevicesSchema,
  WirelessStatusSchema,
  type WirelessStatus,
  type WirelessTarget,
} from '@shared/zod/interfaces/wireless.dto'
import { SaveResultSchema } from '@shared/zod/common.dto'

/** The firewall gives up on a scan after 45 seconds. */
const SCAN = { timeout: 60_000 }

const strongestFirst = (a: { signal: number }, b: { signal: number }) => b.signal - a.signal

/** The networks near a wireless device and the stations connected to it (the plugin's WirelessController). */
export const useWirelessStatusStore = defineStore('interfaces/wirelessStatus', () => {
  const devices = dataSlice<WirelessTarget[]>({
    loadFailed: msg('interfaces.wireless.status.errors.devices'),
    fetch: async () =>
      WirelessDevicesSchema.parse(await getJson('/tensense/wireless/devices')).devices,
  })

  const status = dataSlice<WirelessStatus, [device: string]>({
    loadFailed: msg('interfaces.wireless.status.errors.load'),
    async fetch(device) {
      const answer = WirelessStatusSchema.parse(
        await getJson('/tensense/wireless/status/{device}', { device })
      )
      return {
        ...answer,
        networks: [...answer.networks].sort(strongestFirst),
        stations: [...answer.stations].sort(strongestFirst),
      }
    },
  })

  /** The device whose status is shown. */
  const shown = ref<string | null>(null)
  function show(device: string) {
    if (shown.value !== device) status.clear()
    shown.value = device
    return status.load(device)
  }

  /** Starts a scan and waits for its results; meanwhile, and if it fails, the last ones stay. */
  const rescan = actionSlice<[device: string]>({
    failed: (device) => msg('interfaces.wireless.status.errors.rescan', { device }),
    async run(device) {
      const answer = await postJson('/tensense/wireless/rescan/{device}', {}, { device }, SCAN)
      if (SaveResultSchema.parse(answer).result !== 'ok') return []
      // Another one may have been chosen meanwhile.
      if (shown.value === device) await status.load(device)
    },
  })

  return { devices, status, show, rescan }
})
