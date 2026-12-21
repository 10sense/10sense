import { z } from 'zod'

// Dnsmasq DNS & DHCP (OPNsense\Dnsmasq\Api\SettingsController,
// LeasesController, ServiceController). The record `get_*` endpoints are read
// field by field with `readModel` (lib/model/wire), so only their wrapper is
// described here. A `%field` holds the display name of an option, interface or
// relation field; upstream leaves it out when the field is empty.

const text = z.string().catch('')
const name = text.optional()

const Row = z.looseObject({ uuid: z.string() })

/** search_host (hosts): `ip`, `hwaddr`, `aliases` and `cnames` are comma-separated. */
export const HostSearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      host: text,
      domain: text,
      ip: text,
      hwaddr: text,
      client_id: text,
      set_tag: text,
      '%set_tag': name,
      descr: text,
    })
  ),
})
export type HostSearchRow = z.infer<typeof HostSearchSchema>['rows'][number]

/** search_domain (domainoverrides): `ipset` is the alias's uuid, `%ipset` its name. */
export const DomainSearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      sequence: text,
      domain: text,
      ip: text,
      port: text,
      ipset: text,
      '%ipset': name,
      descr: text,
    })
  ),
})
export type DomainSearchRow = z.infer<typeof DomainSearchSchema>['rows'][number]

/** search_range (dhcp_ranges): `interface` is the interface's key, `set_tag` the tag's uuid. */
export const RangeSearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      interface: text,
      '%interface': name,
      set_tag: text,
      '%set_tag': name,
      start_addr: text,
      end_addr: text,
      description: text,
    })
  ),
})
export type RangeSearchRow = z.infer<typeof RangeSearchSchema>['rows'][number]

/** search_option (dhcp_options): `tag` holds the uuids of several tags, comma-separated. */
export const OptionSearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      type: text,
      '%type': name,
      option: text,
      '%option': name,
      option6: text,
      '%option6': name,
      interface: text,
      '%interface': name,
      tag: text,
      '%tag': name,
      set_tag: text,
      '%set_tag': name,
      value: text,
      description: text,
    })
  ),
})
export type OptionSearchRow = z.infer<typeof OptionSearchSchema>['rows'][number]

/** search_boot (dhcp_boot). */
export const BootSearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      interface: text,
      '%interface': name,
      tag: text,
      '%tag': name,
      filename: text,
      servername: text,
      address: text,
      description: text,
    })
  ),
})
export type BootSearchRow = z.infer<typeof BootSearchSchema>['rows'][number]

/** search_tag (dhcp_tags). */
export const TagSearchSchema = z.looseObject({
  rows: z.array(Row.extend({ tag: text })),
})
export type TagSearchRow = z.infer<typeof TagSearchSchema>['rows'][number]

/**
 * leases/search: dnsmasq's leases. `client_id` is the DUID of a DHCPv6 lease;
 * `is_reserved` names what a host entry matches the lease by.
 */
export const LeaseSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      address: z.string(),
      hostname: text,
      hwaddr: text,
      mac_info: text,
      iaid: z.coerce.string().catch(''),
      client_id: text,
      expire: z.coerce.number().catch(0),
      if_descr: text,
      if_name: text,
      is_reserved: z.array(z.string()).catch([]),
    })
  ),
  /** Every lease, whatever `rowCount` returned. */
  total: z.coerce.number().optional().catch(undefined),
})
export type LeaseRow = z.infer<typeof LeaseSearchSchema>['rows'][number]

const ListItem = z.looseObject({ value: z.string(), label: z.string() })

/** settings/get_tag_list: the tags (by uuid) and interfaces (by key) a record can match. */
export const TagListSchema = z.looseObject({
  tags: z.looseObject({ items: z.array(ListItem).catch([]) }),
  interfaces: z.looseObject({ items: z.array(ListItem).catch([]) }),
})

/** settings/get, for whether dnsmasq is on and how many leases it hands out. */
export const DnsmasqLeaseLimitSchema = z.looseObject({
  dnsmasq: z.looseObject({
    enable: text,
    dhcp: z.looseObject({ lease_max: text }).catch({ lease_max: '' }),
  }),
})
