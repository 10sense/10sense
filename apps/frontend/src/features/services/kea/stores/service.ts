import { defineStore } from 'pinia'
import { getJson, postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { applySlice, dataSlice, serviceControlSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'

/**
 * Kea itself (OPNsense\Kea\Api\ServiceController): one service for DHCPv4 and
 * DHCPv6, which applies the changes of both. It is "disabled" only when both
 * are off.
 */
export const useKeaServiceStore = defineStore('services/kea/service', () => {
  /** "running", "stopped" or "disabled". */
  const status = dataSlice<string>({
    loadFailed: msg('services.kea.errors.status'),
    async fetch() {
      return StatusResultSchema.parse(await getJson('/kea/service/status')).status
    },
  })

  // TODO: test on a firewall whether a DHCPv4 subnet with "Auto collect option data" gets its
  // routers, DNS and NTP when it is saved and applied here. Upstream's Apply posts
  // `/kea/dhcpv4/set` before the reconfigure (views/OPNsense/Kea/dhcpv4.volt), and only that
  // request collects them (KeaDhcpv4::setNodes); a subnet's own add and set do not. If they are
  // missing until the DHCPv4 settings are saved, this apply has to post the settings first.
  const apply = applySlice({
    applied: 'services.kea.applied',
    id: 'apply:kea',
    run: () =>
      postJson('/kea/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
    afterApply: () => status.load(),
  })

  /** Applies everything, as a settings form does after a save: what was pending is applied too. */
  async function reconfigure() {
    const settle = apply.checkpoint()
    const response = await postJson('/kea/service/reconfigure', {}, undefined, {
      timeout: RECONFIGURE_TIMEOUT,
    })
    if (StatusResultSchema.safeParse(response).data?.status === 'ok') settle()
    void status.load()
    return response
  }

  /** Start, stop and restart, next to the page's title. */
  const control = serviceControlSlice({
    status,
    command: (command) =>
      postJson(`/kea/service/${command}`, {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
  })

  return { status, apply, reconfigure, control }
})
