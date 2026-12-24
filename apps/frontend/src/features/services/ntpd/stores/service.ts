import { defineStore } from 'pinia'
import { postJson, postSearch, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { dataSlice, serviceControlSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { ServiceSearchSchema } from '@shared/zod/services/status.dto'

/**
 * ntpd itself. Its own API (OPNsense\Ntpd\Api\ServiceController) only reports,
 * so this is what upstream's legacy pages offer through their service hook: the
 * core service list and its commands (OPNsense\Core\Api\ServiceController).
 */
export const useNtpdServiceStore = defineStore('services/ntpd/service', () => {
  /**
   * "running" or "stopped"; "disabled" when the firewall does not list ntpd,
   * which it does not without time servers (ntpd_enabled()).
   */
  const status = dataSlice<string>({
    loadFailed: msg('services.network_time.errors.status'),
    async fetch() {
      const { rows } = ServiceSearchSchema.parse(
        await postSearch('/core/service/search', { searchPhrase: 'ntpd' })
      )
      const ntpd = rows.find((row) => row.id === 'ntpd')
      return ntpd ? (ntpd.running ? 'running' : 'stopped') : 'disabled'
    },
  })

  /** Start, stop and restart, next to the page's title. */
  const control = serviceControlSlice({
    status,
    command: (command) =>
      postJson(
        `/core/service/${command}/{name}`,
        {},
        { name: 'ntpd' },
        { timeout: RECONFIGURE_TIMEOUT }
      ),
  })

  return { status, control }
})
