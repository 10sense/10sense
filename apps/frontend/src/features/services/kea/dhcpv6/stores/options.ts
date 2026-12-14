import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { OptionSearchSchema, type OptionSearchRow } from '@shared/zod/services/kea.dto'
import type { ModelValues } from '@/lib/modelForm'
import { schemaFields } from '@/lib/modelSchema'
import { optionModel } from '../models'
import { useKeaServiceStore } from '../../stores/service'

export interface Option6 {
  id: string
  description: string
  /** The option sent, by name, e.g. "router [3]". */
  code: string
  data: string
  /** The option a client must send for it, by name; empty for any client. */
  matchCode: string
  matchData: string
}

function toOption(row: OptionSearchRow): Option6 {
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

/** Custom DHCP options that subnets and reservations send (Dhcpv6Controller, `*Option`). */
export const useKeaOptions6Store = defineStore('services/kea/dhcpv6/options', () => {
  const service = useKeaServiceStore()

  const list = listSlice<Option6>({
    loadFailed: msg('services.kea.dhcpv6.options.errors.load'),
    async fetch() {
      const { rows } = OptionSearchSchema.parse(await postSearch('/kea/dhcpv6/search_option'))
      return rows.map(toOption)
    },
  })

  async function changed() {
    service.apply.mark()
    await list.load()
  }

  const editor = modelEditorSlice({
    fields: schemaFields(optionModel),
    node: 'option',
    get: (id) =>
      id
        ? getJson('/kea/dhcpv6/get_option/{uuid}', { uuid: id })
        : getJson('/kea/dhcpv6/get_option'),
    set: (id, body) =>
      id
        ? postJson('/kea/dhcpv6/set_option/{uuid}', body, { uuid: id })
        : postJson('/kea/dhcpv6/add_option', body),
    verify: modelCheck({ module: 'kea', controller: 'dhcpv6', path: 'options.option' }),
    errors: {
      load: msg('services.kea.dhcpv6.options.errors.load_one'),
      save: msg('services.kea.dhcpv6.options.errors.save'),
      rejected: msg('services.kea.dhcpv6.options.errors.rejected'),
    },
    notify: {
      created: 'services.kea.dhcpv6.options.notify.created',
      saved: 'services.kea.dhcpv6.options.notify.saved',
    },
    describe: name,
    onSaved: changed,
  })

  /** Upstream refuses to remove an option that a subnet or reservation sends (safe delete). */
  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('services.kea.dhcpv6.options.errors.remove', { name }),
    done: (_, name) => msg('services.kea.dhcpv6.options.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/kea/dhcpv6/del_option/{uuid}', {}, { uuid })
      )
      if (result !== 'deleted') return []
      await changed()
    },
  })

  return { list, editor, removal }
})
