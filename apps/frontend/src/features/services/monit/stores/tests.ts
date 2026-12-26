import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { MonitMonitTestItem } from '@shared/api/generated/rules/monit'
import { msg } from '@shared/i18n/message'
import { TestSearchSchema } from '@shared/zod/services/monit.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices } from '@/store/slices'
import { testModel } from '../models'
import { useMonitServiceStore } from './service'
import { useMonitServicesStore } from './services'

export interface MonitTest {
  id: string
  name: string
  condition: string
  /** The action's display name, e.g. "Alert". */
  action: string
}

export const testName = (form: ModelValues) => String(form.name ?? '')

/** The tests services run (`*Test`): a condition, and what to do when it holds. */
export const useMonitTestsStore = defineStore('services/monit/tests', () => {
  const services = useMonitServicesStore()
  const { apply } = useMonitServiceStore()
  return recordSlices<MonitTest>({
    apply: () => apply,
    list: {
      loadFailed: msg('services.monit.tests.errors.load'),
      async fetch() {
        const { rows } = TestSearchSchema.parse(await postSearch('/monit/settings/search_test'))
        return rows.map((row) => ({
          id: row.uuid,
          name: row.name,
          condition: row.condition,
          action: row['%action'] ?? row.action,
        }))
      },
    },
    editor: {
      fields: schemaFields(testModel),
      verify: modelCheck({ module: 'monit', controller: 'settings', path: 'test' }),
      rules: MonitMonitTestItem,
      node: 'test',
      get: (id) =>
        id
          ? getJson('/monit/settings/get_test/{uuid}', { uuid: id })
          : getJson('/monit/settings/get_test'),
      set: (id, body) =>
        id
          ? postJson('/monit/settings/set_test/{uuid}', body, { uuid: id })
          : postJson('/monit/settings/add_test', body),
      errors: {
        load: msg('services.monit.tests.errors.load_one'),
        save: msg('services.monit.tests.errors.save'),
        rejected: msg('services.monit.tests.errors.rejected'),
      },
      notify: {
        created: 'services.monit.tests.notify.created',
        saved: 'services.monit.tests.notify.saved',
      },
      describe: testName,
      // As the mock: a new test alerts.
      initial: (form) => ({ ...form, action: form.action || 'alert' }),
    },
    remove: (uuid) => postJson('/monit/settings/del_test/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.monit.tests.errors.remove', { name }),
    removed: (name) => msg('services.monit.tests.notify.removed', { name }),
    // The services list their tests by name.
    afterChange: () =>
      services.list.loaded || services.list.error ? services.list.load() : undefined,
  })
})
