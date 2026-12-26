import { reactive } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson, toSearchParams } from '@/lib/api'
import { actionSlice, dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema, optionsOf, type Option } from '@shared/zod/common.dto'
import {
  InstalledRulesSchema,
  RuleInfoSchema,
  RuleMetadataSchema,
} from '@shared/zod/services/ids.dto'
import { pagedSlice, type PageQuery } from '@/store/slices'
import { useIdsServiceStore } from './service'

export interface InstalledRule {
  /** The signature id, which identifies it. */
  sid: string
  enabled: boolean
  /** "alert" or "drop", local changes applied. */
  action: string
  /** The ruleset file it comes from. */
  source: string
  classtype: string
  message: string
}

/** A rule as `get_rule_info` gives it. */
export interface RuleInfo {
  sid: string
  message: string
  revision: string
  enabled: boolean
  /** The action chosen, and those to choose from. */
  action: string
  actions: Option[]
  /** Its other metadata (classtype, source, deployment, ...): text from the firewall. */
  metadata: [name: string, value: string][]
  /** Links to what the rule detects (upstream's `reference_html`, rebuilt here). */
  references: { label: string; url: string }[]
}

/** The fields of `get_rule_info` shown on their own, or not at all. */
const SHOWN_APART = new Set([
  'sid',
  'msg',
  'rev',
  'action',
  'action_default',
  'enabled',
  'enabled_default',
  'reference',
  'reference_html',
])

const isOn = (value: unknown) => value === true || value === 1 || value === '1'

/**
 * A rule's references, as upstream links them: `url,<host/path>` to the site
 * and `cve,<id>` to MITRE; others are not links. Upstream builds HTML; this
 * keeps to data.
 */
export function references(text: string) {
  return text.split('\n').flatMap((line) => {
    const [kind, ref] = [line.slice(0, 4), line.slice(4).trim()]
    if (!ref) return []
    if (kind === 'url,') return [{ label: ref, url: `https://${ref}` }]
    if (kind === 'cve,') {
      const url = `https://cve.mitre.org/cgi-bin/cvename.cgi?name=${encodeURIComponent(ref)}`
      return [{ label: ref, url }]
    }
    return []
  })
}

/** The installed rules' query: what the toolbar asks for, besides the page. */
export interface RuleFilters {
  search: string
  /** One value per metadata property, e.g. `{ classtype: 'trojan-activity' }`. */
  filters: Record<string, string>
}

/**
 * The rules installed from the rulesets (SettingsController `search_installed_rules`,
 * `*_rule*`): tens of thousands, so the firewall pages, sorts and searches them.
 * A change to a rule is kept as a rule adjustment and waits for an apply.
 */
