import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { modelCheck, recordSlices } from '@/store/slices'
import { KeaKeaDhcpv6SubnetsSubnet6Item } from '@shared/api/generated/rules/kea'
import { msg } from '@shared/i18n/message'
import { Subnet6SearchSchema, type Subnet6SearchRow } from '@shared/zod/services/kea.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { subnetModel } from '../models'
import { useKeaServiceStore } from '../../stores/service'

export interface Subnet6 {
  id: string
  /** In CIDR notation, e.g. 2001:db8:10::/64; empty with a dynamic prefix. */
  subnet: string
  /** The interface's name, e.g. "LAN". */
  interface: string
  /** The prefix is the interface's, which may change (e.g. one a provider delegates). */
  dynamicPrefix: boolean
  /** One per line, as ranges ("a - b") or subnets. */
  pools: string[]
  description: string
}

function toSubnet(row: Subnet6SearchRow): Subnet6 {
  const { uuid: id, subnet, description } = row
  return {
    id,
    subnet,
    interface: row['%interface'] || row.interface,
    dynamicPrefix: row.dynamic_prefix === '1',
    pools: row.pools
      .split('\n')
      .map((pool) => pool.trim())
      .filter(Boolean),
    description,
  }
}

/** A subnet by its prefix; with a dynamic prefix, by its description. */
export const subnetName = (form: ModelValues) =>
  String((!form.dynamic_prefix && form.subnet) || form.description || '')

const checkSubnet = modelCheck({ module: 'kea', controller: 'dhcpv6', path: 'subnets.subnet6' })

/**
 * A subnet as the firewall takes it, without what the system supplies: with a
 * dynamic prefix its prefix and pools, with "Auto collect option data" its DNS
 * servers and search domains. They may be left from before the box was ticked.
 */
function wireOf(body: Record<string, unknown>) {
  const subnet = body.subnet6 as Record<string, unknown>
  return {
    subnet6: {
      ...subnet,
      ...(subnet.dynamic_prefix === '1' && { subnet: '', pools: '' }),
      ...(subnet.option_data_autocollect === '1' && {
        option_data: {
          ...(subnet.option_data as Record<string, unknown>),
          dns_servers: '',
          domain_search: '',
        },
      }),
    },
  }
}

/** Subnets (Dhcpv6Controller, `*Subnet`). */
export const useKeaSubnets6Store = defineStore('services/kea/dhcpv6/subnets', () => {
  const service = useKeaServiceStore()

  const { list, editor, removal } = recordSlices<Subnet6>({
    apply: () => service.apply,
    list: {
      loadFailed: msg('services.kea.dhcpv6.subnets.errors.load'),
      async fetch() {
        const { rows } = Subnet6SearchSchema.parse(await postSearch('/kea/dhcpv6/search_subnet'))
        return rows.map(toSubnet)
      },
    },
    editor: {
      fields: schemaFields(subnetModel),
      node: 'subnet6',
      get: (id) =>
        id
          ? getJson('/kea/dhcpv6/get_subnet/{uuid}', { uuid: id })
          : getJson('/kea/dhcpv6/get_subnet'),
      set: (id, body) =>
        id
          ? postJson('/kea/dhcpv6/set_subnet/{uuid}', wireOf(body), { uuid: id })
          : postJson('/kea/dhcpv6/add_subnet', wireOf(body)),
      verify: (id, body) => checkSubnet(id, wireOf(body)),
      rules: KeaKeaDhcpv6SubnetsSubnet6Item,
      errors: {
        load: msg('services.kea.dhcpv6.subnets.errors.load_one'),
        save: msg('services.kea.dhcpv6.subnets.errors.save'),
        rejected: msg('services.kea.dhcpv6.subnets.errors.rejected'),
      },
      notify: {
        created: 'services.kea.dhcpv6.subnets.notify.created',
        saved: 'services.kea.dhcpv6.subnets.notify.saved',
      },
      describe: subnetName,
    },
    // Upstream refuses to remove a subnet that reservations or PD pools use (safe delete).
    remove: (uuid) => postJson('/kea/dhcpv6/del_subnet/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.kea.dhcpv6.subnets.errors.remove', { name }),
    removed: (name) => msg('services.kea.dhcpv6.subnets.notify.removed', { name }),
  })

  return { list, editor, removal }
})
