import type { MockSection } from './types'
import { mdiArrowLeftRight, mdiDatabase, mdiFormatListChecks, mdiKey, mdiLock } from '@mdi/js'

/**
 * VPN. Implemented pages and tabs are real (features/vpn/routes.ts); the rest
 * is still sample data. Live status has one home, the Status page.
 */
export const vpnSection: MockSection = {
  id: 'vpn',
  label: 'VPN',
  groups: [
    {
      pages: [
        {
          id: 'status',
          label: 'Status',
          icon: mdiFormatListChecks,
          implemented: true,
          tabs: [
            { id: 'wireguard', label: 'WireGuard' },
            { id: 'openvpn', label: 'OpenVPN' },
            { id: 'openvpn-routes', label: 'OpenVPN routes' },
            { id: 'ipsec', label: 'IPsec' },
            { id: 'ipsec-leases', label: 'IPsec leases' },
          ],
        },
      ],
    },
    {
      heading: 'Protocols',
      pages: [
        {
          id: 'wireguard',
          label: 'WireGuard',
          icon: mdiArrowLeftRight,
          implemented: true,
          tabs: [
            { id: 'instances', label: 'Instances' },
            { id: 'peers', label: 'Peers' },
          ],
        },
        {
          id: 'openvpn',
          label: 'OpenVPN',
          icon: mdiKey,
          tabs: [
            { id: 'instances', label: 'Instances', implemented: true },
            { id: 'overrides', label: 'Client overrides', implemented: true },
            { id: 'static-keys', label: 'Static keys', implemented: true },
            {
              id: 'export',
              label: 'Client export',
              cards: [
                {
                  title: 'Export configuration',
                  fields: [
                    ['Remote Access Server', ['Road warriors']],
                    ['Export type', ['File Only', 'Archive']],
                    ['Hostname', ''],
                    ['Port', '1194'],
                  ],
                  actions: ['Download'],
                },
              ],
            },
          ],
        },
        {
          id: 'ipsec',
          label: 'IPsec',
          icon: mdiLock,
          implemented: true,
          tabs: [
            { id: 'connections', label: 'Connections' },
            { id: 'pools', label: 'Pools' },
            { id: 'pre-shared-keys', label: 'Pre-shared keys' },
            { id: 'key-pairs', label: 'Key pairs' },
            { id: 'vti', label: 'Virtual interfaces' },
            { id: 'manual-spd', label: 'Manual policies' },
            { id: 'settings', label: 'Settings' },
          ],
        },
      ],
    },
    {
      heading: 'Diagnostics',
      pages: [
        {
          id: 'ipsec-databases',
          label: 'IPsec databases',
          icon: mdiDatabase,
          implemented: true,
          tabs: [
            { id: 'sad', label: 'Security associations' },
            { id: 'spd', label: 'Security policies' },
          ],
        },
      ],
    },
  ],
}
