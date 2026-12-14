import {
  faArrowsLeftRight,
  faDatabase,
  faKey,
  faListCheck,
  faLock,
} from '@fortawesome/free-solid-svg-icons'
import { table, type MockSection } from './types'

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
          icon: faListCheck,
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
          icon: faArrowsLeftRight,
          implemented: true,
          tabs: [
            { id: 'instances', label: 'Instances' },
            { id: 'peers', label: 'Peers' },
          ],
        },
        {
          id: 'openvpn',
          label: 'OpenVPN',
          icon: faKey,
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
          icon: faLock,
          tabs: [
            { id: 'connections', label: 'Connections', implemented: true },
            { id: 'pools', label: 'Pools', implemented: true },
            { id: 'pre-shared-keys', label: 'Pre-shared keys', implemented: true },
            { id: 'key-pairs', label: 'Key pairs', implemented: true },
            { id: 'vti', label: 'Virtual interfaces', implemented: true },
            {
              id: 'settings',
              label: 'Settings',
              cards: [
                { title: 'IPsec', fields: [['Enable IPsec', true]] },
                {
                  title: 'Mobile clients',
                  fields: [
                    ['Enable', false],
                    ['Backend for authentication', ['Local Database']],
                    ['Virtual address pool', ''],
                  ],
                },
              ],
            },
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
          icon: faDatabase,
          tabs: [
            {
              id: 'sad',
              label: 'SAD',
              table: table(
                ['Source', 'Destination', 'Protocol', 'SPI'],
                ['203.0.113.2', '198.51.100.1', 'ESP', 'c1a2b3d4']
              ),
            },
            {
              id: 'spd',
              label: 'SPD',
              table: table(
                ['Source', 'Destination', 'Direction'],
                ['10.11.11.0/24', '10.20.0.0/24', 'out']
              ),
            },
          ],
        },
      ],
    },
  ],
}
