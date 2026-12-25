import { bool, defineModel, list, option, options, text } from '@/lib/model/schema'

// WireGuard's records as the model stores them (models/OPNsense/Wireguard/
// Server.xml and Client.xml), each in the order of its dialog
// (controllers/OPNsense/Wireguard/forms/dialogEditWireguard*.xml).

/**
 * dialogEditWireguardServer.xml: an instance (wgX device). Its "Peer
 * generator" fields (endpoint, DNS, allowed IPs) are the generator's defaults:
 * the generator writes them, the instance's drawer leaves them as they are.
 */
export const instanceModel = defineModel({
  enabled: bool(),
  name: text(),
  /** AutoNumberField: the firewall numbers the device. */
  instance: text({ readonly: true }),
  pubkey: text(),
  privkey: text(),
  port: text(),
  mtu: text(),
  dns: list(),
  tunneladdress: list(),
  carp_depend_on: option(),
  peers: options(),
  disableroutes: bool(),
  gateway: text(),
  debug: bool(),
})

/** dialogEditWireguardClient.xml: a peer, which may belong to several instances. */
export const peerModel = defineModel({
  enabled: bool(),
  name: text(),
  pubkey: text(),
  psk: text(),
  tunneladdress: list(),
  serveraddress: text(),
  serverport: text(),
  /** Volatile: ClientController keeps the instances' `peers` in step with it. */
  servers: options(),
  keepalive: text(),
})
