import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { applySlice, dataSlice, serviceControlSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'

const LONG = { timeout: 120_000 }

/**
 * Monit itself (OPNsense\Monit\Api\ServiceController): one apply for the
 * settings and every list, as upstream's Apply. Upstream reloads Monit's
 * configuration on reconfigure rather than restarting it.
 */
export const useMonitServiceStore = defineStore('services/monit/service', () => {
  /** "running", "stopped" or "disabled". */
  const status = dataSlice<string>({
    loadFailed: msg('services.monit.errors.status'),
    async fetch() {
      return StatusResultSchema.parse(await getJson('/monit/service/status')).status
    },
  })

  const apply = applySlice({
    applied: 'services.monit.applied',
    id: 'apply:monit',
    storageKey: '10sense.services.monit.pending',
    run: () => postJson('/monit/service/reconfigure', {}, undefined, LONG),
    afterApply: () => status.load(),
  })

  /** Applies everything, as a settings form does after a save: what was pending is applied too. */
  async function reconfigure() {
    const settle = apply.checkpoint()
    const response = await postJson('/monit/service/reconfigure', {}, undefined, LONG)
    if (StatusResultSchema.safeParse(response).data?.status === 'ok') settle()
    void status.load()
    return response
  }

  /** Start, stop and restart, next to the page's title. */
  const control = serviceControlSlice({
    status,
    command: (command) => postJson(`/monit/service/${command}`, {}, undefined, LONG),
  })

  return { status, apply, reconfigure, control }
})
