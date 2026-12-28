import type { Violation } from './oracles'
import type { Target } from './recording'

/** A violation the design accepts: reported by `pnpm summary`, and fails no case. */
interface Known {
  oracle: string
  /** The request that fails, without `/api`. Without it: whatever fails, or nothing. */
  path?: RegExp
  /** The routes it holds on; every route without it. */
  route?: RegExp
  reason: string
}

/** Each with its reason. Shorten it when the app changes, never the other way without one. */
const KNOWN: Known[] = [
  {
    oracle: 'a failed load is shown in place',
    path: /^\/interfaces\/overview\/interfaces_info$/,
    // Where it only colours: the names and options come from the page's own request.
    // Not where it is the only source of an interface's name (point-to-point, packet
    // capture, the IDS alerts, Insight), nor the dashboard, whose card it fills.
    route: new RegExp(
      `^/(${[
        'services/unbound/settings',
        'reporting/traffic/(graph|top-talkers)',
        'firewall/(groups|nat/destination-nat|rules/all-rules)/create',
        'interfaces/hostwatch/(hosts|settings)',
        'interfaces/virtual-devices/bridge/create',
        'routing/gateways(/create)?',
        'services/captive-portal/zones(/create)?',
        'services/dhcp-relay/relays(/create)?',
        'services/dnsmasq/(dhcp-boot|dhcp-options|dhcp-ranges)(/create)?',
        'services/dnsmasq/(leases|settings)',
        'services/intrusion-detection/settings',
        'services/kea-dhcpv4/(leases|settings)',
        'services/kea-dhcpv6/(leases|settings|subnets(/create)?)',
        'services/network-time/settings',
        'services/router-advertisements/interfaces(/create)?',
        'settings/management/(ssh|web)',
      ].join('|')})$`
    ),
    reason:
      'Only gives interface badges and lines their app-wide colour, order and name (useNetworkInterfaceColors); the page falls back to its own list. Accepted 2026-12-27.',
  },
  {
    oracle: 'a failed load is shown in place',
    path: /^\/tensense\/(model|settings|ppps|auth_servers|ntp_servers)\/validate(_modem)?(\/|$)/,
    reason:
      'A live check that fails checks nothing (useRemoteChecks): the form stays usable, and saving has the firewall check again.',
  },
  {
    oracle: 'a failed load is shown in place',
    path: /^\/core\/defaults\/get$/,
    route: /^\/settings\/backup\/backups$/,
    reason:
      'Only adds the default LAN address to the description of a reset; left out when unknown (stores/defaults.ts).',
  },
  {
    oracle: 'a failed load is shown in place',
    path: /^\/core\/firmware\/get_options$/,
    route: /^\/settings\/updates\/status$/,
    reason: "Only names the mirror; without it the mirror's URL shows alone (firmwareOptions.ts).",
  },
  {
    oracle: 'a failed load is shown in place',
    path: /^\/hostdiscovery\/settings\/get$/,
    route: /^\/interfaces\/hostwatch\/hosts$/,
    reason:
      "Only gives the interface filter its options, which fall back to the listed hosts' (HostsView.vue).",
  },
  {
    oracle: 'a failed load is shown in place',
    path: /^\/diagnostics\/dns\/reverse_lookup$/,
    route: /^\/interfaces\/hostwatch\/hosts$/,
    reason:
      'A failed lookup leaves the hosts nameless (lib/reverseLookup.ts): they are told by address.',
  },
  {
    oracle: 'a failed load is shown in place',
    path: /^\/dnsmasq\/settings\/get_tag_list$/,
    route: /^\/services\/dnsmasq\/(hosts|dhcp-boot|dhcp-options)\/create$/,
    reason:
      "Only fills the list's tag filter, which says so itself (TagFilter.vue); in the recording these lists are empty, and an empty list has no filter.",
  },
  {
    oracle: 'a failed load is shown in place',
    path: /^\/kea\/dhcpv6\/search_subnet$/,
    route: /^\/services\/kea-dhcpv6\/reservations\/create$/,
    reason:
      "Only tells which address fields the subnet takes: without it all show, and the firewall's messages say which (refusedFields in stores/reservations.ts).",
  },
  {
    oracle: 'a failed load is shown in place',
    path: /^\/firewall\/alias\/list_(countries|user_groups|network_aliases)$/,
    route: /^\/firewall\/aliases\/list\/create$/,
    reason:
      'Each fills the content of one type of alias, and says so once that type is chosen (contentLookup in AliasEditor.vue). The form opens with another.',
  },
  {
    oracle: "the firewall's message is at its field",
    route: /^\/services\/intrusion-detection\/rulesets$/,
    reason:
      'The firewall names the field by the model, not by the property: the notice shows it (stores/rulesets.ts).',
  },
  {
    oracle: "the firewall's message is at its field",
    route: /^\/services\/captive-portal\/vouchers\/create$/,
    reason:
      'The firewall never answers so: generating vouchers has no validations (VoucherController.php).',
  },
  {
    oracle: 'no error logged by a failed save',
    route: /^\/services\/captive-portal\/vouchers\/create$/,
    reason:
      'Nor a refusal: the app takes it for an answer it cannot read, which it logs (VoucherController.php).',
  },
  {
    oracle: 'action: nothing more waits to be applied',
    route: /^\/services\/intrusion-detection\/rulesets$/,
    reason:
      'When the firewall knows one of the rulesets no more, it has changed the others all the same (toggleRulesetAction): they wait to be applied (setEnabled in stores/rulesets.ts).',
  },
  {
    oracle: 'recovered: the page is as without the fault',
    route: /^\/reporting\/traffic\/top-talkers$/,
    reason:
      "The replay's doing: the totals add up every measurement, and the replay repeats its one answer on each visit.",
  },
]

export const known = ({ oracle }: Violation, route: string, target?: Target) =>
  KNOWN.some(
    (entry) =>
      entry.oracle === oracle &&
      (entry.path ? !!target && entry.path.test(target.path.replace('/api', '')) : true) &&
      (entry.route?.test(route) ?? true)
  )
