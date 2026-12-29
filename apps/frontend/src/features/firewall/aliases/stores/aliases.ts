import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { downloadFailure, saveText } from '@/lib/download'
import { schemaFields } from '@/lib/model/schema'
import { actionSlice, applySlice, dataSlice, modelCheck, recordSlices } from '@/store/slices'
import { FirewallAliasAliasesAliasItem } from '@shared/api/generated/rules/firewall'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import {
  AliasImportSchema,
  AliasSearchSchema,
  AliasToggleSchema,
  TableSizeSchema,
  type AliasSearchRow,
} from '@shared/zod/firewall/alias.dto'
import { CategoryUsageSchema } from '@shared/zod/firewall/category.dto'
import {
  aliasCounters,
  aliasModel,
  dynamicTypes,
  fetchedTypes,
  refreshedTypes,
  type AliasCounter,
} from '../models'
import { aliasesSource } from '../sources'

export interface Alias {
  id: string
  enabled: boolean
  name: string
  type: string
  description: string
  /** The entries, one per line as the firewall keeps them. */
  content: string[]
  /** The firewall fills it (internal, external, user groups): the list says so. */
  dynamic: boolean
  /** Seconds after which unused entries go (external aliases). */
  expire: string
  /** Entries in the table now; null when it is not loaded. */
  loaded: number | null
  /** When the table was last filled from its source, as the firewall writes it. */
  updated: string
  counters: Record<AliasCounter, number | null>
  /** The categories' uuids. */
  categories: string[]
  /** Built in (bogons, sshlockout, the interface networks): neither edited nor removed. */
  system: boolean
}

const count = (value: string) => (value === '' ? null : Number(value))

function toAlias(row: AliasSearchRow): Alias {
  return {
    id: row.uuid,
    enabled: row.enabled === '1',
    name: row.name,
    type: row.type,
    description: row.description,
    content: row.content.split('\n').filter(Boolean),
    dynamic: dynamicTypes.includes(row.type),
    expire: row.expire,
    loaded: count(row.current_items),
    updated: row.last_updated,
    counters: Object.fromEntries(
      aliasCounters.map(({ key }) => [key, count(row[key])])
    ) as Alias['counters'],
    categories: row.categories_uuid,
    // Upstream keys them by name; a record has a uuid.
    system: !row.uuid.includes('-'),
  }
}

const checkAlias = modelCheck({ module: 'firewall', controller: 'alias', path: 'aliases.alias' })

/**
 * An alias as the firewall takes it: nothing left from the type it had before
 * in the fields its type does not have. OPNsense 26.7.12 refuses a refresh
 * frequency there, and every version checks an authorization on any type.
 */
function wireOf(body: Record<string, unknown>) {
  const alias = body.alias as Record<string, unknown>
  const type = String(alias.type)
  return {
    alias: {
      ...alias,
      ...(!refreshedTypes.includes(type) && { updatefreq: '' }),
      ...(!fetchedTypes.includes(type) && { authtype: '', username: '', password: '' }),
    },
  }
}

export interface AliasCategory {
  id: string
  name: string
  /** Six hex digits, without `#`; '' for none. */
  color: string
  /** The aliases in it. */
  used: number
}

/**
 * The aliases (AliasController): names for hosts, networks, ports and lists of
 * them that rules use. Each change waits for the apply, which reloads them.
 */
