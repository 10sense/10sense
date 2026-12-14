import { bool, defineModel, option, options, text } from '@/lib/modelSchema'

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
