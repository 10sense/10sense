import {
  faAddressBook,
  faClock,
  faDoorClosed,
  faGlobe,
  faHeartPulse,
  faListCheck,
  faRightLeft,
  faServer,
  faShieldVirus,
  faSignature,
  faTowerBroadcast,
} from '@fortawesome/free-solid-svg-icons'
import type { MockSection } from '../types'
import { networkTimeTabs } from './networkTime'

/** Services, with sample data. One page per upstream menu; Kea has one per daemon. */
export const servicesSection: MockSection = {
  id: 'services',
  label: 'Services',
  groups: [
    // Real: features/services/status.
    { pages: [{ id: 'status', label: 'Status', icon: faListCheck, implemented: true }] },
    {
      pages: [
        // Real: features/services/captiveportal.
        { id: 'captive-portal', label: 'Captive Portal', icon: faDoorClosed, implemented: true },
        // Real: features/services/dhcrelay.
        { id: 'dhcp-relay', label: 'DHCP Relay', icon: faRightLeft, implemented: true },
        // Real: features/services/dnsmasq.
        { id: 'dnsmasq', label: 'Dnsmasq DNS & DHCP', icon: faAddressBook, implemented: true },
        // Real: features/services/ids.
        {
          id: 'intrusion-detection',
          label: 'Intrusion Detection',
          icon: faShieldVirus,
          implemented: true,
        },
        // Real: features/services/kea/dhcpv4 and dhcpv6.
        { id: 'kea-dhcpv4', label: 'Kea DHCPv4', icon: faServer, implemented: true },
        { id: 'kea-dhcpv6', label: 'Kea DHCPv6', icon: faServer, implemented: true },
        // Real: features/services/kea/ddns.
        { id: 'kea-ddns', label: 'Kea DDNS Agent', icon: faSignature, implemented: true },
        // Real: features/services/monit.
        { id: 'monit', label: 'Monit', icon: faHeartPulse, implemented: true },
        { id: 'network-time', label: 'Network Time', icon: faClock, tabs: networkTimeTabs },
        // Real: features/services/radvd.
        {
          id: 'router-advertisements',
          label: 'Router Advertisements',
          icon: faTowerBroadcast,
          implemented: true,
        },
        // Real: features/services/unbound.
        { id: 'unbound', label: 'Unbound DNS', icon: faGlobe, implemented: true },
      ],
    },
  ],
}
