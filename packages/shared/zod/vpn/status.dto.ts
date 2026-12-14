import { z } from 'zod'

// Live VPN status. These are recordsets passed through from the backend
// scripts, so values come as strings or numbers and keys can be missing.

const value = z.union([z.string(), z.number(), z.boolean()]).nullish()

const recordset = <T extends z.ZodRawShape>(shape: T) =>
  z.looseObject({ rows: z.array(z.looseObject(shape)) })

// Wireguard ServiceController::showAction (`wg show all dump`)
export const WireguardShowSchema = recordset({
  if: z.string(),
  type: z.enum(['interface', 'peer']),
  'public-key': value,
  name: value,
  ifname: value,
  endpoint: value,
  'allowed-ips': value,
  status: value,
  'peer-status': value,
  'latest-handshake-age': value,
  'latest-handshake-epoch': value,
  'transfer-tx': value,
  'transfer-rx': value,
})

// OpenVPN ServiceController::searchSessionsAction (scripts/openvpn/ovpn_status.py).
// An enabled instance that isn't running has a null status.
export const OpenvpnSessionsSchema = recordset({
  id: z.coerce.string(),
  type: z.string(),
  description: value,
  common_name: value,
  username: value,
  real_address: value,
  virtual_address: value,
  virtual_ipv6_address: value,
  connected_since: value,
  /** A client's connection time (`status 3`'s "Connected Since (time_t)"). */
  connected_since__time_t_: value,
  /** When a client instance connected (`state`). */
  timestamp: value,
  bytes_sent: value,
  bytes_received: value,
  status: value,
  is_client: value,
})

// OpenVPN ServiceController::searchRoutesAction
export const OpenvpnRoutesSchema = recordset({
  id: z.coerce.string(),
  type: z.string(),
  description: value,
  common_name: value,
  real_address: value,
  virtual_address: value,
  last_ref: value,
  /** `status 3`'s "Last Ref (time_t)". */
  last_ref__time_t_: value,
})

// OpenVPN ServiceController::killSessionAction (scripts/openvpn/kill_session.py)
export const OpenvpnKillSchema = z.looseObject({ status: z.string().optional() })

// IPsec SessionsController::searchPhase1Action
export const IpsecPhase1Schema = recordset({
  name: z.string(),
  connected: z.boolean(),
  phase1desc: value,
  version: value,
  'local-id': value,
  'local-addrs': value,
  'remote-id': value,
  'remote-addrs': value,
  'local-class': value,
  'remote-class': value,
  'install-time': value,
  'bytes-in': value,
  'bytes-out': value,
})

// IPsec SessionsController::searchPhase2Action
export const IpsecPhase2Schema = recordset({
  name: z.string(),
  phase2desc: value,
  state: value,
  'local-ts': value,
  'remote-ts': value,
  'spi-in': value,
  'spi-out': value,
  'install-time': value,
  'bytes-in': value,
  'bytes-out': value,
})

// IPsec LeasesController::searchAction (scripts/ipsec/list_leases.py)
export const IpsecLeasesSchema = recordset({
  pool: z.string(),
  address: z.string(),
  user: value,
  online: z.boolean(),
})

// connect/disconnect and start/stop/restart_service
export const ActionResultSchema = z.looseObject({ result: z.string() })
