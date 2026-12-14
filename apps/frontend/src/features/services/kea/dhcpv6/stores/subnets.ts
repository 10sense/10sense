import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { Subnet6SearchSchema, type Subnet6SearchRow } from '@shared/zod/services/kea.dto'
import type { ModelValues } from '@/lib/modelForm'
import { schemaFields } from '@/lib/modelSchema'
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
export const subnetName = (form: ModelValues) => String(form.subnet || form.description || '')

/** Subnets (Dhcpv6Controller, `*Subnet`). */
export const useKeaSubnets6Store = defineStore('services/kea/dhcpv6/subnets', () => {
  const service = useKeaServiceStore()

  const list = listSlice<Subnet6>({
    loadFailed: msg('services.kea.dhcpv6.subnets.errors.load'),
    async fetch() {
      const { rows } = Subnet6SearchSchema.parse(await postSearch('/kea/dhcpv6/search_subnet'))
      return rows.map(toSubnet)
    },
  })

  async function changed() {
    service.apply.mark()
    await list.load()
  }

  const editor = modelEditorSlice({
    fields: schemaFields(subnetModel),
    node: 'subnet6',
    get: (id) =>
      id
        ? getJson('/kea/dhcpv6/get_subnet/{uuid}', { uuid: id })
        : getJson('/kea/dhcpv6/get_subnet'),
    set: (id, body) =>
      id
        ? postJson('/kea/dhcpv6/set_subnet/{uuid}', body, { uuid: id })
        : postJson('/kea/dhcpv6/add_subnet', body),
    verify: modelCheck({ module: 'kea', controller: 'dhcpv6', path: 'subnets.subnet6' }),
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
    onSaved: changed,
  })

  /** Upstream refuses to remove a subnet that reservations or PD pools use (safe delete). */
  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('services.kea.dhcpv6.subnets.errors.remove', { name }),
    done: (_, name) => msg('services.kea.dhcpv6.subnets.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/kea/dhcpv6/del_subnet/{uuid}', {}, { uuid })
      )
      if (result !== 'deleted') return []
      await changed()
    },
  })

  return { list, editor, removal }
})
