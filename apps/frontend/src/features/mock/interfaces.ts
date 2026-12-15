import { defineAsyncComponent } from 'vue'
import { table, type MockSection } from './types'
import {
  mdiAccountMultiple,
  mdiBinoculars,
  mdiCardAccountDetails,
  mdiCog,
  mdiCubeOutline,
  mdiEthernet,
  mdiFormatAlignLeft,
  mdiGraphOutline,
  mdiLan,
  mdiPhoneInTalk,
  mdiStethoscope,
  mdiWifi,
} from '@mdi/js'

/** Interfaces, with sample data. The network tests are the real tools. */
export const interfacesSection: MockSection = {
  id: 'interfaces',
  label: 'Interfaces',
  groups: [
    {
      heading: 'Network',
      pages: [
        // Real: features/interfaces.
        { id: 'interfaces', label: 'Interfaces', icon: mdiLan, implemented: true },
        // Real: features/interfaces/vips.
        { id: 'virtual-ips', label: 'Virtual IPs', icon: mdiCardAccountDetails, implemented: true },
        // Real: features/interfaces/hostwatch.
        { id: 'hostwatch', label: 'Hostwatch', icon: mdiBinoculars, implemented: true },
        // Real: features/interfaces/neighbors.
        { id: 'neighbors', label: 'Neighbors', icon: mdiAccountMultiple, implemented: true },
      ],
    },
    {
      heading: 'Devices',
      pages: [
        // Real: features/interfaces/devices.
        {
          id: 'virtual-devices',
          label: 'Virtual devices',
          icon: mdiCubeOutline,
          implemented: true,
        },
        // Real: features/interfaces/devices.
        { id: 'tunnels', label: 'Tunnels', icon: mdiGraphOutline, implemented: true },
        {
          id: 'point-to-point',
          label: 'Point-to-point',
          icon: mdiPhoneInTalk,
          create: 'Add device',
          table: table(['Device', 'Type', 'Ports'], ['pppoe0', 'PPPoE', 'vtnet1']),
        },
        {
          id: 'wireless',
          label: 'Wireless',
          icon: mdiWifi,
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
          icon: mdiStethoscope,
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
          icon: mdiEthernet,
          create: 'New capture',
          table: table(['Interface', 'Filter', 'Status'], ['LAN', 'port 53', 'Stopped']),
        },
        {
          id: 'netstat',
          label: 'Netstat',
          icon: mdiFormatAlignLeft,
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
        { id: 'settings', label: 'Settings', icon: mdiCog, implemented: true },
      ],
    },
  ],
}
