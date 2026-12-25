import { msg, type Message } from '@shared/i18n/message'
import type { FormValidator } from '@/features/app/validation/formValidator'
import type { ModelValues } from '@/lib/model/wire'
import { bool, defineModel, option, options, text, type ModelValuesOf } from '@/lib/model/schema'

// The virtual devices as the models store them
// (models/OPNsense/Interfaces/<Type>.xml), each in the order of its dialog
// (controllers/OPNsense/Interfaces/forms/dialog<Type>.xml). The device names
// and numbers upstream assigns are the dialogs' `info` fields: read-only.

/** dialogVlan.xml; the firewall names the device when `vlanif` is empty. */
export const vlanModel = defineModel({
  vlanif: text(),
  if: option(),
  tag: text(),
  pcp: option(),
  proto: option(),
  descr: text(),
})

/** dialogLagg.xml. */
export const laggModel = defineModel({
  laggif: text({ readonly: true }),
  members: options(),
  proto: option(),
  primary_member: option(),
  lacp_fast_timeout: bool(),
  use_flowid: option(),
  lagghash: options(),
  lacp_strict: option(),
  mtu: text(),
  descr: text(),
})

/** dialogBridge.xml; the model's node is `bridged`, its device name `bridgeif` is not in the dialog. */
export const bridgeModel = defineModel({
  members: options(),
  descr: text(),
  linklocal: bool(),
  enablestp: bool(),
  proto: option(),
  stp: options(),
  maxage: text(),
  fwdelay: text(),
  holdcnt: text(),
  maxaddr: text(),
  timeout: text(),
  span: option(),
  edge: options(),
  autoedge: options(),
  ptp: options(),
  autoptp: options(),
  static: options(),
  private: options(),
})

/** dialogLoopback.xml. */
export const loopbackModel = defineModel({
  deviceId: text({ readonly: true }),
  description: text(),
})

/** dialogTap.xml. */
export const tapModel = defineModel({
  deviceId: text({ readonly: true }),
  description: text(),
})

/** dialogGif.xml; the local end is an interface, a virtual IP or a typed address. */
export const gifModel = defineModel({
  gifif: text({ readonly: true }),
  'local-addr': text(),
  'remote-addr': text(),
  'tunnel-local-addr': text(),
  'tunnel-remote-addr': text(),
  'tunnel-remote-net': text(),
  link2: bool(),
  noclamp: bool(),
  link1: bool(),
  descr: text(),
})

/** dialogGre.xml; its tunnel addresses as GIF's. */
export const greModel = defineModel({
  greif: text({ readonly: true }),
  'local-addr': text(),
  'remote-addr': text(),
  'tunnel-local-addr': text(),
  'tunnel-remote-addr': text(),
  'tunnel-remote-net': text(),
  descr: text(),
})

/** dialogVxlan.xml. */
export const vxlanModel = defineModel({
  deviceId: text({ readonly: true }),
  vxlanid: text(),
  vxlanlocal: text(),
  vxlanlocalport: text(),
  vxlanremote: text(),
  vxlanremoteport: text(),
  vxlangroup: text(),
  vxlandev: option(),
})

/**
 * dialogWireless.xml; the model's node is `clone`. Its nested fields are
 * `wep.enable`, `wpa.enable`, … Left out, as they do nothing: the second 802.1X
 * server (`auth_server_addr2` is not in the model) and `rsn_preauth` (read as
 * `wpa.rsn_preauth`).
 */
export const wirelessModel = defineModel({
  cloneif: text({ readonly: true }),
  if: option(),
  descr: text(),
  use_common: bool(),
  standard: option(),
  protmode: option(),
  txpower: text(),
  channel: text(),
  // Not in the dialog, but in use where the configuration has it: a clone keeps it.
  diversity: option(),
  txantenna: option(),
  rxantenna: option(),
  regdomain: option(),
  regcountry: option(),
  reglocation: option(),
  mode: option(),
  ssid: text(),
  pureg: bool(),
  puren: bool(),
  apbridge: bool(),
  wme: bool(),
  hidessid: bool(),
  'wep.enable': bool(),
  'wep.keys': text(),
  'wpa.enable': bool(),
  'wpa.identity': text(),
  'wpa.passphrase': text(),
  'wpa.wpa_mode': option(),
  'wpa.wpa_key_mgmt': option(),
  'wpa.wpa_eap_method': option(),
  'wpa.wpa_eap_p2_auth': option(),
  'wpa.wpa_eap_cacertref': option(),
  'wpa.wpa_eap_cltcertref': option(),
  'wpa.auth_algs': option(),
  'wpa.wpa_pairwise': option(),
  'wpa.wpa_group_rekey': text(),
  'wpa.wpa_gmk_rekey': text(),
  'wpa.wpa_strict_rekey': bool(),
  'wpa.ieee8021x': bool(),
  auth_server_addr: text(),
  auth_server_port: text(),
  auth_server_shared_secret: text(),
})
type WirelessForm = ModelValuesOf<typeof wirelessModel>

