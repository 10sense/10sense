import { defineStore } from 'pinia'
import { getJson, postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { applySlice, dataSlice, serviceControlSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'

/**
 * The router advertisement daemon (OPNsense\Radvd\Api\ServiceController): one
 * apply for every interface, as upstream's Apply. Upstream counts the service
 * as always enabled: it runs while an interface sends advertisements.
 */
export const useRadvdServiceStore = defineStore('services/radvd/service', () => {
  /** "running" or "stopped"; "unknown" while radvd has nothing to do. */
  const status = dataSlice<string>({
    loadFailed: msg('services.router_advertisements.errors.status'),
    async fetch() {
      return StatusResultSchema.parse(await getJson('/radvd/service/status')).status
    },
  })

  const apply = applySlice({
    applied: 'services.router_advertisements.applied',
    id: 'apply:radvd',
    run: () =>
      postJson('/radvd/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
    afterApply: () => status.load(),
  })

  /** Start, stop and restart, next to the page's title. */
  const control = serviceControlSlice({
    status,
    command: (command) =>
      postJson(`/radvd/service/${command}`, {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
  })

  return { status, apply, control }
})
