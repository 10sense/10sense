import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices } from '@/store/slices'
import { IPsecSwanctlVTIsVTIItem } from '@shared/api/generated/rules/ipsec'
import { msg } from '@shared/i18n/message'
import { VtiSearchSchema, type VtiSearchRow } from '@shared/zod/vpn/ipsec.dto'
import { vtiModel } from '../models'
import { useIpsecServiceStore } from './service'

export interface Vti {
  id: string
  enabled: boolean
  /** Upstream labels it "Name". */
  description: string
  reqid: string
  local: string
  remote: string
}

function toVti(row: VtiSearchRow): Vti {
  return {
    id: row.uuid,
    enabled: row.enabled === '1',
    description: row.description,
    reqid: row.reqid,
    local: row.local,
    remote: row.remote,
  }
}

/** Virtual tunnel interfaces (VtiController), for route-based IPsec. */
export const useVtisStore = defineStore('vpn/ipsec/vtis', () => {
  const { list, editor, removal } = recordSlices<Vti>({
    apply: () => useIpsecServiceStore().apply,
    list: {
      loadFailed: msg('vpn.ipsec_vti.errors.load'),
      async fetch() {
        const { rows } = VtiSearchSchema.parse(await getJson('/ipsec/vti/search'))
        return rows.map(toVti)
      },
    },
    editor: {
      fields: schemaFields(vtiModel),
      verify: modelCheck({ module: 'ipsec', controller: 'vti', path: 'VTIs.VTI' }),
      rules: IPsecSwanctlVTIsVTIItem,
      node: 'vti',
      get: (id) =>
        id ? getJson('/ipsec/vti/get/{uuid}', { uuid: id }) : getJson('/ipsec/vti/get'),
      set: (id, body) =>
        id
          ? postJson('/ipsec/vti/set/{uuid}', body, { uuid: id })
          : postJson('/ipsec/vti/add', body),
      errors: {
        load: msg('vpn.ipsec_vti.errors.load_one'),
        save: msg('vpn.ipsec_vti.errors.save'),
        rejected: msg('vpn.ipsec_vti.errors.rejected'),
      },
      notify: {
        created: 'vpn.ipsec_vti.notify.created',
        saved: 'vpn.ipsec_vti.notify.saved',
      },
      describe: (form) => String(form.description ?? ''),
    },
    remove: (uuid) => postJson('/ipsec/vti/del/{uuid}', {}, { uuid }),
    removeFailed: msg('vpn.ipsec_vti.errors.remove'),
    removed: (name) => msg('vpn.ipsec_vti.notify.removed', { name }),
  })

  return { list, editor, removal }
})
