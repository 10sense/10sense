import { defineStore } from 'pinia'
import { getJson, postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { applySlice, dataSlice, serviceControlSlice } from '@/store/slices'
import type { Notification } from '@/lib/bus'
import { msg } from '@shared/i18n/message'
import { fieldErrors, SaveResultSchema, StatusResultSchema } from '@shared/zod/common.dto'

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
  const result = SaveResultSchema.parse(await postJson('/kea/dhcpv4/set', { dhcpv4: {} }))
  if (result.result === 'saved') return null
  const reasons = Object.values(fieldErrors(result, 'dhcpv4'))
  return { status: result.result, status_msg: reasons.join(' ') }
}

/** The change is of a DHCPv4 record: its text is DHCPv4's. */
const isDhcpv4 = ({ message }: Notification) =>
  [message].flat().some((m) => 'key' in m && m.key.startsWith('services.kea.dhcpv4.'))

/**
 * Applies what is saved and returns the raw response. The options are collected
 * for DHCPv4 changes only: DHCPv6 and DDNS share this apply, and DHCPv4 settings
 * that the firewall rejects, or that the user may not write, must not hold theirs.
 */
async function applyChanges(changes: Notification[]) {
  const failed = changes.some(isDhcpv4) ? await collectOptionData() : null
  return (
    failed ??
    (await postJson('/kea/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }))
  )
}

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
    run: () => applyChanges(apply.changes),
    afterApply: () => status.load(),
  })

  /** Applies everything, as a settings form does after a save: what was pending is applied too. */
  async function reconfigure() {
    const settle = apply.checkpoint()
    const response = await applyChanges(apply.changes)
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
