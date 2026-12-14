import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { actionSlice, dataSlice, listSlice } from '@/store/slices'
import { msg, text } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import {
  RulesetPropertiesSchema,
  RulesetsSchema,
  ToggleRulesetSchema,
} from '@shared/zod/services/ids.dto'
import { firewallTime } from '../time'
import { useIdsServiceStore } from './service'

export interface Ruleset {
  /** The file name, which identifies it. */
  id: string
  description: string
  /** Where the ruleset is documented. */
  url: string
  enabled: boolean
  /** When it was last downloaded; null when it never was. */
  updated: number | null
}

/**
 * The rulesets the firewall can download (SettingsController `*_ruleset*`):
 * turning one on or off waits for an apply, or for the next download.
 */
export const useIdsRulesetsStore = defineStore('services/ids/rulesets', () => {
  const service = useIdsServiceStore()

  const list = listSlice<Ruleset>({
    loadFailed: msg('services.intrusion_detection.rulesets.errors.load'),
    async fetch() {
      const { rows } = RulesetsSchema.parse(await postJson('/ids/settings/list_rulesets', {}))
      return rows.map((row) => ({
        id: row.filename,
        description: row.description,
        url: row.documentation_url ?? '',
        enabled: row.enabled === '1',
        updated: row.modified_local ? firewallTime(row.modified_local) : null,
      }))
    },
  })

  /** Turns rulesets on or off: one from its row or drawer, or all of them. */
  async function setEnabled(ids: readonly string[], enabled: boolean) {
    if (ids.length === 0) return
    const response = await postJson(
      '/ids/settings/toggle_ruleset/{filenames}/{enabled}',
      {},
      { filenames: ids.join(','), enabled: enabled ? '1' : '0' }
    )
    // "error" when a file is unknown; the others changed all the same.
    const failed = ToggleRulesetSchema.parse(response).status === 'error'
    service.apply.mark()
    await list.load()
    if (failed) return []
  }

  const toggle = actionSlice<[id: string, enabled: boolean, name: string]>({
    failed: (_, enabled, name) =>
      enabled
        ? msg('services.intrusion_detection.rulesets.errors.enable', { name })
        : msg('services.intrusion_detection.rulesets.errors.disable', { name }),
    run: (id, enabled) => setEnabled([id], enabled),
  })

  const toggleAll = actionSlice<[enabled: boolean]>({
    failed: (enabled) =>
      enabled
        ? msg('services.intrusion_detection.rulesets.errors.enable_all')
        : msg('services.intrusion_detection.rulesets.errors.disable_all'),
    run: (enabled) =>
      setEnabled(
        list.rows.filter((row) => row.enabled !== enabled).map((row) => row.id),
        enabled
      ),
  })

  /** null until loaded. */
  const anyInstalled = computed(() =>
    list.empty === null ? null : list.rows.some((row) => row.updated !== null)
  )

  /**
   * Values some rulesets need to download, such as an access token
   * (`abuse_ch.token`), by the firewall's names: `{}` when none needs one.
   * The next download fills them into the rulesets' addresses.
   */
  const properties = dataSlice<Record<string, string>>({
    loadFailed: msg('services.intrusion_detection.rulesets.properties.errors.load'),
    async fetch() {
      return RulesetPropertiesSchema.parse(await getJson('/ids/settings/get_rulesetproperties'))
        .properties
    },
  })

  const saveProperties = actionSlice<[values: Record<string, string>]>({
    failed: () => msg('services.intrusion_detection.rulesets.properties.errors.save'),
    done: () => msg('services.intrusion_detection.rulesets.properties.saved'),
    async run(values) {
      const result = SaveResultSchema.parse(
        await postJson('/ids/settings/set_rulesetproperties', { properties: values })
      )
      await properties.load()
      if (result.result !== 'saved') {
        // The firewall names the field by the model's path, not the property: shown whole.
        return Object.values(result.validations ?? {})
          .flat()
          .map((reason) => text(reason))
      }
    },
  })

  return { list, toggle, toggleAll, anyInstalled, properties, saveProperties }
})
