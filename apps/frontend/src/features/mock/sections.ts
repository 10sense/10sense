import { firewallSection } from './firewall'
import { interfacesSection } from './interfaces'
import { servicesSection } from './services'
import type { MockSection } from './types'
import { vpnSection } from './vpn'
import { mdiBookOpenVariant, mdiCommentMultiple, mdiPhone, mdiScaleBalance } from '@mdi/js'

/**
 * The mocked sections, after upstream's menus (core only, no plugins, no
 * per-module log files). The first page of a section is the one its rail icon
 * opens.
 */
const page = (id: string, label: string, icon: string) => ({ id, label, icon })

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
            ...page('documentation', 'Documentation', mdiBookOpenVariant),
            href: 'https://docs.opnsense.org/',
          },
          {
            ...page('forum', 'User Forum', mdiCommentMultiple),
            href: 'https://forum.opnsense.org/',
          },
          {
            ...page('support', 'Commercial Support', mdiPhone),
            href: 'https://opnsense.org/support-overview/commercial-support/',
          },
        ],
      },
      // From upstream's Lobby menu.
      { pages: [page('license', 'License', mdiScaleBalance)] },
    ],
  },
]
