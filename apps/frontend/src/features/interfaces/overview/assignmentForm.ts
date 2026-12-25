import type { RecordFormOptions } from '@/features/app/composables/useRecordForm'
import type { ModelValuesOf } from '@/lib/model/schema'
import type { assignmentModel } from './models'

export type Assignment = ModelValuesOf<typeof assignmentModel>

const forType4 =
  (...types: string[]) =>
  (assignment: Assignment) =>
    types.includes(assignment.type4)
const forType6 =
  (...types: string[]) =>
  (assignment: Assignment) =>
    types.includes(assignment.type6)
const dhcp = forType4('dhcp')
const dhcp6 = forType6('dhcp6')
const rd6 = forType6('6rd')
const track6 = forType6('track6', 'idassoc6')
const overridden = (assignment: Assignment) => assignment.hw_settings_overwrite

/**
 * When an assignment's fields apply, as upstream's view shows them: by the
 * IPv4 and IPv6 configuration type (the dialog's `type4_<type>` and
 * `type6_<type>` styles), and the hardware settings once overridden.
 */
export const assignmentApplies = {
  disablechecksumoffloading: overridden,
  disablesegmentationoffloading: overridden,
  disablelargereceiveoffloading: overridden,
  disablevlanhwfilter: overridden,

  ipaddr: forType4('staticv4'),
  gateway: forType4('staticv4'),
  'alias-address': dhcp,
  'alias-subnet': dhcp,
  dhcprejectfrom: dhcp,
  dhcphostname: dhcp,
  dhcphonourmtu: dhcp,
  dhcpvlanprio: dhcp,
  dhcp_send_options: dhcp,
  dhcp_request_options: dhcp,

  ipaddrv6: forType6('staticv6'),
  gatewayv6: forType6('staticv6'),
  dhcp6vlanprio: dhcp6,
  'dhcp6-ia-pd-len': dhcp6,
  dhcp6prefixonly: dhcp6,
  'dhcp6-information-only': dhcp6,
  dhcp6_request_dns: dhcp6,
  'dhcp6-ia-pd-send-hint': dhcp6,
  dhcp6_rapid_commit: dhcp6,
  'dhcp6-prefix-id': dhcp6,
  dhcp6_ifid: dhcp6,
  dhcp6_assoc_pd: dhcp6,
  dhcp6_send_options: dhcp6,
  dhcp6_request_options: dhcp6,
  'prefix-6rd': rd6,
  'gateway-6rd': rd6,
  'prefix-6rd-v4plen': rd6,
  'prefix-6rd-v4addr': rd6,
  'track6-interface': track6,
  'track6-prefix-id': track6,
  track6_prefix_range: track6,
  track6_ifid: track6,
  track6_assoc_pd: track6,
  dhcpd6track6allowoverride: track6,
} satisfies NonNullable<RecordFormOptions<typeof assignmentModel>['applies']>