export const useIdsRulesStore = defineStore('services/ids/rules', () => {
  const service = useIdsServiceStore()
  const filters = reactive<RuleFilters>({ search: '', filters: {} })

  const list = pagedSlice<InstalledRule>({
    loadFailed: msg('services.intrusion_detection.rules.errors.load'),
    async fetch(query: PageQuery) {
      const body: Record<string, unknown> = {
        ...toSearchParams(query),
        // Upstream joins the values of one property with commas, which then match
        // nothing: the toolbar picks one value per property.
        ...filters.filters,
      }
      const response = InstalledRulesSchema.parse(
        await postJson('/ids/settings/search_installed_rules', body)
      )
      if (Array.isArray(response)) return { rows: [], total: 0 }
      return {
        total: response.total,
        rows: response.rows.map((row) => ({
          sid: String(row.sid),
          enabled: isOn(row.enabled),
          action: row.action,
          source: row.source ?? '',
          classtype: row.classtype ?? '',
          message: row.msg,
        })),
      }
    },
  })

  /** The values of each metadata property, to filter by: `{}` before rules are installed. */
  const metadata = dataSlice<Record<string, string[]>>({
    loadFailed: msg('services.intrusion_detection.rules.errors.metadata'),
    async fetch() {
      return RuleMetadataSchema.parse(await getJson('/ids/settings/list_rule_metadata'))
    },
  })

  /** One rule, for its drawer or an alert's; null when it is not installed. */
  const info = dataSlice<RuleInfo | null, [sid: string]>({
    loadFailed: msg('services.intrusion_detection.rules.errors.load_one'),
    async fetch(sid) {
      const row = RuleInfoSchema.parse(await getJson('/ids/settings/get_rule_info/{sid}', { sid }))
      if (Array.isArray(row)) return null
      const actions = optionsOf(row.action)
      const raw = row as Record<string, unknown>
      return {
        sid: String(row.sid),
        message: row.msg ?? '',
        revision: row.rev === undefined ? '' : String(row.rev),
        enabled: isOn(row.enabled),
        action:
          Object.entries(row.action).find(
            ([, o]) => o.selected === 1 || o.selected === true
          )?.[0] ?? '',
        actions,
        metadata: Object.entries(raw)
          .filter(([key, value]) => !SHOWN_APART.has(key) && typeof value === 'string')
          .map(([key, value]) => [key, String(value)] as [string, string]),
        references: typeof raw.reference === 'string' ? references(raw.reference) : [],
      }
    },
  })

  /** After a change, which marks the source: the list again, once it is loaded. */
  async function reload() {
    if (list.loaded || list.error) await list.reload()
  }

  /** Sets a rule's state and action (upstream's rule dialog, and an alert's). */
  const save = actionSlice<[sid: string, enabled: boolean, action: string]>({
    apply: service.apply,
    failed: (sid) => msg('services.intrusion_detection.rules.errors.save', { sid }),
    done: (sid) => msg('services.intrusion_detection.rules.notify.saved', { sid }),
    async run(sid, enabled, action) {
      const response = await postJson(
        '/ids/settings/set_rule/{sid}',
        { action, enabled: enabled ? '1' : '0' },
        { sid }
      )
      if (SaveResultSchema.parse(response).result !== 'saved') return []
      await Promise.all([reload(), info.load(sid)])
    },
  })

  /** Turns a rule on or off from the list. */
  const toggle = actionSlice<[sid: string, enabled: boolean]>({
    apply: service.apply,
    failed: (sid, enabled) =>
      enabled
        ? msg('services.intrusion_detection.rules.errors.enable', { sid })
        : msg('services.intrusion_detection.rules.errors.disable', { sid }),
    async run(sid, enabled) {
      const response = await postJson(
        '/ids/settings/toggle_rule/{sids}/{enabled}',
        {},
        { sids: sid, enabled: enabled ? '1' : '0' }
      )
      if (SaveResultSchema.safeParse(response).data?.result !== 'saved') return []
      await reload()
    },
  })

  /**
   * Enables the rules chosen and sets their action, as upstream's "Alert
   * selected" and "Drop selected"; a hundred at a time, as upstream's grid.
   */
  const setMany = actionSlice<[sids: string[], action: 'alert' | 'drop']>({
    apply: service.apply,
    failed: (_, action) =>
      action === 'drop'
        ? msg('services.intrusion_detection.rules.errors.drop_many')
        : msg('services.intrusion_detection.rules.errors.alert_many'),
    done: (sids, action) =>
      action === 'drop'
        ? msg('services.intrusion_detection.rules.notify.dropped_many', { count: sids.length })
        : msg('services.intrusion_detection.rules.notify.alerted_many', { count: sids.length }),
    async run(sids, action) {
      let saved = false
      try {
        for (let start = 0; start < sids.length; start += 100) {
          const response = await postJson(
            '/ids/settings/toggle_rule/{sids}/{enabled}',
            {},
            { sids: sids.slice(start, start + 100).join(','), enabled: action }
          )
          if (SaveResultSchema.safeParse(response).data?.result !== 'saved') return []
          saved = true
        }
      } finally {
        // What was saved before a failure waits for an apply too.
        if (saved) {
          service.apply.mark()
          await reload()
        }
      }
    },
  })

  return { filters, list, metadata, info, save, toggle, setMany }
})
