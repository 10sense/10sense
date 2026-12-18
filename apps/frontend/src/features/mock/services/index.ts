import type { MockSection } from '../types'
import { networkTimeTabs } from './networkTime'
import {
  mdiBookAccount,
  mdiClockOutline,
  mdiDoorClosed,
  mdiFormatListChecks,
  mdiHeartPulse,
  mdiRadioTower,
  mdiServer,
  mdiShieldBug,
  mdiSignatureFreehand,
  mdiSwapHorizontal,
  mdiWeb,
} from '@mdi/js'

/** Services, with sample data. One page per upstream menu; Kea has one per daemon. */
export const servicesSection: MockSection = {
  id: 'services',
  label: 'Services',
  groups: [
    // Real: features/services/status.
    { pages: [{ id: 'status', label: 'Status', icon: mdiFormatListChecks, implemented: true }] },
    {
      pages: [
        // Real: features/services/captiveportal.
        { id: 'captive-portal', label: 'Captive Portal', icon: mdiDoorClosed, implemented: true },
        // Real: features/services/dhcrelay.
        { id: 'dhcp-relay', label: 'DHCP Relay', icon: mdiSwapHorizontal, implemented: true },
        // Real: features/services/dnsmasq.
        { id: 'dnsmasq', label: 'Dnsmasq DNS & DHCP', icon: mdiBookAccount, implemented: true },
        // Real: features/services/ids.
        {
          id: 'intrusion-detection',
          label: 'Intrusion Detection',
          icon: mdiShieldBug,
          implemented: true,
        },
        // Real: features/services/kea/dhcpv4 and dhcpv6.
        { id: 'kea-dhcpv4', label: 'Kea DHCPv4', icon: mdiServer, implemented: true },
        { id: 'kea-dhcpv6', label: 'Kea DHCPv6', icon: mdiServer, implemented: true },
        // Real: features/services/kea/ddns.
        { id: 'kea-ddns', label: 'Kea DDNS Agent', icon: mdiSignatureFreehand, implemented: true },
        // Real: features/services/monit.
        { id: 'monit', label: 'Monit', icon: mdiHeartPulse, implemented: true },
        // Real: the Status and GPS status tabs, features/services/ntpd. The others are
        // mock-ups (networkTime.ts), which have no tab in the real page until built.
        {
          id: 'network-time',
          label: 'Network Time',
          icon: mdiClockOutline,
          tabs: [
            { id: 'status', label: 'Status', implemented: true },
            { id: 'gps-status', label: 'GPS status', implemented: true },
            ...networkTimeTabs,
          ],
        },
        // Real: features/services/radvd.
        {
          id: 'router-advertisements',
          label: 'Router Advertisements',
          icon: mdiRadioTower,
          implemented: true,
        },
        // Real: features/services/unbound.
        { id: 'unbound', label: 'Unbound DNS', icon: mdiWeb, implemented: true },
      ],
    },
  ],
}
