import { bool, defineModel, list, option, options, text } from '@/lib/model/schema'

// IPsec's records as the models store them (models/OPNsense/IPsec/Swanctl.xml
// for connections, their parts, pools and virtual interfaces; IPsec.xml for
// pre-shared keys and key pairs), each in the order of its dialog
// (controllers/OPNsense/IPsec/forms/dialog*.xml). Left out, as the dialogs
// leave them: a connection's `local_ts`/`remote_ts` (filled from its
// children), a virtual interface's `origin`, and a key pair's `keySize` and
// `keyFingerprint`, which the firewall works out from the key.

/** dialogConnection.xml: the IKE part of a tunnel. */
export const connectionModel = defineModel({
  enabled: bool(),
  proposals: options(),
  unique: option(),
  aggressive: bool(),
  version: option(),
  mobike: bool(),
  local_addrs: list(),
  local_port: option(),
  remote_addrs: list(),
  remote_port: option(),
  encap: bool(),
  reauth_time: text(),
  rekey_time: text(),
  over_time: text(),
  dpd_delay: text(),
  dpd_timeout: text(),
  pools: options(),
  send_certreq: bool(),
  send_cert: option(),
  keyingtries: text(),
  description: text(),
})

/** dialogLocal.xml: one round of this side's authentication. */
export const localModel = defineModel({
  enabled: bool(),
  connection: option(),
  round: text(),
  auth: option(),
  id: text(),
  eap_id: text(),
  certs: options(),
  pubkeys: options(),
  description: text(),
})

/** dialogRemote.xml: one round of the other side's authentication. */
export const remoteModel = defineModel({
  enabled: bool(),
  connection: option(),
  round: text(),
  auth: option(),
  id: text(),
  eap_id: text(),
  groups: options(),
  certs: options(),
  cacerts: options(),
  pubkeys: options(),
  description: text(),
})

/** dialogChild.xml: a child SA, the traffic the tunnel carries. */
export const childModel = defineModel({
  enabled: bool(),
  connection: option(),
  sha256_96: bool(),
  mode: option(),
  policies: bool(),
  start_action: option(),
  close_action: option(),
  dpd_action: option(),
  reqid: text(),
  esp_proposals: options(),
  local_ts: list(),
  remote_ts: list(),
  rekey_time: text(),
  replay_window: text(),
  description: text(),
})

/** dialogPool.xml: addresses handed to road warriors. */
export const poolModel = defineModel({
  enabled: bool(),
  name: text(),
  addrs: text(),
  dns: list(),
})

/** dialogPSK.xml. */
export const preSharedKeyModel = defineModel({
  ident: text(),
  remote_ident: text(),
  Key: text(),
  keyType: option(),
  description: text(),
})

/** dialogKeyPair.xml: a public key and, for this side, its private key. */
export const keyPairModel = defineModel({
  name: text(),
  keyType: option(),
  publicKey: text(),
  privateKey: text(),
})

/** dialogVTI.xml: a route-based tunnel's interface. */
export const vtiModel = defineModel({
  enabled: bool(),
  reqid: text(),
  local: text(),
  remote: text(),
  tunnel_local: text(),
  tunnel_remote: text(),
  tunnel_local2: text(),
  tunnel_remote2: text(),
  skip_fw: bool(),
  description: text(),
})

/**
 * dialogSPD.xml: a manual SPD entry, installed when its child SA comes up.
 * Left out, as the dialog leaves them: `protocol` (ESP by default) and `origin`.
 */
export const manualSpdModel = defineModel({
  enabled: bool(),
  reqid: text(),
  connection_child: option(),
  source: text(),
  destination: text(),
  description: text(),
})
