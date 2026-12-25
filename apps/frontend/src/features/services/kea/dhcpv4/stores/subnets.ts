import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { modelCheck, recordSlices } from '@/store/slices'
import { KeaKeaDhcpv4SubnetsSubnet4Item } from '@shared/api/generated/rules/kea'
import { msg } from '@shared/i18n/message'
import { Subnet4SearchSchema, type Subnet4SearchRow } from '@shared/zod/services/kea.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { subnetModel } from '../models'
import { useKeaServiceStore } from '../../stores/service'

export interface Subnet4 {
  id: string
  /** In CIDR notation, e.g. 192.168.1.0/24. */
  subnet: string
  /** One per line, as ranges ("a - b") or subnets. */
  pools: string[]
  description: string
}

function toSubnet(row: Subnet4SearchRow): Subnet4 {
  const { uuid: id, subnet, description } = row
  return {
    id,
    subnet,
    pools: row.pools
      .split('\n')
      .map((pool) => pool.trim())
      .filter(Boolean),
    description,
  }
}

const name = (form: ModelValues) => String(form.subnet ?? '')

/** Subnets (Dhcpv4Controller, `*Subnet`). */
export const useKeaSubnets4Store = defineStore('services/kea/dhcpv4/subnets', () => {
  const service = useKeaServiceStore()

  const { list, editor, removal } = recordSlices<Subnet4>({
    apply: () => service.apply,
    list: {
      loadFailed: msg('services.kea.dhcpv4.subnets.errors.load'),
      async fetch() {
        const { rows } = Subnet4SearchSchema.parse(await postSearch('/kea/dhcpv4/search_subnet'))
        return rows.map(toSubnet)
      },
    },
    editor: {
      fields: schemaFields(subnetModel),
      node: 'subnet4',
      get: (id) =>
        id
          ? getJson('/kea/dhcpv4/get_subnet/{uuid}', { uuid: id })
          : getJson('/kea/dhcpv4/get_subnet'),
      set: (id, body) =>
        id
          ? postJson('/kea/dhcpv4/set_subnet/{uuid}', body, { uuid: id })
          : postJson('/kea/dhcpv4/add_subnet', body),
      verify: modelCheck({ module: 'kea', controller: 'dhcpv4', path: 'subnets.subnet4' }),
      rules: KeaKeaDhcpv4SubnetsSubnet4Item,
      errors: {
        load: msg('services.kea.dhcpv4.subnets.errors.load_one'),
        save: msg('services.kea.dhcpv4.subnets.errors.save'),
        rejected: msg('services.kea.dhcpv4.subnets.errors.rejected'),
      },
      notify: {
        created: 'services.kea.dhcpv4.subnets.notify.created',
        saved: 'services.kea.dhcpv4.subnets.notify.saved',
      },
      describe: name,
    },
    // Upstream refuses to remove a subnet that reservations use (safe delete).
    remove: (uuid) => postJson('/kea/dhcpv4/del_subnet/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.kea.dhcpv4.subnets.errors.remove', { name }),
    removed: (name) => msg('services.kea.dhcpv4.subnets.notify.removed', { name }),
  })

  return { list, editor, removal }
})
