import { postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Notification } from '@/lib/bus'
import type { Source } from '@/features/app/stores/reconfigureStore'
import { fieldErrors, SaveResultSchema } from '@shared/zod/common.dto'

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
export async function applyChanges(changes: Notification[]) {
  const failed = changes.some(isDhcpv4) ? await collectOptionData() : null
  return (
    failed ??
    (await postJson('/kea/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }))
  )
}

/** Kea: one apply for DHCPv4, DHCPv6 and DDNS. */
export const keaSource: Source = {
  id: 'apply:kea',
  applied: 'services.kea.applied',
  run: applyChanges,
}
