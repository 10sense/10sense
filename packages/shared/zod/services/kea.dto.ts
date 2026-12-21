import { z } from 'zod'

// Kea DHCP (OPNsense\Kea\Api\Dhcpv4Controller, Dhcpv6Controller,
// Leases4Controller, Leases6Controller, ServiceController). The record `get_*` endpoints are read field by field
// with `readModel` (lib/model/wire), so only their wrapper is described here.
// A `%field` holds the display name of an option or relation field.

const text = z.string().catch('')
const count = z.coerce.number().catch(0)

const Row = z.looseObject({ uuid: z.string() })

/** search_subnet (subnets.subnet4). */
export const Subnet4SearchSchema = z.looseObject({
  rows: z.array(Row.extend({ subnet: text, pools: text, description: text })),
})
export type Subnet4SearchRow = z.infer<typeof Subnet4SearchSchema>['rows'][number]

/** search_reservation: `subnet` is the subnet's uuid, `%subnet` the subnet. */
export const Reservation4SearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      subnet: text,
      '%subnet': text.optional(),
      ip_address: text,
      hw_address: text,
      client_id: text,
      hostname: text,
      description: text,
    })
  ),
})
export type Reservation4SearchRow = z.infer<typeof Reservation4SearchSchema>['rows'][number]

/** DHCPv6 search_subnet (subnets.subnet6): `%interface` is the interface's name. */
export const Subnet6SearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      subnet: text,
      interface: text,
      '%interface': text.optional(),
      dynamic_prefix: text,
      pools: text,
      description: text,
    })
  ),
})
export type Subnet6SearchRow = z.infer<typeof Subnet6SearchSchema>['rows'][number]

/** DHCPv6 search_pd_pool: `subnet` is the subnet's uuid, `%subnet` its interface and subnet. */
export const PdPoolSearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      subnet: text,
      '%subnet': text.optional(),
      prefix: text,
      prefix_len: text,
      delegated_len: text,
      description: text,
    })
  ),
})
export type PdPoolSearchRow = z.infer<typeof PdPoolSearchSchema>['rows'][number]

/** DHCPv6 search_reservation: `subnet` is the subnet's uuid, `%subnet` its interface and subnet. */
export const Reservation6SearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      subnet: text,
      '%subnet': text.optional(),
      ip_address: text,
      ip_address_suffix: text,
      prefix: text,
      duid: text,
      hw_address: text,
      hostname: text,
      description: text,
    })
  ),
})
export type Reservation6SearchRow = z.infer<typeof Reservation6SearchSchema>['rows'][number]

/** search_option, of DHCPv4 and DHCPv6: the codes are keys, `%code` and `%match_code` their names. */
export const OptionSearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      description: text,
      code: text,
      '%code': text.optional(),
      data: text,
      match_code: text,
      '%match_code': text.optional(),
      match_data: text,
    })
  ),
})
export type OptionSearchRow = z.infer<typeof OptionSearchSchema>['rows'][number]

/** search_peer, of DHCPv4 and DHCPv6: `%role` is the role's name. */
export const PeerSearchSchema = z.looseObject({
  rows: z.array(Row.extend({ name: text, role: text, '%role': text.optional(), url: text })),
})
export type PeerSearchRow = z.infer<typeof PeerSearchSchema>['rows'][number]

/**
 * A lease, as `kea list leases4` gives it and LeasesController adds to it.
 * `expire` is a Unix time; `state` Kea's lease state (0 assigned, 1 declined,
 * 2 expired-reclaimed, 3 released, 4 registered); `is_reserved` names the
 * identifiers a reservation matches on (`hwaddr`, `client_id`).
 */
const LeaseRow = z.looseObject({
  address: z.string(),
  hwaddr: text,
  mac_info: text,
  client_id: text,
  valid_lifetime: count,
  expire: count,
  hostname: text,
  state: count,
  if_descr: text,
  subnet_uuid: text,
  is_reserved: z.array(z.string()).catch([]),
})
export type Lease4Row = z.infer<typeof LeaseRow>

/** LeasesController's count of all leases, whatever the page: active is state 0. */
const LeaseStats = z
  .looseObject({ active: count, inactive: count, total: count })
  .optional()
  .catch(undefined)

/** leases4/search. */
export const Lease4SearchSchema = z.looseObject({ rows: z.array(LeaseRow), stats: LeaseStats })

/**
 * A DHCPv6 lease, as `kea list leases6` gives it: `type` is IA_NA for an
 * address, IA_PD for a delegated prefix of `prefix_len`; `is_reserved` names
 * `duid` or `hwaddr`. Since OPNsense 26.7.12, `dynamic_prefix` tells whether its
 * subnet has one, and `ip_address_suffix` is the host part of an address there.
 */
const Lease6Row = z.looseObject({
  address: z.string(),
  prefix_len: count,
  type: text,
  duid: text,
  iaid: z.coerce.string().catch(''),
  hwaddr: text,
  mac_info: text,
  valid_lifetime: count,
  expire: count,
  hostname: text,
  state: count,
  if_descr: text,
  subnet_uuid: text,
  dynamic_prefix: z.boolean().catch(false),
  ip_address_suffix: text,
  is_reserved: z.array(z.string()).catch([]),
})
export type Lease6Row = z.infer<typeof Lease6Row>

/** leases6/search. */
export const Lease6SearchSchema = z.looseObject({ rows: z.array(Lease6Row), stats: LeaseStats })

/** del_lease: `{ status: 'ok' }`, or an error with a message. */
export const LeaseDeleteSchema = z.looseObject({ status: z.string(), message: text.optional() })

/** dhcpv4/get and dhcpv6/get, for whether the family is on. */
export const KeaGeneralSchema = z.looseObject({
  general: z.looseObject({ enabled: text }).catch({ enabled: '' }),
})
export const KeaDhcpv4GetSchema = z.looseObject({ dhcpv4: KeaGeneralSchema })
export const KeaDhcpv6GetSchema = z.looseObject({ dhcpv6: KeaGeneralSchema })
