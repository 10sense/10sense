import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { faBook, faComments, faPhone, faScaleBalanced } from '@fortawesome/free-solid-svg-icons'
import { firewallSection } from './firewall'
import { interfacesSection } from './interfaces'
import { servicesSection } from './services'
import type { MockSection } from './types'
import { vpnSection } from './vpn'

/**
 * The mocked sections, after upstream's menus (core only, no plugins, no
 * per-module log files). The first page of a section is the one its rail icon
 * opens.
 */
const page = (id: string, label: string, icon: IconDefinition) => ({ id, label, icon })

export const mockSections: MockSection[] = [
  interfacesSection,
  firewallSection,
  vpnSection,
  servicesSection,
  {
    id: 'help',
    label: 'Help',
    groups: [
      {
        pages: [
          {
            ...page('documentation', 'Documentation', faBook),
            href: 'https://docs.opnsense.org/',
          },
          {
            ...page('forum', 'User Forum', faComments),
            href: 'https://forum.opnsense.org/',
          },
          {
            ...page('support', 'Commercial Support', faPhone),
            href: 'https://opnsense.org/support-overview/commercial-support/',
          },
        ],
      },
      // From upstream's Lobby menu.
      { pages: [page('license', 'License', faScaleBalanced)] },
    ],
  },
]
