import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { PdPoolSearchSchema, type PdPoolSearchRow } from '@shared/zod/services/kea.dto'
import type { ModelValues } from '@/lib/modelForm'
import { schemaFields } from '@/lib/modelSchema'
import { pdPoolModel } from '../models'
import { useKeaServiceStore } from '../../stores/service'

export interface PdPool {
  id: string
  /** The subnet's uuid. */
  subnetId: string
  /** The subnet's interface and prefix, e.g. "lan 2001:db8:10::/64". */
  subnet: string
  /** The prefix delegated from, e.g. 2001:db8:10:f000::; empty in a subnet of a dynamic prefix. */
  prefix: string
  prefixLength: string
  /** The length of the prefixes handed out. */
  delegatedLength: string
  description: string
}

function toPdPool(row: PdPoolSearchRow): PdPool {
  const { uuid: id, prefix, description } = row
  return {
    id,
    subnetId: row.subnet,
    subnet: row['%subnet'] ?? row.subnet,
    prefix,
    prefixLength: row.prefix_len,
    delegatedLength: row.delegated_len,
    description,
  }
}

/** A PD pool by its prefix, else its description. */
export const pdPoolName = (form: ModelValues) => String(form.prefix || form.description || '')

/** Prefix delegation pools (Dhcpv6Controller, `*PdPool`). */
export const useKeaPdPoolsStore = defineStore('services/kea/dhcpv6/pd-pools', () => {
  const service = useKeaServiceStore()

  const list = listSlice<PdPool>({
    loadFailed: msg('services.kea.dhcpv6.pd_pools.errors.load'),
    async fetch() {
      const { rows } = PdPoolSearchSchema.parse(await postSearch('/kea/dhcpv6/search_pd_pool'))
      return rows.map(toPdPool)
    },
  })

  async function changed() {
    service.apply.mark()
    await list.load()
  }

  const editor = modelEditorSlice({
    fields: schemaFields(pdPoolModel),
    node: 'pd_pool',
    get: (id) =>
      id
        ? getJson('/kea/dhcpv6/get_pd_pool/{uuid}', { uuid: id })
        : getJson('/kea/dhcpv6/get_pd_pool'),
    set: (id, body) =>
      id
        ? postJson('/kea/dhcpv6/set_pd_pool/{uuid}', body, { uuid: id })
        : postJson('/kea/dhcpv6/add_pd_pool', body),
    verify: modelCheck({ module: 'kea', controller: 'dhcpv6', path: 'pd_pools.pd_pool' }),
    errors: {
      load: msg('services.kea.dhcpv6.pd_pools.errors.load_one'),
      save: msg('services.kea.dhcpv6.pd_pools.errors.save'),
      rejected: msg('services.kea.dhcpv6.pd_pools.errors.rejected'),
    },
    notify: {
      created: 'services.kea.dhcpv6.pd_pools.notify.created',
      saved: 'services.kea.dhcpv6.pd_pools.notify.saved',
    },
    describe: pdPoolName,
    onSaved: changed,
  })

  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('services.kea.dhcpv6.pd_pools.errors.remove', { name }),
    done: (_, name) => msg('services.kea.dhcpv6.pd_pools.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/kea/dhcpv6/del_pd_pool/{uuid}', {}, { uuid })
      )
      if (result !== 'deleted') return []
      await changed()
    },
  })

  return { list, editor, removal }
})
