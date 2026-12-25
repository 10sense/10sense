import type { ModelField, ModelValues } from '@/lib/model/wire'

// The fields of the Kea DHCPv4 settings form, in the order of upstream's form
// XML (controllers/OPNsense/Kea/forms/generalSettings4.xml). Keys are the
// model's (models/OPNsense/Kea/KeaDhcpv4.xml); labels and help texts are
// upstream's, in the catalog under `services.kea.dhcpv4.settings.fields.<key>`.
// The records' fields are in `models.ts`.

/** generalSettings4.xml. Where each is on the page is up to `SettingsView.vue`. */
export const settingsFields: readonly ModelField[] = [
  { key: 'general.enabled', kind: 'check' },
  { key: 'general.manual_config', kind: 'check' },
  { key: 'general.interfaces', kind: 'interfaces' },
  { key: 'general.service_sockets_max_retries', kind: 'number' },
  { key: 'general.service_sockets_retry_wait_time', kind: 'number' },
  { key: 'general.valid_lifetime', kind: 'number' },
  { key: 'general.decline_probation_period', kind: 'number' },
  { key: 'general.fwrules', kind: 'check' },
  { key: 'general.dhcp_socket_type', kind: 'select' },
  { key: 'general.compatibility', kind: 'multi' },
  { key: 'lexpire.hold_reclaimed_time', kind: 'number' },
  { key: 'lexpire.reclaim_timer_wait_time', kind: 'number' },
  { key: 'lexpire.flush_reclaimed_timer_wait_time', kind: 'number' },
  { key: 'lexpire.max_reclaim_time', kind: 'number' },
  { key: 'lexpire.max_reclaim_leases', kind: 'number' },
  { key: 'lexpire.unwarned_reclaim_cycles', kind: 'number' },
  { key: 'ha.enabled', kind: 'check' },
  { key: 'ha.this_server_name', kind: 'text' },
  { key: 'ha.max_unacked_clients', kind: 'number' },
]

const serviceFields = ['general.enabled', 'general.manual_config']

/**
 * The settings that do not apply to the values being edited: with "Manual
 * config" on, all but the Service card's, as upstream hides the rest.
 */
export function settingsHidden(values: ModelValues): readonly string[] {
  if (values['general.manual_config'] !== true) return []
  return settingsFields.map(({ key }) => key).filter((key) => !serviceFields.includes(key))
}