export const useAliasesStore = defineStore('firewall/aliases', () => {
  const apply = applySlice(aliasesSource)

  const { list, editor, removal } = recordSlices<Alias>({
    apply: () => apply,
    list: {
      loadFailed: msg('firewall.aliases.errors.load'),
      async fetch() {
        const { rows } = AliasSearchSchema.parse(await postSearch('/firewall/alias/search_item'))
        return rows.map(toAlias)
      },
    },
    editor: {
      fields: schemaFields(aliasModel),
      rules: FirewallAliasAliasesAliasItem,
      verify: (id, body) => checkAlias(id, wireOf(body)),
      node: 'alias',
      get: (id) =>
        id
          ? getJson('/firewall/alias/get_item/{uuid}', { uuid: id })
          : getJson('/firewall/alias/get_item'),
      set: (id, body) =>
        id
          ? postJson('/firewall/alias/set_item/{uuid}', wireOf(body), { uuid: id })
          : postJson('/firewall/alias/add_item', wireOf(body)),
      errors: {
        load: msg('firewall.aliases.errors.load_one'),
        save: msg('firewall.aliases.errors.save'),
        rejected: msg('firewall.aliases.errors.rejected'),
      },
      notify: {
        created: 'firewall.aliases.notify.created',
        saved: 'firewall.aliases.notify.saved',
      },
      describe: (form) => String(form.name ?? ''),
    },
    // An alias that a rule uses is refused, with the rules that use it.
    remove: (uuids) => postJson('/firewall/alias/del_item/{uuids}', {}, { uuids }),
    removeFailed: msg('firewall.aliases.errors.remove'),
    removed: (name) => msg('firewall.aliases.notify.removed', { name }),
    afterChange: () => categories.load(),
  })

  /** The categories, to filter by and to mark the aliases with. */
  const categories = dataSlice<AliasCategory[]>({
    loadFailed: msg('firewall.aliases.errors.categories'),
    async fetch() {
      const { rows } = CategoryUsageSchema.parse(await getJson('/firewall/alias/list_categories'))
      return rows.map(({ uuid, ...category }) => ({ id: uuid, ...category }))
    },
  })

  /** The entries of all tables, and pf's limit of them. */
  const tableSize = dataSlice<{ used: number; size: number }>({
    loadFailed: msg('firewall.aliases.errors.table_size'),
    async fetch() {
      const { used, size } = TableSizeSchema.parse(await getJson('/firewall/alias/get_table_size'))
      return { used, size }
    },
  })

  const reload = () => Promise.all([list.load(), categories.load(), tableSize.load()])

  /**
   * Turns aliases on or off, one by one, as upstream's toggle; stops at the
   * first refused. It marks the apply itself: only when an alias changed.
   */
  const toggle = actionSlice<[ids: string[], enabled: boolean]>({
    failed: (ids, enabled) =>
      msg(enabled ? 'firewall.aliases.errors.enable' : 'firewall.aliases.errors.disable', {
        count: ids.length,
      }),
    key: (ids) => ids.join(','),
    async run(ids, enabled) {
      let anyChanged = false
      try {
        for (const uuid of ids) {
          const { result, changed } = AliasToggleSchema.parse(
            await postJson(
              '/firewall/alias/toggle_item/{uuid}/{enabled}',
              {},
              { uuid, enabled: enabled ? '1' : '0' }
            )
          )
          if (result === 'failed') return []
          anyChanged ||= changed
        }
      } finally {
        // Also when stopped part way: what changed waits for the apply.
        if (anyChanged) apply.mark()
        await list.load()
      }
    },
  })

  /** Removes several aliases in one request: none when one of them is in use. */
  const removeMany = actionSlice<[ids: string[]]>({
    apply,
    failed: (ids) => msg('firewall.aliases.errors.remove_many', { count: ids.length }),
    done: (ids) => msg('firewall.aliases.notify.removed_many', { count: ids.length }),
    async run(ids) {
      const { result } = SaveResultSchema.parse(
        await postJson('/firewall/alias/del_item/{uuids}', {}, { uuids: ids.join(',') })
      )
      if (result !== 'deleted') return []
      await reload()
    },
  })

  /** Saves the aliases as JSON, as upstream's download: the chosen ones, or all. */
  async function exportAliases(ids?: string[]) {
    const data = await postJson('/firewall/alias/export', ids ? { ids } : {})
    saveText(JSON.stringify(data, null, 2), 'aliases.json')
  }
  const exportAll = actionSlice<[]>({
    failed: msg('firewall.aliases.errors.export'),
    failure: downloadFailure,
    run: () => exportAliases(),
  })
  const exportSome = actionSlice<[ids: string[]]>({
    failed: msg('firewall.aliases.errors.export'),
    failure: downloadFailure,
    run: (ids) => exportAliases(ids),
  })

  /**
   * Adds and updates aliases (by name) from a file as exported. All or
   * nothing: the firewall imports none when one is not valid.
   */
  const importer = actionSlice<[text: string]>({
    apply,
    failed: msg('firewall.aliases.errors.import'),
    done: () => msg('firewall.aliases.notify.imported'),
    async run(text) {
      let data: unknown
      try {
        data = JSON.parse(text)
      } catch {
        return [msg('firewall.aliases.import.not_json')]
      }
      const result = AliasImportSchema.parse(await postJson('/firewall/alias/import', { data }))
      const rejected = Object.entries(result.validations ?? {}).map(([field, message]) =>
        msg('firewall.aliases.import.field_error', { field, message })
      )
      if (rejected.length > 0) return [...rejected, msg('firewall.aliases.import.none')]
      if (result.status !== 'ok') return [msg('firewall.aliases.import.no_aliases')]
      await reload()
    },
  })

  return {
    apply,
    list,
    editor,
    removal,
    categories,
    tableSize,
    reload,
    toggle,
    removeMany,
    exportAll,
    exportSome,
    importer,
  }
})
