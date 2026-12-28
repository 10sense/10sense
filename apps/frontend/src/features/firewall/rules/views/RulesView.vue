<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { mdiEye, mdiRefresh } from '@mdi/js'
import ActionError from '@/features/app/components/ActionError.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import type { DataColumn } from '@/features/app/components/table/useColumns'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { formatBytes, formatNumber } from '@/lib/format'
import type { Option } from '@shared/zod/common.dto'
import { rulesPath } from '../../paths'
import RuleList from '../../ruleList/RuleList.vue'
import { bucketOf } from '../../ruleList/ruleGroups'
import { selectorText } from '../../ruleList/selectors'
import { shownValue, type Rule } from '../../ruleList/ruleListSlices'
import RuleIcons from '../components/RuleIcons.vue'
import { allRules, useFilterRulesStore, type RuleView } from '../stores/filterRules'

/**
 * The filter rules (filter_rule.volt): those of the view in the URL (all, the
 * floating ones, an interface's or a group's), with upstream's columns, and in
 * inspect mode their statistics. Upstream's "Lookup rule reference" (to the
 * legacy page a generated rule comes from), "View log entries", the link to a
 * rule's states and copying a rule are left out: those pages are not here yet.
 */
const store = useFilterRulesStore()
const route = useRoute()
const router = useRouter()
const { t } = useTranslation()
const { label } = useFieldText('firewall.rules')

const view = computed(() =>
  typeof route.params.view === 'string' && route.params.view ? route.params.view : allRules
)
// Before the list loads (RuleList, on mount): it lists the view.
store.view = view.value
watch(view, (value) => {
  store.view = value
  void store.list.load()
})
onMounted(() => {
  void store.views.load()
  void store.networks.load()
  void store.ports.load()
})

/** The views to choose from; one the firewall does not list (any more) as its key, of no known kind. */
const viewOptions = computed((): (Option & Partial<RuleView>)[] => {
  const views = store.views.data ?? []
  return views.some(({ value }) => value === view.value)
    ? views
    : [...views, { value: view.value, label: view.value }]
})
const current = computed(() => viewOptions.value.find(({ value }) => value === view.value))
const choose = (value: string) => void router.replace(rulesPath(value))

/**
 * Upstream's warning: an interface or group with no rules of its own blocks
 * what comes in, but for the generated, group and floating rules. Not known
 * while the views did not load.
 */
const unruled = computed(() => {
  if (store.views.error) return false
  const kind = current.value?.kind
  if (kind !== 'interface' && kind !== 'group') return false
  if (store.list.loading || store.list.error || !store.list.rows) return false
  return !store.list.rows.some((rule) => bucketOf(rule.rank) === kind)
})

function toggleInspect() {
  store.inspect = !store.inspect
  void store.list.load()
}

/** Upstream's `any`: unset, any or both shows as `*`. */
const anyValue = (rule: Rule, key: string) => {
  const value = rule.fields[key] ?? ''
  return ['', 'any', 'None', 'inet46'].includes(value) ? '*' : shownValue(rule, key)
}
/** Upstream's `interfaces`: `*` for none, `!` before an inverted one. */
const interfaces = (rule: Rule, key: string, invert: string) => {
  const names = shownValue(rule, key)
  if (names === '') return '*'
  return names.includes(',')
    ? names.split(',').join(', ')
    : `${rule.fields[invert] === '1' ? '! ' : ''}${names}`
}
/** Upstream's `alias`: each network by its label, `!` before an inverted one. */
const networks = (rule: Rule, key: 'source' | 'destination') => {
  const value = rule.fields[`${key}_net`] ?? ''
  const not = rule.fields[`${key}_not`] === '1' ? '! ' : ''
  if (value === '' || value === 'any') return `${not}*`
  return (
    not +
    value
      .split(',')
      .map((item) => selectorText(store.networks.data, item))
      .join(', ')
  )
}
const port = (rule: Rule, key: string) => {
  const value = rule.fields[key] ?? ''
  return value === '' || value === 'any' ? '*' : selectorText(store.ports.data, value)
}
const yesNo = (value: string | undefined) => (value === '1' ? t('common.yes') : t('common.no'))

/** Upstream's columns it hides at first, in its order: shown as listed. */
const hiddenKeys = [
  'nosync',
  'allowopts',
  'icmptype',
  'icmp6type',
  'tcpflags1',
  'tcpflags2',
  'tcpflags_any',
  'sched',
  'divert-to',
  'statetype',
  'state-policy',
  'nopfsync',
  'statetimeout',
  'udp-first',
  'udp-single',
  'udp-multiple',
  'adaptivestart',
  'adaptiveend',
  'max',
  'max-src-nodes',
  'max-src-states',
  'max-src-conn',
  'max-src-conn-rate',
  'max-src-conn-rates',
  'overload',
  'max-pkt-rate-number',
  'max-pkt-rate-seconds',
  'shaper1',
  'shaper2',
  'disablereplyto',
  'replyto',
  'prio',
  'set-prio',
  'set-prio-low',
  'tos',
  'tag',
  'tagged',
] as const
const booleans: readonly string[] = [
  'nosync',
  'allowopts',
  'tcpflags_any',
  'nopfsync',
  'disablereplyto',
]

