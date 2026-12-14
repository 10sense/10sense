import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { AclSearchSchema, type AclSearchRow } from '@shared/zod/services/unbound.dto'
import type { ModelValues } from '@/lib/modelForm'
import { schemaFields } from '@/lib/modelSchema'
import { aclModel } from '../models'
import { useUnboundServiceStore } from './service'

export interface Acl {
  id: string
  enabled: boolean
  name: string
  /** The action's name, e.g. "Allow". */
  action: string
  networks: string[]
  description: string
}

function toAcl(row: AclSearchRow): Acl {
  const { uuid: id, name, description } = row
  return {
    id,
    enabled: row.enabled === '1',
    name,
    action: row['%action'] ?? row.action,
    networks: row.networks.split(',').filter(Boolean),
    description,
  }
}

const name = (form: ModelValues) => String(form.name ?? '')

/** Access lists (SettingsController, `*Acl`). */
export const useUnboundAclsStore = defineStore('services/unbound/acls', () => {
  const service = useUnboundServiceStore()

  const list = listSlice<Acl>({
    loadFailed: msg('services.unbound.acls.errors.load'),
    async fetch() {
      const { rows } = AclSearchSchema.parse(await postSearch('/unbound/settings/search_acl'))
      return rows.map(toAcl)
    },
  })

  async function changed() {
    service.apply.mark()
    await list.load()
  }

  const editor = modelEditorSlice({
    fields: schemaFields(aclModel),
    node: 'acl',
    get: (id) =>
      id
        ? getJson('/unbound/settings/get_acl/{uuid}', { uuid: id })
        : getJson('/unbound/settings/get_acl'),
    set: (id, body) =>
      id
        ? postJson('/unbound/settings/set_acl/{uuid}', body, { uuid: id })
        : postJson('/unbound/settings/add_acl', body),
    verify: modelCheck({ module: 'unbound', controller: 'settings', path: 'acls.acl' }),
    errors: {
      load: msg('services.unbound.acls.errors.load_one'),
      save: msg('services.unbound.acls.errors.save'),
      rejected: msg('services.unbound.acls.errors.rejected'),
    },
    notify: {
      created: 'services.unbound.acls.notify.created',
      saved: 'services.unbound.acls.notify.saved',
    },
    describe: name,
    onSaved: changed,
  })

  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('services.unbound.acls.errors.remove', { name }),
    done: (_, name) => msg('services.unbound.acls.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/unbound/settings/del_acl/{uuid}', {}, { uuid })
      )
      if (result !== 'deleted') return []
      await changed()
    },
  })

  return { list, editor, removal }
})
