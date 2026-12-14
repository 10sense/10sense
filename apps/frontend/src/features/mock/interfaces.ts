import { defineAsyncComponent } from 'vue'
import {
  faAddressCard,
  faBinoculars,
  faBarsStaggered,
  faCircleNodes,
  faEthernet,
  faGear,
  faNetworkWired,
  faPhoneVolume,
  faStethoscope,
  faCubes,
  faUsers,
  faWifi,
} from '@fortawesome/free-solid-svg-icons'
import { table, type MockSection } from './types'

/** Interfaces, with sample data. The network tests are the real tools. */
export const interfacesSection: MockSection = {
  id: 'interfaces',
  label: 'Interfaces',
  groups: [
    {
      heading: 'Network',
      pages: [
        // Real: features/interfaces.
        { id: 'interfaces', label: 'Interfaces', icon: faNetworkWired, implemented: true },
        // Real: features/interfaces/vips.
        { id: 'virtual-ips', label: 'Virtual IPs', icon: faAddressCard, implemented: true },
        // Real: features/interfaces/hostwatch.
        { id: 'hostwatch', label: 'Hostwatch', icon: faBinoculars, implemented: true },
        // Real: features/interfaces/neighbors.
        { id: 'neighbors', label: 'Neighbors', icon: faUsers, implemented: true },
      ],
    },
    {
      heading: 'Devices',
      pages: [
        // Real: features/interfaces/devices.
        { id: 'virtual-devices', label: 'Virtual devices', icon: faCubes, implemented: true },
        // Real: features/interfaces/devices.
        { id: 'tunnels', label: 'Tunnels', icon: faCircleNodes, implemented: true },
        {
          id: 'point-to-point',
          label: 'Point-to-point',
          icon: faPhoneVolume,
          create: 'Add device',
          table: table(['Device', 'Type', 'Ports'], ['pppoe0', 'PPPoE', 'vtnet1']),
        },
        {
          id: 'wireless',
          label: 'Wireless',
          icon: faWifi,
          tabs: [
            {
              id: 'devices',
              label: 'Devices',
              create: 'Add device',
              table: table(['Device', 'Parent', 'Mode'], ['ath0_wlan1', 'ath0', 'Access Point']),
            },
            {
              id: 'status',
              label: 'Status',
              table: table(
                ['SSID', 'BSSID', 'Channel', 'Signal'],
                ['lab', 'bc:24:11:00:00:99', '36', '-52']
              ),
            },
          ],
        },
      ],
    },
    {
      heading: 'Diagnostics',
      pages: [
        {
          id: 'tests',
          label: 'Network tests',
          icon: faStethoscope,
          tabs: [
            {
              id: 'ping',
              label: 'Ping',
              component: defineAsyncComponent(() => import('@/features/tools/views/PingView.vue')),
            },
            {
              id: 'trace-route',
              label: 'Trace route',
              component: defineAsyncComponent(
                () => import('@/features/tools/views/TraceRouteView.vue')
              ),
            },
            {
              id: 'port-probe',
              label: 'Port probe',
              component: defineAsyncComponent(
                () => import('@/features/tools/views/PortProbeView.vue')
              ),
            },
            {
              id: 'dns-lookup',
              label: 'DNS lookup',
              component: defineAsyncComponent(
                () => import('@/features/tools/views/DnsLookupView.vue')
              ),
            },
          ],
        },
        {
          id: 'packet-capture',
          label: 'Packet capture',
          icon: faEthernet,
          create: 'New capture',
          table: table(['Interface', 'Filter', 'Status'], ['LAN', 'port 53', 'Stopped']),
        },
        {
          id: 'netstat',
          label: 'Netstat',
          icon: faBarsStaggered,
          table: table(
            ['Protocol', 'Local address', 'Remote address', 'State'],
            ['tcp4', '10.11.11.1.443', '10.11.11.20.40122', 'ESTABLISHED']
          ),
        },
      ],
    },
    {
      pages: [
        // Real: features/interfaces/settings.
        { id: 'settings', label: 'Settings', icon: faGear, implemented: true },
      ],
    },
  ],
}
