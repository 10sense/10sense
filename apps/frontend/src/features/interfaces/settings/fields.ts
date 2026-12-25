import type { ModelField } from '@/lib/model/wire'

// The global interface settings, in the order and under the headers of
// upstream's form (controllers/OPNsense/Interfaces/forms/dialogSettings.xml),
// one tab per header. Keys are the model's (models/OPNsense/Interfaces/
// Settings.xml), whose node the API calls `settings`.

/** General: hardware offloading. */
export const generalFields: readonly ModelField[] = [
  { key: 'disablechecksumoffloading', kind: 'check' },
  { key: 'disablesegmentationoffloading', kind: 'check' },
  { key: 'disablelargereceiveoffloading', kind: 'check' },
  { key: 'disablevlanhwfilter', kind: 'select' },
]

/**
 * IPv6 options. Upstream marks "Prevent release" advanced; with no other
 * advanced field on the page, it shows without an advanced switch.
 */
export const ipv6Fields: readonly ModelField[] = [
  { key: 'disableipv6', kind: 'check' },
  { key: 'dhcp6_debug', kind: 'check' },
  { key: 'dhcp6_norelease', kind: 'check' },
  { key: 'dhcp6_ratimeout', kind: 'number' },
  { key: 'dhcp6_duid', kind: 'custom' },
]
