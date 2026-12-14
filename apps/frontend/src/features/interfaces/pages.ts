import type { ParseKeys } from 'i18next'
import { interfacesPaths } from './paths'

/**
 * The Interfaces pages of tabs: a tab per device type, or per view of the same
 * records. A page of one view has no tabs, nor `viewsKey`.
 */
export const tabbedPages = {
  virtual: {
    titleKey: 'interfaces.devices.title',
    viewsKey: 'interfaces.devices.views',
    tabs: [
      { labelKey: 'interfaces.devices.tabs.vlan', to: interfacesPaths.vlan },
      { labelKey: 'interfaces.devices.tabs.lagg', to: interfacesPaths.lagg },
      { labelKey: 'interfaces.devices.tabs.bridge', to: interfacesPaths.bridge },
      { labelKey: 'interfaces.devices.tabs.loopback', to: interfacesPaths.loopback },
      { labelKey: 'interfaces.devices.tabs.tap', to: interfacesPaths.tap },
    ],
  },
  vips: {
    titleKey: 'interfaces.vips.title',
    viewsKey: 'interfaces.vips.views',
    tabs: [
      { labelKey: 'interfaces.vips.tabs.addresses', to: interfacesPaths.vipAddresses },
      { labelKey: 'interfaces.vips.tabs.status', to: interfacesPaths.vipStatus },
      { labelKey: 'interfaces.vips.tabs.pfsync', to: interfacesPaths.vipPfsync },
    ],
  },
  tunnels: {
    titleKey: 'interfaces.tunnels.title',
    viewsKey: 'interfaces.tunnels.views',
    tabs: [
      { labelKey: 'interfaces.tunnels.tabs.gif', to: interfacesPaths.gif },
      { labelKey: 'interfaces.tunnels.tabs.gre', to: interfacesPaths.gre },
      { labelKey: 'interfaces.tunnels.tabs.vxlan', to: interfacesPaths.vxlan },
    ],
  },
  hostwatch: {
    titleKey: 'interfaces.hostwatch.title',
    viewsKey: 'interfaces.hostwatch.views',
    tabs: [
      { labelKey: 'interfaces.hostwatch.tabs.hosts', to: interfacesPaths.hostwatchHosts },
      { labelKey: 'interfaces.hostwatch.tabs.settings', to: interfacesPaths.hostwatchSettings },
    ],
  },
  neighbors: {
    titleKey: 'interfaces.neighbors.title',
    tabs: [],
  },
  settings: {
    titleKey: 'interfaces.settings.title',
    viewsKey: 'interfaces.settings.views',
    tabs: [
      { labelKey: 'interfaces.settings.tabs.general', to: interfacesPaths.settingsGeneral },
      { labelKey: 'interfaces.settings.tabs.ipv6', to: interfacesPaths.settingsIpv6 },
    ],
  },
} satisfies Record<
  string,
  { titleKey: ParseKeys; viewsKey?: ParseKeys; tabs: { labelKey: ParseKeys; to: string }[] }
>

export type TabbedPageId = keyof typeof tabbedPages
