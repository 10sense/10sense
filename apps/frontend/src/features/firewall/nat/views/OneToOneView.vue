<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import TabPage from '@/features/app/components/TabPage.vue'
import type { DataColumn } from '@/features/app/components/table/useColumns'
import { firewallPaths } from '../../paths'
import RuleList from '../../ruleList/RuleList.vue'
import { selectorText } from '../../ruleList/selectors'
import { shownValue, type Rule } from '../../ruleList/ruleListSlices'
import { useOneToOneStore } from '../stores/oneToOne'

/** One-to-One NAT (nat_rule.volt, `one_to_one`): upstream's columns. */
const store = useOneToOneStore()
const { t } = useTranslation()
onMounted(() => void store.networks.load())

const network = (rule: Rule, key: 'source' | 'destination') =>
  selectorText(
    store.networks.data,
    rule.fields[`${key}_net`] ?? '',
    rule.fields[`${key}_not`] === '1'
  )

const columns = computed((): DataColumn<Rule>[] => [
  {
    key: 'sequence',
    title: t('firewall.rule_list.columns.sequence'),
    value: (rule) => rule.sequence,
    hidden: true,
  },
  {
    key: 'interface',
    title: t('firewall.nat.one_to_one.fields.interface.label'),
    value: (rule) => shownValue(rule, 'interface'),
  },
  {
    key: 'type',
    title: t('firewall.nat.one_to_one.fields.type.label'),
    value: (rule) => shownValue(rule, 'type'),
  },
  {
    key: 'external',
    title: t('firewall.nat.one_to_one.fields.external.label'),
    value: (rule) => rule.fields.external ?? '',
    cellProps: { class: 'text-break' },
  },
  {
    key: 'source_net',
    title: t('firewall.nat.one_to_one.fields.source_net.label'),
    value: (rule) => network(rule, 'source'),
    cellProps: { class: 'text-break' },
  },
  {
    key: 'destination_net',
    title: t('firewall.nat.one_to_one.fields.destination_net.label'),
    value: (rule) => network(rule, 'destination'),
    cellProps: { class: 'text-break' },
  },
  {
    key: 'natreflection',
    title: t('firewall.nat.one_to_one.fields.natreflection.label'),
    value: (rule) => shownValue(rule, 'natreflection'),
    hidden: true,
  },
])
</script>

<template>
  <TabPage
    :error="store.list.error"
    :retry="store.list.load"
  >
    <RuleList
      :rules="store"
      :columns="columns"
      :list-path="firewallPaths.natOneToOne"
      name="firewall-one-to-one"
      :caption="$t('firewall.nat.one_to_one.caption')"
      :empty="$t('firewall.nat.one_to_one.empty')"
      :add="$t('firewall.nat.one_to_one.add')"
    />
  </TabPage>
</template>