const accessPoint = (form: WirelessForm) => form.mode === 'hostap'
const wpa = (form: WirelessForm) => form.mode !== 'adhoc' && form['wpa.enable']
/** The access point's hostapd settings. */
export const hostapd = (form: WirelessForm) => wpa(form) && accessPoint(form)
/** The client's wpa_supplicant logs in by EAP: with "Both" it uses the shared key. */
export const eap = (form: WirelessForm) =>
  wpa(form) && form.mode === 'bss' && form['wpa.wpa_key_mgmt'] === 'WPA-EAP'
const radius = (form: WirelessForm) => hostapd(form) && form['wpa.ieee8021x']

/**
 * When a field of the network is in use, as interfaces_wlan_configure
 * (etc/inc/interfaces.inc) reads it; one without an entry always is.
 */
export const wirelessApplies: Partial<Record<keyof WirelessForm, (form: WirelessForm) => boolean>> =
  {
    apbridge: accessPoint,
    hidessid: accessPoint,
    'wep.keys': (form) => form['wep.enable'],
    'wpa.enable': (form) => form.mode !== 'adhoc',
    'wpa.passphrase': wpa,
    'wpa.wpa_key_mgmt': wpa,
    'wpa.wpa_pairwise': wpa,
    'wpa.identity': eap,
    'wpa.wpa_eap_method': eap,
    'wpa.wpa_eap_p2_auth': eap,
    'wpa.wpa_eap_cacertref': eap,
    'wpa.wpa_eap_cltcertref': eap,
    'wpa.wpa_mode': hostapd,
    // WEP's too.
    'wpa.auth_algs': (form) => hostapd(form) || form['wep.enable'],
    'wpa.wpa_group_rekey': hostapd,
    'wpa.wpa_gmk_rekey': hostapd,
    'wpa.wpa_strict_rekey': hostapd,
    'wpa.ieee8021x': hostapd,
    auth_server_addr: radius,
    auth_server_port: radius,
    auth_server_shared_secret: radius,
  }

/**
 * hostapd and wpa_supplicant refuse their whole configuration, and so do not
 * start, over a passphrase of another length, which the model accepts. Only an
 * access point with EAP alone needs none; with one, it is checked there too.
 */
function passphraseFailure(form: WirelessForm): Message | null {
  if (!wpa(form) || eap(form)) return null
  const { length } = form['wpa.passphrase']
  if (length === 0) {
    return form['wpa.wpa_key_mgmt'] === 'WPA-EAP' ? null : msg('app.validation.required')
  }
  return length < 8 || length > 63
    ? msg('interfaces.wireless.devices.errors.passphrase_length')
    : null
}

/** The passphrase is checked only while it is in use, so `skip` has nothing to leave out. */
export const wirelessValidator: FormValidator<ModelValues> = {
  check(form): Record<string, Message> {
    const failed = passphraseFailure(form as WirelessForm)
    return failed ? { 'wpa.passphrase': failed } : {}
  },
  required: (form) =>
    passphraseFailure({ ...(form as WirelessForm), 'wpa.passphrase': '' })
      ? ['wpa.passphrase']
      : [],
  covers: (key) => key === 'wpa.passphrase',
}

/** The radio's settings: every device on a parent uses those of the one with `use_common`. */
export const commonFields = [
  'standard',
  'protmode',
  'txpower',
  'channel',
  'diversity',
  'txantenna',
  'rxantenna',
  'regdomain',
  'regcountry',
  'reglocation',
] as const satisfies readonly (keyof WirelessForm)[]
