import { bool, defineModel, list, option, text } from '@/lib/model/schema'

/**
 * An interface's assignment and configuration as the model stores it
 * (models/OPNsense/Interfaces/NetworkInterface.xml), in the order of upstream's
 * dialog (controllers/OPNsense/Interfaces/forms/dialogAssignment.xml). The
 * dialog's `identifier` (info), `icon` and `optgroup` (ignore) are not here.
 */
export const assignmentModel = defineModel({
  enable: bool(),
  lock: bool(),
  descr: text(),

  if: option(),
  promisc: bool(),
  spoofmac: text(),
  mtu: text(),
  mss: text(),

  media: option(),
  hw_settings_overwrite: bool(),
  disablechecksumoffloading: bool(),
  disablesegmentationoffloading: bool(),
  disablelargereceiveoffloading: bool(),
  disablevlanhwfilter: option(),

  blockpriv: bool(),
  blockbogons: bool(),

  type4: option(),
  ipaddr: text(),
  'alias-address': text(),
  'alias-subnet': text(),
  dhcprejectfrom: list(),
  dhcphostname: text(),
  dhcphonourmtu: bool(),
  dhcpvlanprio: option(),
  dhcp_send_options: text(),
  dhcp_request_options: text(),

  type6: option(),
  ipaddrv6: text(),
  dhcp6vlanprio: option(),
  'dhcp6-ia-pd-len': option(),
  dhcp6prefixonly: bool(),
  'dhcp6-information-only': bool(),
  dhcp6_request_dns: bool(),
  'dhcp6-ia-pd-send-hint': bool(),
  dhcp6_rapid_commit: bool(),
  'dhcp6-prefix-id': text(),
  dhcp6_ifid: text(),
  dhcp6_assoc_pd: text(),
  dhcp6_send_options: text(),
  dhcp6_request_options: text(),
  'prefix-6rd': text(),
  'gateway-6rd': text(),
  'prefix-6rd-v4plen': text(),
  'prefix-6rd-v4addr': text(),
  'track6-interface': option(),
  'track6-prefix-id': text(),
  track6_prefix_range: text(),
  track6_ifid: text(),
  track6_assoc_pd: text(),
  dhcpd6track6allowoverride: bool(),

  gateway_interface: bool(),
  gateway: option(),
  gatewayv6: option(),
})
