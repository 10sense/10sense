import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { applySlice, dataSlice, serviceControlSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'

const LONG = { timeout: 120_000 }

/**
 * Dnsmasq itself (OPNsense\Dnsmasq\Api\ServiceController): one apply for the
 * settings and every list, as upstream's Apply.
 */
export const useDnsmasqServiceStore = defineStore('services/dnsmasq/service', () => {
  /** "running", "stopped" or "disabled". */
  const status = dataSlice<string>({
    loadFailed: msg('services.dnsmasq.errors.status'),
    async fetch() {
      return StatusResultSchema.parse(await getJson('/dnsmasq/service/status')).status
    },
  })

  const apply = applySlice({
    applied: 'services.dnsmasq.applied',
    id: 'apply:dnsmasq',
    storageKey: '10sense.services.dnsmasq.pending',
    run: () => postJson('/dnsmasq/service/reconfigure', {}, undefined, LONG),
    afterApply: () => status.load(),
  })

  /** Applies everything, as a settings form does after a save: what was pending is applied too. */
  async function reconfigure() {
    const settle = apply.checkpoint()
    const response = await postJson('/dnsmasq/service/reconfigure', {}, undefined, LONG)
    if (StatusResultSchema.safeParse(response).data?.status === 'ok') settle()
    void status.load()
    return response
  }

  /** Start, stop and restart, next to the page's title. */
  const control = serviceControlSlice({
    status,
    command: (command) => postJson(`/dnsmasq/service/${command}`, {}, undefined, LONG),
  })

  return { status, apply, reconfigure, control }
})
