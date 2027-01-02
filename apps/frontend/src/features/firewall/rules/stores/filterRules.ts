import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useLocalStorage } from '@vueuse/core'
import { FirewallFilterRulesRuleItem } from '@shared/api/generated/rules/firewall'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { nodeOf, readModel, wireValue } from '@/lib/model/wire'
import { actionSlice, dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import type { Option } from '@shared/zod/common.dto'
import { InspectFlushSchema, RuleInterfaceListSchema } from '@shared/zod/firewall/rule.dto'
import { ruleListSlices } from '../../ruleList/ruleListSlices'
import { filterRulesSource } from '../../ruleList/sources'
import { filterModel } from '../models'
import type { BlankRule } from '../unusualSettings'

/**
 * The views of the rules in the URL (`/firewall/rules/<view>`): all rules, the
 * floating ones, or an interface's or group's key. Upstream's `__any` and
 * `__floating`: with a hyphen, which no interface or group name has.
 */
export const allRules = 'all-rules'
export const floatingRules = 'floating-rules'

/** A view of the rules, as the selector offers it, and what kind it is. */
export interface RuleView extends Option {
  kind: 'floating' | 'group' | 'interface' | 'any'
}

/** Upstream's views, by its own value; the rest are interface and group keys. */
const viewValue: Record<string, string> = { __any: allRules, __floating: floatingRules }
const viewKind: Record<string, RuleView['kind']> = {
  floating: 'floating',
  groups: 'group',
  interfaces: 'interface',
  any: 'any',
}

/**
 * The filter rules (FilterController): the rules of one view at a time, as the
 * firewall filters them (`interface`: a rule on several interfaces, or
 * inverted, is floating; a group's rules come with its members'). In inspect
 * mode they come with their statistics (`show_all`).
 */
export const useFilterRulesStore = defineStore('firewall/rules/filterRules', () => {
  /** The view listed (`allRules`, `floatingRules`, or an interface or group). */
  const view = ref(allRules)
  /** The view a new rule is added from, whose interface or group it starts on. */
  const newRuleView = ref(allRules)
  /** Inspect mode, as upstream remembers it. */
  const inspect = useLocalStorage('10sense.firewall.rules.inspect', false)

  const fields = schemaFields(filterModel)
  const rules = ruleListSlices({
    endpoint: 'filter',
    path: 'rules.rule',
    fields,
    rules: FirewallFilterRulesRuleItem,
    apply: filterRulesSource,
    exportName: 'filter.csv',
    query: () => ({
      // All rules: no interface at all. Floating: an empty one.
      ...(view.value !== allRules && {
        interface: view.value === floatingRules ? '' : view.value,
      }),
      ...(inspect.value && { show_all: 1 }),
    }),
    // A rule for the interface or group of the view it was added in can be saved
    // as it opens. The other views are never among the options (see `allRules`).
    seed: (form, options) =>
      options.interface?.some(({ value }) => value === newRuleView.value)
        ? { ...form, interface: [newRuleView.value] }
        : undefined,
  })

  /** The views to choose from, in upstream's order: floating, groups, interfaces, all. */
  const views = dataSlice<RuleView[]>({
    loadFailed: msg('firewall.rules.errors.views'),
    async fetch() {
      const list = RuleInterfaceListSchema.parse(
        await getJson('/firewall/filter/get_interface_list')
      )
      return Object.entries(viewKind).flatMap(([group, kind]) =>
        (list[group]?.items ?? []).map(({ value, label }) => ({
          value: viewValue[value] ?? value,
          label,
          kind,
        }))
      )
    },
  })

  /** A new rule as the firewall gives it: what makes a rule unusual is told by its defaults. */
  const blank = dataSlice<BlankRule>({
    loadFailed: msg('firewall.rules.errors.defaults'),
    async fetch() {
      const { values } = readModel(
        nodeOf(await getJson('/firewall/filter/get_rule'), 'rule'),
        fields
      )
      return Object.fromEntries(
        fields.flatMap((field) => {
          const value = values[field.key]
          return value === undefined ? [] : [[field.key, wireValue(value, field)]]
        })
      )
    },
  })

  /** Recounts the statistics (they are cached), and lists the rules again. */
  const refreshStats = actionSlice<[]>({
    failed: msg('firewall.rules.errors.stats'),
    async run() {
      try {
        InspectFlushSchema.parse(await postJson('/firewall/filter/flush_inspect_cache'))
      } finally {
        await rules.list.load()
      }
    },
  })

  return { ...rules, view, newRuleView, inspect, views, blank, refreshStats }
})
