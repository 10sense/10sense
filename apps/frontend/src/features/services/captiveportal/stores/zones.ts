import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import type { ModelValues } from '@/lib/modelForm'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { ToggleResultSchema, ZoneSearchSchema } from '@shared/zod/services/captiveportal.dto'
import { schemaFields } from '@/lib/modelSchema'
import { zoneModel } from '../models'
import { useCaptivePortalServiceStore } from './service'

export interface Zone {
  id: string
  enabled: boolean
  /** The zone's number, which sessions refer to it by. */
  zoneid: string
  /** IPv6 clients may roam between addresses. */
  roaming: boolean
  description: string
  /** Interface keys. */
  interfaces: string[]
  /** The authentication servers' names, comma-separated. */
  auth: string
  /** The custom template's uuid, empty for the default one. */
  template: string
}

const list = (text: string) => text.split(',').filter(Boolean)

export const zoneName = (form: ModelValues) => String(form.description ?? '')

/** The zones (SettingsController `*_zone`): each change waits for an apply. */
export const useCaptivePortalZonesStore = defineStore('services/captive-portal/zones', () => {
  const service = useCaptivePortalServiceStore()

  const zones = listSlice<Zone>({
    loadFailed: msg('services.captive_portal.zones.errors.load'),
    async fetch() {
      const { rows } = ZoneSearchSchema.parse(
        await postSearch('/captiveportal/settings/search_zones')
      )
      return rows.map((row) => ({
        id: row.uuid,
        enabled: row.enabled === '1',
        zoneid: row.zoneid,
        roaming: row.roaming === '1',
        description: row.description,
        interfaces: list(row.interfaces),
        auth: row['%authservers'] ?? row.authservers,
        template: row.template,
      }))
    },
  })

  const editor = modelEditorSlice({
    fields: schemaFields(zoneModel),
    verify: modelCheck({ module: 'captiveportal', controller: 'settings', path: 'zones.zone' }),
    node: 'zone',
    get: (id) =>
      id
        ? getJson('/captiveportal/settings/get_zone/{uuid}', { uuid: id })
        : getJson('/captiveportal/settings/get_zone'),
    set: (id, body) =>
      id
        ? postJson('/captiveportal/settings/set_zone/{uuid}', body, { uuid: id })
        : postJson('/captiveportal/settings/add_zone', body),
    errors: {
      load: msg('services.captive_portal.zones.errors.load_one'),
      save: msg('services.captive_portal.zones.errors.save'),
      rejected: msg('services.captive_portal.zones.errors.rejected'),
    },
    apply: service.apply,
    notify: {
      created: 'services.captive_portal.zones.notify.created',
      saved: 'services.captive_portal.zones.notify.saved',
    },
    describe: zoneName,
    onSaved: () => zones.load(),
  })

  const removal = actionSlice<[id: string, name: string]>({
    apply: service.apply,
    failed: (_, name) => msg('services.captive_portal.zones.errors.remove', { name }),
    done: (_, name) => msg('services.captive_portal.zones.notify.removed', { name }),
    async run(uuid) {
      const response = await postJson('/captiveportal/settings/del_zone/{uuid}', {}, { uuid })
      if (SaveResultSchema.parse(response).result !== 'deleted') return []
      await zones.load()
    },
  })

  /** Turns a zone on or off from the list, as upstream's row toggle; waits for an apply. */
  const toggle = actionSlice<[id: string, enabled: boolean, name: string]>({
    apply: service.apply,
    failed: (_, enabled, name) =>
      enabled
        ? msg('services.captive_portal.zones.errors.enable', { name })
        : msg('services.captive_portal.zones.errors.disable', { name }),
    async run(uuid, enabled) {
      const response = await postJson(
        '/captiveportal/settings/toggle_zone/{uuid}/{enabled}',
        {},
        { uuid, enabled: enabled ? '1' : '0' }
      )
      if (ToggleResultSchema.parse(response).result === 'failed') return []
      await zones.load()
    },
  })

  /** Zone descriptions by zone number, for sessions. */
  const names = computed(
    () => new Map(zones.rows.map((zone) => [zone.zoneid, zone.description] as const))
  )
  /** null until the zones have loaded. */
  const anyEnabled = computed(() =>
    zones.empty === null ? null : zones.rows.some((zone) => zone.enabled)
  )

  return { list: zones, editor, removal, toggle, names, anyEnabled }
})
