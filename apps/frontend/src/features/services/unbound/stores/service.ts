import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { applySlice, dataSlice, serviceControlSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'
import { ServiceStatusSchema } from '@shared/zod/services/unbound.dto'

const LONG = { timeout: 120_000 }

/**
 * Unbound itself (OPNsense\Unbound\Api\ServiceController): whether it runs, and
 * applying saved changes. Records apply with `reconfigure`; blocklists with
 * `dnsbl`, which also downloads them.
 */
export const useUnboundServiceStore = defineStore('services/unbound/service', () => {
  /** "running", "stopped" or "disabled". */
  const status = dataSlice<string>({
    loadFailed: msg('services.unbound.errors.status'),
    async fetch() {
      return ServiceStatusSchema.parse(await getJson('/unbound/service/status')).status
    },
  })

  const apply = applySlice({
    applied: 'services.unbound.applied',
    id: 'apply:unbound',
    storageKey: '10sense.services.unbound.pending',
    run: () => postJson('/unbound/service/reconfigure', {}, undefined, LONG),
    afterApply: () => status.load(),
  })

  const blocklists = applySlice({
    applied: 'services.unbound.blocklists.applied',
    id: 'apply:unbound-dnsbl',
    storageKey: '10sense.services.unbound.blocklists.pending',
    async run() {
      // The answer is configd's output, e.g. "OK"; upstream shows nothing but a failure.
      const { status: output } = StatusResultSchema.parse(
        await postJson('/unbound/service/dnsbl', {}, undefined, LONG)
      )
      return { status: output.trim().toLowerCase() === 'failed' ? output.trim() : 'ok' }
    },
  })

  /**
   * Applies everything, as a settings form does after a save: what was pending
   * is applied too. `general` also reloads DNS and DHCP, which turning Unbound
   * on or off needs.
   */
  async function reconfigure(general = false) {
    const settle = apply.checkpoint()
    const response = await postJson(
      general ? '/unbound/service/reconfigure_general' : '/unbound/service/reconfigure',
      {},
      undefined,
      LONG
    )
    if (StatusResultSchema.safeParse(response).data?.status === 'ok') settle()
    void status.load()
    return response
  }

  /** Start, stop and restart, next to the page's title. */
  const control = serviceControlSlice({
    status,
    command: (command) => postJson(`/unbound/service/${command}`, {}, undefined, LONG),
  })

  return { status, apply, blocklists, reconfigure, control }
})
