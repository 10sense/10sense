import { defineStore } from 'pinia'
import { getJson, postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { applySlice, dataSlice, serviceControlSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'

/**
 * The captive portal itself (OPNsense\CaptivePortal\Api\ServiceController):
 * zones apply together. Upstream's reconfigure also reloads ipfw, and reports
 * a failure to as `status` "error reloading ipfw (...)".
 */
export const useCaptivePortalServiceStore = defineStore('services/captive-portal/service', () => {
  /** "running", "stopped", or "disabled" while no zone is enabled. */
  const status = dataSlice<string>({
    loadFailed: msg('services.captive_portal.errors.status'),
    async fetch() {
      return StatusResultSchema.parse(await getJson('/captiveportal/service/status')).status
    },
  })

  const apply = applySlice({
    applied: 'services.captive_portal.applied',
    id: 'apply:captive-portal',
    run: () =>
      postJson('/captiveportal/service/reconfigure', {}, undefined, {
        timeout: RECONFIGURE_TIMEOUT,
      }),
    afterApply: () => status.load(),
  })

  /** Start, stop and restart, next to the page's title. */
  const control = serviceControlSlice({
    status,
    command: (command) =>
      postJson(`/captiveportal/service/${command}`, {}, undefined, {
        timeout: RECONFIGURE_TIMEOUT,
      }),
  })

  return { status, apply, control }
})
