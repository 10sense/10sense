import { bool, defineModel, list, option, text } from '@/lib/model/schema'

/**
 * An interface's router advertisements as the model stores them
 * (models/OPNsense/Radvd/Radvd.xml), in the order of its dialog
 * (controllers/OPNsense/Radvd/forms/dialogEntry.xml).
 */
export const entryModel = defineModel({
  enabled: bool(),
  interface: option(),
  Base6Interface: option(),
  mode: option(),
  MinRtrAdvInterval: text(),
  MaxRtrAdvInterval: text(),
  AdvDefaultPreference: option(),
  DeprecatePrefix: option(),
  RemoveAdvOnExit: option(),
  AdvDefaultLifetime: text(),
  AdvPreferredLifetime: text(),
  AdvValidLifetime: text(),
  AdvRASrcAddress: text(),
  nat64prefix: text(),
  nat64prefixLifetime: text(),
  AdvLinkMTU: text(),
  AdvCurHopLimit: text(),
  dns: bool(),
  RDNSS: list(),
  AdvRDNSSLifetime: text(),
  DNSSL: list(),
  AdvDNSSLLifetime: text(),
  routes: list(),
  AdvRouteLifetime: text(),
  RemoveRoute: option(),
})
