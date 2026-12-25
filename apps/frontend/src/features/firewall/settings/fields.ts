import type { ModelField, ModelValues } from '@/lib/model/wire'

// Firewall › Settings of OPNsense 27.1 (settings.xml, Filter.xml): upstream's
// tabs, the Filter tab's fields in cards by task. Keys are paths below the
// model's `settings` node; labels and help texts are in the catalog under
// `firewall.settings.fields.<key>`. Upstream's "Disable …" options are
// `inverted`: the form says what is on.
//
// Upstream's Source NAT mode (`nat.snat_mode`) is not here: it is set on NAT ›
// Source NAT, which the NAT tab links to.

export const settingsTabs = ['filter', 'nat', 'logging', 'aliases'] as const
export type SettingsTab = (typeof settingsTabs)[number]

/** A card of a tab; its title is `firewall.settings.sections.<id>`. */
export interface SettingsSection {
  id:
    | 'packet_filter'
    | 'automatic_rules'
    | 'gateways'
    | 'normalization'
    | 'states'
    | 'syncookies'
    | 'nat_reflection'
    | 'logging'
    | 'aliases'
  fields: readonly ModelField[]
}

export const settingsSections: Readonly<Record<SettingsTab, readonly SettingsSection[]>> = {
  filter: [
    {
      id: 'packet_filter',
      fields: [{ key: 'filter.disabled', kind: 'check', inverted: true }],
    },
    {
      id: 'automatic_rules',
      fields: [
        { key: 'filter.no_antilockout', kind: 'check', inverted: true },
        { key: 'filter.no_ipv6_rfc4890_req', kind: 'check', inverted: true },
        { key: 'filter.no_port0_block', kind: 'check', inverted: true },
        { key: 'filter.no_sshlockout', kind: 'check', inverted: true },
        { key: 'filter.no_virusprot', kind: 'check', inverted: true },
        { key: 'filter.disable_reply_to', kind: 'check', inverted: true },
      ],
    },
    {
      id: 'gateways',
      fields: [
        { key: 'filter.skip_rules_gw_down', kind: 'check' },
        { key: 'filter.lb_use_sticky', kind: 'check' },
        { key: 'filter.source_tracking_timeout', kind: 'number' },
        { key: 'filter.pf_share_forward', kind: 'check' },
        { key: 'filter.pf_disable_force_gw', kind: 'check', inverted: true },
      ],
    },
    {
      id: 'normalization',
      fields: [
        { key: 'filter.scrub_enabled', kind: 'check' },
        { key: 'filter.scrub_no_df', kind: 'check' },
        { key: 'filter.scrub_random_id', kind: 'check' },
      ],
    },
    {
      id: 'states',
      fields: [
        { key: 'filter.optimization', kind: 'select' },
        { key: 'filter.state_policy', kind: 'check' },
        { key: 'filter.schedule_states', kind: 'check' },
        { key: 'filter.maximum_states', kind: 'number' },
        { key: 'filter.adaptive_start', kind: 'number' },
        { key: 'filter.adaptive_end', kind: 'number' },
        { key: 'filter.maximum_table_entries', kind: 'number' },
        { key: 'filter.maximum_fragments', kind: 'number' },
        { key: 'filter.bypass_static_routes', kind: 'check' },
        { key: 'filter.keep_counters', kind: 'check' },
      ],
    },
    {
      id: 'syncookies',
      fields: [
        { key: 'filter.syncookies', kind: 'select' },
        { key: 'filter.syncookies_adaptive_start', kind: 'number' },
        { key: 'filter.syncookies_adaptive_end', kind: 'number' },
      ],
    },
  ],
  nat: [
    {
      id: 'nat_reflection',
      fields: [
        { key: 'nat.reflection_dnat', kind: 'check' },
        { key: 'nat.reflection_binat', kind: 'check' },
        { key: 'nat.reflection_snat', kind: 'check' },
      ],
    },
  ],
  logging: [
    {
      id: 'logging',
      fields: [
        { key: 'logging.default_block', kind: 'check' },
        { key: 'logging.default_pass', kind: 'check' },
        { key: 'logging.source_nat', kind: 'check' },
        { key: 'logging.bogons', kind: 'check' },
        { key: 'logging.private_networks', kind: 'check' },
        { key: 'logging.debug', kind: 'select' },
      ],
    },
  ],
  aliases: [
    {
      id: 'aliases',
      fields: [
        { key: 'alias.bogons_interval', kind: 'select' },
        { key: 'alias.aliases_resolve_interval', kind: 'number' },
        { key: 'alias.check_aliases_url_cert', kind: 'check' },
      ],
    },
  ],
}

/** All fields of a tab. */
export const tabFields = (tab: SettingsTab): readonly ModelField[] =>
  settingsSections[tab].flatMap(({ fields }) => fields)

/** The fields that do nothing, given the others' values. */
export function hiddenFields(values: ModelValues): string[] {
  return [
    ...(values['filter.lb_use_sticky'] === true ? [] : ['filter.source_tracking_timeout']),
    ...(values['filter.scrub_enabled'] === true
      ? []
      : ['filter.scrub_no_df', 'filter.scrub_random_id']),
    ...(values['filter.syncookies'] === 'adaptive'
      ? []
      : ['filter.syncookies_adaptive_start', 'filter.syncookies_adaptive_end']),
  ]
}
