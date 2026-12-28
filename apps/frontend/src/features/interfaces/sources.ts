import type { ParseKeys } from 'i18next'
import { postJson, type PostPath, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'

/** The assignments, and the configuration of the interfaces. */
export const interfacesSource: Source = {
  id: 'apply:interfaces',
  applied: 'interfaces.assignment.applied',
  run: () =>
    postJson('/interfaces/assignment/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
}

/** The source of a device type, or of records like them: its controller's reconfigure. */
function deviceSource(
  type: string,
  reconfigure: PostPath,
  applied: ParseKeys,
  labelKey?: ParseKeys
): Source {
  return {
    id: `apply:${type}`,
    labelKey,
    applied,
    run: () => postJson(reconfigure, {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
  }
}

export const vlanSource = deviceSource(
  'vlan',
  '/interfaces/vlan_settings/reconfigure',
  'interfaces.devices.vlan.applied',
  'interfaces.devices.tabs.vlan'
)

export const laggSource = deviceSource(
  'lagg',
  '/interfaces/lagg_settings/reconfigure',
  'interfaces.devices.lagg.applied',
  'interfaces.devices.tabs.lagg'
)

export const bridgeSource = deviceSource(
  'bridge',
  '/interfaces/bridge_settings/reconfigure',
  'interfaces.devices.bridge.applied',
  'interfaces.devices.tabs.bridge'
)

export const loopbackSource = deviceSource(
  'loopback',
  '/interfaces/loopback_settings/reconfigure',
  'interfaces.devices.loopback.applied',
  'interfaces.devices.tabs.loopback'
)

export const tapSource = deviceSource(
  'tap',
  '/interfaces/tap_settings/reconfigure',
  'interfaces.devices.tap.applied',
  'interfaces.devices.tabs.tap'
)

export const gifSource = deviceSource(
  'gif',
  '/interfaces/gif_settings/reconfigure',
  'interfaces.tunnels.gif.applied',
  'interfaces.tunnels.tabs.gif'
)

export const greSource = deviceSource(
  'gre',
  '/interfaces/gre_settings/reconfigure',
  'interfaces.tunnels.gre.applied',
  'interfaces.tunnels.tabs.gre'
)

export const vxlanSource = deviceSource(
  'vxlan',
  '/interfaces/vxlan_settings/reconfigure',
  'interfaces.tunnels.vxlan.applied',
  'interfaces.tunnels.tabs.vxlan'
)

export const vipSource = deviceSource(
  'vip',
  '/interfaces/vip_settings/reconfigure',
  'interfaces.vips.addresses.applied'
)

export const neighborSource = deviceSource(
  'neighbor',
  '/interfaces/neighbor_settings/reconfigure',
  'interfaces.neighbors.applied'
)

export const wirelessSource = deviceSource(
  'wireless',
  '/interfaces/wireless_settings/reconfigure',
  'interfaces.wireless.devices.applied'
)
