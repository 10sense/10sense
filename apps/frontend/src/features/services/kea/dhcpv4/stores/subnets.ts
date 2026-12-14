import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { Subnet4SearchSchema, type Subnet4SearchRow } from '@shared/zod/services/kea.dto'
import type { ModelValues } from '@/lib/modelForm'
import { schemaFields } from '@/lib/modelSchema'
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

  const list = listSlice<Subnet4>({
    loadFailed: msg('services.kea.dhcpv4.subnets.errors.load'),
    async fetch() {
      const { rows } = Subnet4SearchSchema.parse(await postSearch('/kea/dhcpv4/search_subnet'))
      return rows.map(toSubnet)
    },
  })

  async function changed() {
    service.apply.mark()
    await list.load()
  }

  const editor = modelEditorSlice({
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
    onSaved: changed,
  })

  /** Upstream refuses to remove a subnet that reservations use (safe delete). */
  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('services.kea.dhcpv4.subnets.errors.remove', { name }),
    done: (_, name) => msg('services.kea.dhcpv4.subnets.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/kea/dhcpv4/del_subnet/{uuid}', {}, { uuid })
      )
      if (result !== 'deleted') return []
      await changed()
    },
  })

  return { list, editor, removal }
})
