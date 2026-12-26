import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { postJson, toSearchParams } from '@/lib/api'
import { actionSlice, pagedSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { KillStatesSchema, StatesSchema } from '@shared/zod/firewall/pfDiagnostics.dto'
import type { Endpoint } from '@/features/app/endpoint'
import { toEndpoint } from '../connection'

// pf's state table, live (Diagnostics FirewallController).
//
// Upstream notes:
// - The firewall pages, sorts and searches the states: a busy firewall holds
//   far more than a page shows. A search matches the state's text as pfctl
//   prints it; the rule is a filter of its own.
// - Dropping a state ends its connection; the client can open a new one.
// - "Kill states" drops every state the search and the rule match, on all
//   pages; without either it drops nothing. Ours kills by the search and the
//   rule of the page shown, not by a search still being typed.
// - The resets empty pf's tables at once; nothing is applied later.

export interface PfState {
  /** The state's id and its creator's, "id/creator": what a drop names. */
  id: string
  interface: string
  /** "in" or "out". */
  direction: string
  proto: string
  /** null where pf has none, e.g. the NAT of a state without one. */
  source: Endpoint | null
  nat: Endpoint | null
  destination: Endpoint | null
  gateway: string
  state: string
  /** The rule's pf label (see `ruleEditPath`), and its description: empty without one. */
  rule: { label: string; descr: string }
}

function toState(row: ReturnType<typeof StatesSchema.parse>['rows'][number]): PfState {
  return {
    id: row.id,
    interface: row.interface,
    direction: row.direction,
    proto: row.proto,
    source: toEndpoint(row.src_addr, row.src_port),
    nat: toEndpoint(row.nat_addr, row.nat_port),
    destination: toEndpoint(row.dst_addr, row.dst_port),
    gateway: row.gateway == null ? '' : String(row.gateway),
    state: row.state,
    rule: { label: row.label, descr: row.descr },
  }
}

/** Drops one state, by its "id/creator". */
async function drop(id: string) {
  const [stateid = '', creatorid = ''] = id.split('/')
  await postJson(
    '/diagnostics/firewall/del_state/{stateid}/{creatorid}',
    {},
    { stateid, creatorid }
  )
}

export const useStatesStore = defineStore('firewall/diagnostics/states', () => {
  /** Words that each state shown must contain, as the firewall searches. */
  const search = ref('')
  /** The rule's label that each state shown was made by; the view takes it from the URL. */
  const rule = ref('')

  /**
   * The search and the rule of the page shown: what a kill drops. The search
   * is ahead of it while typed (the view asks for its page once typing stops).
   */
  const shown = ref({ search: '', rule: '' })
  /** Whether the page shown is searched, or by a rule: only then is there a kill. */
  const filtered = computed(() => shown.value.search !== '' || shown.value.rule !== '')
  /** The fetches so far: the newest one's answer is the page shown, as `pagedSlice`'s. */
  let fetches = 0

  /** The page of the states that the table asks for (`DataTable`'s `update:options`). */
  const states = pagedSlice<PfState>({
    loadFailed: msg('firewall.diagnostics.states.errors.load'),
    async fetch(query) {
      const call = ++fetches
      const filters = { search: search.value.trim(), rule: rule.value }
      const { rows, total } = StatesSchema.parse(
        await postJson('/diagnostics/firewall/query_states', {
          ...toSearchParams({ ...query, search: search.value }),
          ...(filters.rule ? { ruleid: filters.rule } : {}),
        })
      )
      if (call === fetches) shown.value = filters
      return { total, rows: rows.map(toState) }
    },
  })

  /** Drops one state; `running` is its id. */
  const removal = actionSlice<[state: PfState]>({
    failed: msg('firewall.diagnostics.states.errors.drop'),
    done: msg('firewall.diagnostics.states.notify.dropped', { count: 1 }),
    key: ({ id }) => id,
    async run({ id }) {
      try {
        await drop(id)
      } finally {
        await states.reload()
      }
    },
  })

  /** Drops the chosen states, one after another, as upstream's "delete selected". */
  const removeMany = actionSlice<[ids: string[]]>({
    failed: msg('firewall.diagnostics.states.errors.drop_selected'),
    done: (ids) => msg('firewall.diagnostics.states.notify.dropped', { count: ids.length }),
    async run(ids) {
      try {
        for (const id of ids) await drop(id)
      } finally {
        await states.reload()
      }
    },
  })

  /** How many states the last kill dropped, for its notification. */
  let killed = 0
  /** Drops every state the search and the rule of the page shown match. */
  const kill = actionSlice<[]>({
    failed: msg('firewall.diagnostics.states.errors.kill'),
    done: () => msg('firewall.diagnostics.states.notify.dropped', { count: killed }),
    async run() {
      try {
        const answer = KillStatesSchema.parse(
          await postJson('/diagnostics/firewall/kill_states', {
            filter: shown.value.search,
            ...(shown.value.rule ? { ruleid: shown.value.rule } : {}),
          })
        )
        if (answer.result !== 'ok') return []
        killed = answer.dropped_states ?? 0
      } finally {
        await states.reload()
      }
    },
  })

  const flushStates = actionSlice<[]>({
    failed: msg('firewall.diagnostics.states.errors.flush_states'),
    done: msg('firewall.diagnostics.states.notify.flushed_states'),
    run: async () => void (await postJson('/diagnostics/firewall/flush_states', {})),
  })
  const flushSources = actionSlice<[]>({
    failed: msg('firewall.diagnostics.states.errors.flush_sources'),
    done: msg('firewall.diagnostics.states.notify.flushed_sources'),
    run: async () => void (await postJson('/diagnostics/firewall/flush_sources', {})),
  })

  return { search, rule, filtered, states, removal, removeMany, kill, flushStates, flushSources }
})
