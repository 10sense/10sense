import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getJson, postJson } from '@/lib/api'
import { actionSlice, dataSlice, listSlice } from '@/store/slices'
import { msg, text, type Message } from '@shared/i18n/message'
import {
  AliasReferencesSchema,
  AliasTableChangeSchema,
  AliasTableEntriesSchema,
  AliasTablesSchema,
} from '@shared/zod/firewall/aliasUtil.dto'
import type { AliasCounter } from '../../aliases/models'

// The pf tables of the aliases, live (AliasUtilController).
//
// Upstream notes:
// - Adding to or removing from a host or network alias also changes the
//   alias's content in the config, at once: there is nothing to apply.
// - Flush empties the pf table only; the next filter reload fills it again.

/** The counters of an entry, in upstream's order: it hides the blocked ones. */
export const entryCounters = [
  { key: 'in_block_p', shown: false },
  { key: 'in_block_b', shown: false },
  { key: 'in_pass_p', shown: true },
  { key: 'in_pass_b', shown: true },
  { key: 'out_block_p', shown: false },
  { key: 'out_block_b', shown: false },
  { key: 'out_pass_p', shown: true },
  { key: 'out_pass_b', shown: true },
] as const satisfies readonly { key: AliasCounter; shown: boolean }[]
export type EntryCounter = (typeof entryCounters)[number]['key']

export interface TableEntry {
  /** An address or a network, as pf shows it. */
  address: string
  /** The table it was listed from. */
  table: string
  /** null where pf counts nothing. */
  counters: Record<EntryCounter, number | null>
}

/** What the firewall answered to a change of a table, as `actionSlice` reasons. */
async function changed(answer: Promise<unknown>, address = ''): Promise<Message[] | void> {
  const { status, status_msg } = AliasTableChangeSchema.parse(await answer)
  if (status === 'done') return
  if (status === 'not_an_address')
    return [msg('firewall.diagnostics.aliases.errors.not_an_address', { address })]
  return status_msg ? [text(status_msg)] : []
}

export const useAliasTablesStore = defineStore('firewall/aliasTables', () => {
  const tables = dataSlice<string[]>({
    loadFailed: msg('firewall.diagnostics.aliases.errors.tables'),
    fetch: async () => AliasTablesSchema.parse(await getJson('/firewall/alias_util/aliases')) ?? [],
  })

  /** The table shown; the view takes it from the URL. */
  const table = ref<string | null>(null)

  const entries = listSlice<TableEntry>({
    loadFailed: msg('firewall.diagnostics.aliases.errors.load'),
    async fetch() {
      const name = table.value
      if (name === null) return []
      const { rows } = AliasTableEntriesSchema.parse(
        await getJson('/firewall/alias_util/list/{alias}', { alias: name })
      )
      return rows.map((row) => ({
        address: row.ip,
        table: name,
        counters: Object.fromEntries(
          entryCounters.map(({ key }) => [key, row[key] ?? null])
        ) as TableEntry['counters'],
      }))
    },
  })

  /** Shows a table: its entries load. */
  function show(name: string) {
    table.value = name
    return entries.load()
  }

  const add = actionSlice<[table: string, address: string]>({
    failed: (table, address) => msg('firewall.diagnostics.aliases.errors.add', { table, address }),
    done: (table, address) => msg('firewall.diagnostics.aliases.notify.added', { table, address }),
    async run(table, address) {
      try {
        return await changed(
          postJson('/firewall/alias_util/add/{alias}', { address }, { alias: table }),
          address
        )
      } finally {
        await entries.load()
      }
    },
  })

  /** Removes one entry; `running` is its address. */
  const removal = actionSlice<[entry: TableEntry]>({
    failed: ({ table, address }) =>
      msg('firewall.diagnostics.aliases.errors.remove', { table, address }),
    done: ({ table, address }) =>
      msg('firewall.diagnostics.aliases.notify.removed', { table, address }),
    key: ({ address }) => address,
    async run({ table, address }) {
      try {
        return await changed(
          postJson('/firewall/alias_util/delete/{alias}', { address }, { alias: table })
        )
      } finally {
        await entries.load()
      }
    },
  })

  const flush = actionSlice<[table: string]>({
    failed: (table) => msg('firewall.diagnostics.aliases.errors.flush', { table }),
    done: (table) => msg('firewall.diagnostics.aliases.notify.flushed', { table }),
    async run(table) {
      try {
        return await changed(postJson('/firewall/alias_util/flush/{alias}', {}, { alias: table }))
      } finally {
        await entries.load()
      }
    },
  })

  /** The tables that hold an address, as the last lookup found; null before one. */
  const matches = ref<string[] | null>(null)
  const references = actionSlice<[ip: string]>({
    failed: (ip) => msg('firewall.diagnostics.aliases.errors.references', { ip }),
    async run(ip) {
      matches.value = null
      const answer = AliasReferencesSchema.parse(
        await postJson('/firewall/alias_util/find_references', { ip })
      )
      if (answer.status !== 'ok') return [text(answer.status)]
      matches.value = answer.matches ?? []
    },
  })

  return { tables, table, entries, show, add, removal, flush, matches, references }
})
