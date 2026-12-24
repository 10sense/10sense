import { defineStore } from 'pinia'
import { getJson, postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { dataSlice, serviceControlSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'

/** The hostwatch service (OPNsense\Hostdiscovery\Api\ServiceController): its status and commands. */
export const useHostwatchServiceStore = defineStore('interfaces/hostwatch/service', () => {
  /** "running", "stopped" or "disabled". */
  const status = dataSlice<string>({
    loadFailed: msg('interfaces.hostwatch.errors.status'),
    async fetch() {
      return StatusResultSchema.parse(await getJson('/hostdiscovery/service/status')).status
    },
  })

  /** Applies the saved settings; the status follows. */
  async function reconfigure() {
    try {
      return await postJson('/hostdiscovery/service/reconfigure', {}, undefined, {
        timeout: RECONFIGURE_TIMEOUT,
      })
    } finally {
      void status.load()
    }
  }

  /** Start, stop and restart, next to the page's title. */
  const control = serviceControlSlice({
    status,
    command: (command) =>
      postJson(`/hostdiscovery/service/${command}`, {}, undefined, {
        timeout: RECONFIGURE_TIMEOUT,
      }),
  })

  return { status, reconfigure, control }
})
