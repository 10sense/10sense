import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices } from '@/store/slices'
import { IPsecSwanctlSPDsSPDItem } from '@shared/api/generated/rules/ipsec'
import { msg } from '@shared/i18n/message'
import { ManualSpdSearchSchema, type ManualSpdSearchRow } from '@shared/zod/vpn/ipsec.dto'
import { manualSpdModel } from '../models'
import { useIpsecServiceStore } from './service'

export interface ManualSpd {
  id: string
  enabled: boolean
  /**
   * Made by the firewall from other settings (its `origin`), not by the user:
   * listed, not edited. Its id is a name, not a uuid.
   */
  generated: boolean
  reqid: string
  /** The connection child, as `<connection> - <child>`. */
  child: string
  source: string
  destination: string
  description: string
}

function toManualSpd(row: ManualSpdSearchRow): ManualSpd {
  return {
    id: row.uuid,
    enabled: row.enabled === '1',
    // As upstream's grid: only uuids have dashes.
    generated: !row.uuid.includes('-'),
    reqid: row.reqid,
    child: row['%connection_child'] || row.connection_child,
    source: row.source,
    destination: row.destination,
    description: row.description,
  }
}

/** Manual SPD entries (ManualSpdController): extra policies on a child SA. */
export const useManualSpdsStore = defineStore('vpn/ipsec/manual-spds', () => {
  const { list, editor, removal } = recordSlices<ManualSpd>({
    apply: () => useIpsecServiceStore().apply,
    list: {
      loadFailed: msg('vpn.ipsec_manual_spd.errors.load'),
      async fetch() {
        const { rows } = ManualSpdSearchSchema.parse(await getJson('/ipsec/manual_spd/search'))
        return rows.map(toManualSpd)
      },
    },
    editor: {
      fields: schemaFields(manualSpdModel),
      verify: modelCheck({ module: 'ipsec', controller: 'manual_spd', path: 'SPDs.SPD' }),
      rules: IPsecSwanctlSPDsSPDItem,
      node: 'spd',
      get: (id) =>
        id
          ? getJson('/ipsec/manual_spd/get/{uuid}', { uuid: id })
          : getJson('/ipsec/manual_spd/get'),
      set: (id, body) =>
        id
          ? postJson('/ipsec/manual_spd/set/{uuid}', body, { uuid: id })
          : postJson('/ipsec/manual_spd/add', body),
      errors: {
        load: msg('vpn.ipsec_manual_spd.errors.load_one'),
        save: msg('vpn.ipsec_manual_spd.errors.save'),
        rejected: msg('vpn.ipsec_manual_spd.errors.rejected'),
      },
      notify: {
        created: 'vpn.ipsec_manual_spd.notify.created',
        saved: 'vpn.ipsec_manual_spd.notify.saved',
      },
      describe: (form) => String(form.description || form.source || ''),
    },
    remove: (uuid) => postJson('/ipsec/manual_spd/del/{uuid}', {}, { uuid }),
    removeFailed: msg('vpn.ipsec_manual_spd.errors.remove'),
    removed: (name) => msg('vpn.ipsec_manual_spd.notify.removed', { name }),
  })

  return { list, editor, removal }
})
