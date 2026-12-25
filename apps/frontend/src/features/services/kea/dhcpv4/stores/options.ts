import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { modelCheck, recordSlices } from '@/store/slices'
import { KeaKeaDhcpv4OptionsOptionItem } from '@shared/api/generated/rules/kea'
import { msg } from '@shared/i18n/message'
import { OptionSearchSchema, type OptionSearchRow } from '@shared/zod/services/kea.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { optionModel } from '../models'
import { useKeaServiceStore } from '../../stores/service'

export interface Option4 {
  id: string
  description: string
  /** The option sent, by name, e.g. "router [3]". */
  code: string
  data: string
  /** The option a client must send for it, by name; empty for any client. */
  matchCode: string
  matchData: string
}

function toOption(row: OptionSearchRow): Option4 {
  const { uuid: id, description, data } = row
  return {
    id,
    description,
    code: row['%code'] || row.code,
    data,
    matchCode: row['%match_code'] || row.match_code,
    matchData: row.match_data,
  }
}

const name = (form: ModelValues) => String(form.description ?? '')

/** Custom DHCP options that subnets and reservations send (Dhcpv4Controller, `*Option`). */
export const useKeaOptions4Store = defineStore('services/kea/dhcpv4/options', () => {
  const service = useKeaServiceStore()

  const { list, editor, removal } = recordSlices<Option4>({
    apply: () => service.apply,
    list: {
      loadFailed: msg('services.kea.dhcpv4.options.errors.load'),
      async fetch() {
        const { rows } = OptionSearchSchema.parse(await postSearch('/kea/dhcpv4/search_option'))
        return rows.map(toOption)
      },
    },
    editor: {
      fields: schemaFields(optionModel),
      node: 'option',
      get: (id) =>
        id
          ? getJson('/kea/dhcpv4/get_option/{uuid}', { uuid: id })
          : getJson('/kea/dhcpv4/get_option'),
      set: (id, body) =>
        id
          ? postJson('/kea/dhcpv4/set_option/{uuid}', body, { uuid: id })
          : postJson('/kea/dhcpv4/add_option', body),
      verify: modelCheck({ module: 'kea', controller: 'dhcpv4', path: 'options.option' }),
      rules: KeaKeaDhcpv4OptionsOptionItem,
      errors: {
        load: msg('services.kea.dhcpv4.options.errors.load_one'),
        save: msg('services.kea.dhcpv4.options.errors.save'),
        rejected: msg('services.kea.dhcpv4.options.errors.rejected'),
      },
      notify: {
        created: 'services.kea.dhcpv4.options.notify.created',
        saved: 'services.kea.dhcpv4.options.notify.saved',
      },
      describe: name,
    },
    // Upstream refuses to remove an option that a subnet or reservation sends (safe delete).
    remove: (uuid) => postJson('/kea/dhcpv4/del_option/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.kea.dhcpv4.options.errors.remove', { name }),
    removed: (name) => msg('services.kea.dhcpv4.options.notify.removed', { name }),
  })

  return { list, editor, removal }
})
