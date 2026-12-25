import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices } from '@/store/slices'
import { IPsecSwanctlPoolsPoolItem } from '@shared/api/generated/rules/ipsec'
import { msg } from '@shared/i18n/message'
import { PoolSearchSchema, type PoolSearchRow } from '@shared/zod/vpn/ipsec.dto'
import { poolModel } from '../models'
import { useIpsecServiceStore } from './service'

export interface Pool {
  id: string
  enabled: boolean
  name: string
  /** The network handed out. */
  addrs: string
  /** Comma-separated DNS servers. */
  dns: string
}

function toPool(row: PoolSearchRow): Pool {
  return {
    id: row.uuid,
    enabled: row.enabled === '1',
    name: row.name,
    addrs: row.addrs,
    dns: row.dns,
  }
}

/** Address pools (PoolsController), which connections hand out to road warriors. */
export const usePoolsStore = defineStore('vpn/ipsec/pools', () => {
  const { list, editor, removal } = recordSlices<Pool>({
    apply: () => useIpsecServiceStore().apply,
    list: {
      loadFailed: msg('vpn.ipsec_pool.errors.load'),
      async fetch() {
        const { rows } = PoolSearchSchema.parse(await getJson('/ipsec/pools/search'))
        return rows.map(toPool)
      },
    },
    editor: {
      fields: schemaFields(poolModel),
      verify: modelCheck({ module: 'ipsec', controller: 'pools', path: 'Pools.Pool' }),
      rules: IPsecSwanctlPoolsPoolItem,
      node: 'pool',
      get: (id) =>
        id ? getJson('/ipsec/pools/get/{uuid}', { uuid: id }) : getJson('/ipsec/pools/get'),
      set: (id, body) =>
        id
          ? postJson('/ipsec/pools/set/{uuid}', body, { uuid: id })
          : postJson('/ipsec/pools/add', body),
      errors: {
        load: msg('vpn.ipsec_pool.errors.load_one'),
        save: msg('vpn.ipsec_pool.errors.save'),
        rejected: msg('vpn.ipsec_pool.errors.rejected'),
      },
      notify: {
        created: 'vpn.ipsec_pool.notify.created',
        saved: 'vpn.ipsec_pool.notify.saved',
      },
      describe: (form) => String(form.name ?? ''),
    },
    remove: (uuid) => postJson('/ipsec/pools/del/{uuid}', {}, { uuid }),
    removeFailed: msg('vpn.ipsec_pool.errors.remove'),
    removed: (name) => msg('vpn.ipsec_pool.notify.removed', { name }),
  })

  return { list, editor, removal }
})