const columns = computed((): DataColumn<Rule>[] => [
  {
    key: 'sequence',
    title: t('firewall.rule_list.columns.sequence'),
    value: (rule) => rule.sequence,
    hidden: true,
  },
  { key: 'icons', title: t('firewall.rules.columns.icons'), value: () => '' },
  {
    key: 'interface',
    title: label('interface'),
    value: (rule) => interfaces(rule, 'interface', 'interfacenot'),
    cellProps: { class: 'text-break' },
  },
  {
    key: 'received-on',
    title: label('received-on'),
    value: (rule) => interfaces(rule, 'received-on', 'received-on-not'),
    cellProps: { class: 'text-break' },
  },
  { key: 'ipprotocol', title: label('ipprotocol'), value: (rule) => anyValue(rule, 'ipprotocol') },
  { key: 'protocol', title: label('protocol'), value: (rule) => anyValue(rule, 'protocol') },
  {
    key: 'source_net',
    title: label('source_net'),
    value: (rule) => networks(rule, 'source'),
    cellProps: { class: 'text-break' },
  },
  {
    key: 'source_port',
    title: t('firewall.rules.columns.port'),
    value: (rule) => port(rule, 'source_port'),
  },
  {
    key: 'destination_net',
    title: label('destination_net'),
    value: (rule) => networks(rule, 'destination'),
    cellProps: { class: 'text-break' },
  },
  {
    key: 'destination_port',
    title: t('firewall.rules.columns.port'),
    value: (rule) => port(rule, 'destination_port'),
  },
  { key: 'gateway', title: label('gateway'), value: (rule) => anyValue(rule, 'gateway') },
  ...hiddenKeys.map(
    (key): DataColumn<Rule> => ({
      key,
      title: label(key),
      value: (rule) => (booleans.includes(key) ? yesNo(rule.fields[key]) : shownValue(rule, key)),
      hidden: true,
    })
  ),
  ...(store.inspect
    ? [
        {
          key: 'statistics',
          title: t('firewall.rules.columns.statistics'),
          value: () => '',
        },
      ]
    : []),
])

/** A rule's statistics, those not zero, with their full counts in their titles. */
const statistics = (rule: Rule) =>
  rule.stats
    ? (
        [
          ['states', formatNumber(rule.stats.states), rule.stats.states],
          ['evaluations', formatNumber(rule.stats.evaluations), rule.stats.evaluations],
          ['packets', formatNumber(rule.stats.packets), rule.stats.packets],
          ['bytes', formatBytes(rule.stats.bytes), rule.stats.bytes],
        ] as const
      )
        .filter(([, , count]) => count > 0)
        .map(([key, shown, count]) => ({
          key,
          text: t(`firewall.rules.statistics.${key}`, { count, shown }),
        }))
    : []
</script>

<template>
  <TabPage>
    <ActionError :action="store.refreshStats" />
    <v-alert
      v-if="unruled"
      color="info"
      role="note"
      class="mb-3"
    >
      {{ $t('firewall.rules.unruled', { name: current?.label ?? view }) }}
    </v-alert>
    <RuleList
      :rules="store"
      :columns="columns"
      :list-path="rulesPath(view)"
      name="firewall-rules"
      :caption="$t('firewall.rules.caption')"
      :empty="$t('firewall.rules.empty')"
      :add="$t('firewall.rules.add')"
      @refresh="store.views.load()"
    >
      <template #filters>
        <LoadErrorNotice :error="store.views.error">
          <label
            for="firewall-rules-view"
            class="d-sr-only"
            >{{ $t('firewall.rules.view') }}</label
          >
          <OptionSelect
            id="firewall-rules-view"
            :model-value="view"
            :options="viewOptions"
            small
            @update:model-value="choose"
          />
        </LoadErrorNotice>
      </template>
      <template #toggles>
        <v-btn
          :prepend-icon="mdiEye"
          :active="store.inspect"
          :aria-pressed="store.inspect ? 'true' : 'false'"
          variant="text"
          @click="toggleInspect"
        >
          {{ $t('firewall.rules.inspect') }}
        </v-btn>
        <v-btn
          v-if="store.inspect"
          :prepend-icon="mdiRefresh"
          :loading="store.refreshStats.busy"
          variant="text"
          @click="store.refreshStats.run()"
        >
          {{ $t('firewall.rules.refresh_stats') }}
        </v-btn>
      </template>
      <template #item.icons="{ item }">
        <RuleIcons :rule="item" />
      </template>
      <template #item.statistics="{ item }">
        <span class="d-inline-flex flex-wrap ga-2">
          <span
            v-for="stat in statistics(item)"
            :key="stat.key"
            class="text-no-wrap"
            >{{ stat.text }}</span
          >
        </span>
      </template>
    </RuleList>
  </TabPage>
</template>
