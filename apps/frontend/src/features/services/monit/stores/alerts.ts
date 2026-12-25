import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { MonitMonitAlertItem } from '@shared/api/generated/rules/monit'
import { msg } from '@shared/i18n/message'
import { AlertSearchSchema } from '@shared/zod/services/monit.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices, toggleSlice } from '@/store/slices'
import { alertModel } from '../models'
import { useMonitServiceStore } from './service'

export interface MonitAlert {
  id: string
  enabled: boolean
  recipient: string
  /** Alerts on every event but those listed. */
  noton: boolean
  /** The events' display names; none for every event. */
  events: string[]
  description: string
}

export const alertName = (form: ModelValues) => String(form.recipient ?? '')

/** Who gets mail about which events (`*Alert`). */
export const useMonitAlertsStore = defineStore('services/monit/alerts', () => {
  const { apply } = useMonitServiceStore()
  const { list, editor, removal, reload } = recordSlices<MonitAlert>({
    apply: () => apply,
    list: {
      loadFailed: msg('services.monit.alerts.errors.load'),
      async fetch() {
        const { rows } = AlertSearchSchema.parse(await postSearch('/monit/settings/search_alert'))
        return rows.map((row) => ({
          id: row.uuid,
          enabled: row.enabled === '1',
          recipient: row.recipient,
          noton: row.noton === '1',
          events: (row['%events'] ?? row.events)
            .split(',')
            .map((name) => name.trim())
            .filter(Boolean),
          description: row.description,
        }))
      },
    },
    editor: {
      fields: schemaFields(alertModel),
      verify: modelCheck({ module: 'monit', controller: 'settings', path: 'alert' }),
      rules: MonitMonitAlertItem,
      node: 'alert',
      get: (id) =>
        id
          ? getJson('/monit/settings/get_alert/{uuid}', { uuid: id })
          : getJson('/monit/settings/get_alert'),
      set: (id, body) =>
        id
          ? postJson('/monit/settings/set_alert/{uuid}', body, { uuid: id })
          : postJson('/monit/settings/add_alert', body),
      errors: {
        load: msg('services.monit.alerts.errors.load_one'),
        save: msg('services.monit.alerts.errors.save'),
        rejected: msg('services.monit.alerts.errors.rejected'),
      },
      notify: {
        created: 'services.monit.alerts.notify.created',
        saved: 'services.monit.alerts.notify.saved',
      },
      describe: alertName,
    },
    remove: (uuid) => postJson('/monit/settings/del_alert/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.monit.alerts.errors.remove', { name }),
    removed: (name) => msg('services.monit.alerts.notify.removed', { name }),
  })

  const toggle = toggleSlice({
    apply,
    post: (uuid, enabled) =>
      postJson(
        '/monit/settings/toggle_alert/{uuid}/{enabled}',
        {},
        { uuid, enabled: enabled ? '1' : '0' }
      ),
    failed: {
      enable: (name) => msg('services.monit.alerts.errors.enable', { name }),
      disable: (name) => msg('services.monit.alerts.errors.disable', { name }),
    },
    reload,
  })

  return { list, editor, removal, toggle }
})
