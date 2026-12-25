import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { MonitMonitServiceItem } from '@shared/api/generated/rules/monit'
import { msg } from '@shared/i18n/message'
import { ServiceSearchSchema, type ServiceSearchRow } from '@shared/zod/services/monit.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices, toggleSlice } from '@/store/slices'
import { serviceModel } from '../models'
import { useMonitServiceStore } from './service'

export interface MonitService {
  id: string
  enabled: boolean
  name: string
  /** The type's display name, e.g. "Remote Host". */
  type: string
  /** The names of its tests. */
  tests: string[]
  description: string
}

function toService(row: ServiceSearchRow): MonitService {
  return {
    id: row.uuid,
    enabled: row.enabled === '1',
    name: row.name,
    type: row['%type'] ?? row.type,
    tests: (row['%tests'] ?? '')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean),
    description: row.description,
  }
}

export const serviceName = (form: ModelValues) => String(form.name ?? '')

/** The services Monit checks (`*Service`): a process, a file, a host, the system... */
export const useMonitServicesStore = defineStore('services/monit/services', () => {
  const { apply } = useMonitServiceStore()
  const { list, editor, removal, reload } = recordSlices<MonitService>({
    apply: () => apply,
    list: {
      loadFailed: msg('services.monit.services.errors.load'),
      async fetch() {
        const { rows } = ServiceSearchSchema.parse(
          await postSearch('/monit/settings/search_service')
        )
        return rows.map(toService)
      },
    },
    editor: {
      fields: schemaFields(serviceModel),
      verify: modelCheck({ module: 'monit', controller: 'settings', path: 'service' }),
      rules: MonitMonitServiceItem,
      node: 'service',
      get: (id) =>
        id
          ? getJson('/monit/settings/get_service/{uuid}', { uuid: id })
          : getJson('/monit/settings/get_service'),
      set: (id, body) =>
        id
          ? postJson('/monit/settings/set_service/{uuid}', body, { uuid: id })
          : postJson('/monit/settings/add_service', body),
      errors: {
        load: msg('services.monit.services.errors.load_one'),
        save: msg('services.monit.services.errors.save'),
        rejected: msg('services.monit.services.errors.rejected'),
      },
      notify: {
        created: 'services.monit.services.notify.created',
        saved: 'services.monit.services.notify.saved',
      },
      describe: serviceName,
      // As the mock: a new service checks a process.
      initial: (form) => ({ ...form, type: form.type || 'process' }),
    },
    remove: (uuid) => postJson('/monit/settings/del_service/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.monit.services.errors.remove', { name }),
    removed: (name) => msg('services.monit.services.notify.removed', { name }),
  })

  const toggle = toggleSlice({
    apply,
    post: (uuid, enabled) =>
      postJson(
        '/monit/settings/toggle_service/{uuid}/{enabled}',
        {},
        { uuid, enabled: enabled ? '1' : '0' }
      ),
    failed: {
      enable: (name) => msg('services.monit.services.errors.enable', { name }),
      disable: (name) => msg('services.monit.services.errors.disable', { name }),
    },
    reload,
  })

  return { list, editor, removal, toggle }
})
