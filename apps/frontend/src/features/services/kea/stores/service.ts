import { isAxiosError } from 'axios'
import { defineStore } from 'pinia'
import { getJson, postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { applySlice, dataSlice, serviceControlSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { fieldErrors, SaveResultSchema, StatusResultSchema } from '@shared/zod/common.dto'

const postReconfigure = () =>
  postJson('/kea/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT })

/**
 * Has the firewall fill in the routers, DNS, NTP and domain name of the DHCPv4
 * subnets with "Auto collect option data". Only a `set` of the DHCPv4 settings
 * does so (KeaDhcpv4::setNodes), not a subnet's own add or set, so upstream's
 * Apply posts one before the reconfigure (views/OPNsense/Kea/dhcpv4.volt). This
 * one names no setting: those stay as the firewall has them.
 *
 * Returns why the firewall did not save them, as a failed reconfigure; null when it did.
 */
async function collectOptionData() {
  try {
    const result = SaveResultSchema.parse(await postJson('/kea/dhcpv4/set', { dhcpv4: {} }))
    if (result.result === 'saved') return null
    const reasons = Object.values(fieldErrors(result, 'dhcpv4'))
    return { status: result.result, status_msg: reasons.join(' ') }
  } catch (error) {
    // DHCPv6 and DDNS have privileges of their own: without DHCPv4's, apply the rest.
    if (isAxiosError(error) && error.response?.status === 403) return null
    throw error
  }
}

/** Applies saved records: the options they collect first. Returns the raw response. */
const applyRecords = async () => (await collectOptionData()) ?? (await postReconfigure())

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

  const apply = applySlice({
    applied: 'services.kea.applied',
    id: 'apply:kea',
    run: applyRecords,
    afterApply: () => status.load(),
  })

  /** Applies everything, as a settings form does after a save: what was pending is applied too. */
  async function reconfigure() {
    const settle = apply.checkpoint()
    const response = await (apply.pending ? applyRecords() : postReconfigure())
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
