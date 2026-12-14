import type { FieldGroup } from '../../fieldGroups'

// The fields of the Kea DHCPv4 settings form, in the order of upstream's form
// XML (controllers/OPNsense/Kea/forms/generalSettings4.xml). Keys are the
// model's (models/OPNsense/Kea/KeaDhcpv4.xml); labels and help texts are
// upstream's, in the catalog under `services.kea.dhcpv4.settings.fields.<key>`.
// The records' fields are in `models.ts`.

/** generalSettings4.xml, a card per header. */
export const settingsGroups: readonly FieldGroup[] = [
  {
    id: 'service',
    fields: [
      { key: 'general.enabled', kind: 'check' },
      { key: 'general.manual_config', kind: 'check', advanced: true },
    ],
  },
  {
    id: 'general',
    fields: [
      { key: 'general.interfaces', kind: 'interfaces' },
      { key: 'general.service_sockets_max_retries', kind: 'number', advanced: true },
      { key: 'general.service_sockets_retry_wait_time', kind: 'number', advanced: true },
      { key: 'general.valid_lifetime', kind: 'number' },
      { key: 'general.decline_probation_period', kind: 'number', advanced: true },
      { key: 'general.fwrules', kind: 'check' },
      { key: 'general.dhcp_socket_type', kind: 'select' },
      { key: 'general.compatibility', kind: 'multi', advanced: true },
    ],
  },
  {
    id: 'lease_expiration',
    fields: [
      { key: 'lexpire.hold_reclaimed_time', kind: 'number' },
      { key: 'lexpire.reclaim_timer_wait_time', kind: 'number' },
      { key: 'lexpire.flush_reclaimed_timer_wait_time', kind: 'number', advanced: true },
      { key: 'lexpire.max_reclaim_time', kind: 'number', advanced: true },
      { key: 'lexpire.max_reclaim_leases', kind: 'number', advanced: true },
      { key: 'lexpire.unwarned_reclaim_cycles', kind: 'number', advanced: true },
    ],
  },
  {
    id: 'high_availability',
    fields: [
      { key: 'ha.enabled', kind: 'check' },
      { key: 'ha.this_server_name', kind: 'text' },
      { key: 'ha.max_unacked_clients', kind: 'number' },
    ],
  },
]

export const groupFields = (groups: readonly FieldGroup[]) => groups.flatMap((g) => g.fields)
