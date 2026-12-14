import { z } from 'zod'
import { OptionListSchema, type OptionList } from '../common.dto'

// Shapes of the VPN model-backed controllers (WireGuard, OpenVPN, IPsec).

// searchBase: model values as strings, with `%field` holding the display text
// of option fields.
export const RecordSearchSchema = z.looseObject({
  rows: z.array(z.looseObject({ uuid: z.string() })),
})

// getBase. PHP encodes an option list as a JSON array when its keys are 0..n
// (e.g. the connection's IKE version) and as [] when it has no options.
const OptionFieldSchema = z.preprocess(
  (value) => (Array.isArray(value) ? Object.fromEntries(Object.entries(value)) : value),
  OptionListSchema
)

export const RecordSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.null(), OptionFieldSchema])
)
export type RecordValue = string | number | null | OptionList

// WireGuard ServerController::keyPairAction / ClientController::pskAction
export const WireguardKeyPairSchema = z.looseObject({
  status: z.literal('ok'),
  pubkey: z.string(),
  privkey: z.string(),
})
export const WireguardPskSchema = z.looseObject({ status: z.literal('ok'), psk: z.string() })

// OpenVPN InstancesController::genKeyAction
export const OpenvpnKeySchema = z.looseObject({ result: z.literal('ok'), key: z.string() })

// IPsec KeyPairsController::genKeyPairAction
export const IpsecKeyPairSchema = z.looseObject({
  status: z.literal('ok'),
  pubkey: z.string(),
  privkey: z.string(),
})

// reconfigure: WireGuard and OpenVPN answer `result`, IPsec answers `status`.
export const ApplyResultSchema = z.looseObject({
  result: z.string().optional(),
  status: z.string().optional(),
  status_msg: z.string().optional(),
})

// Service switches: wireguard/general/get and ipsec/connections/is_enabled.
export const WireguardGeneralSchema = z.looseObject({
  general: z.looseObject({ enabled: z.string() }),
})
export const IpsecEnabledSchema = z.looseObject({ enabled: z.boolean() })

// ClientController::getServerInfoAction, for the peer generator.
export const ServerInfoSchema = z.looseObject({
  status: z.literal('ok'),
  endpoint: z.string(),
  peer_dns: z.string(),
  allowed_ips: z.string(),
  mtu: z.string(),
  pubkey: z.string(),
  /** The next free address of each family, comma-separated. */
  address: z.string(),
})
