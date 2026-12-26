<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import TabPage from '@/features/app/components/TabPage.vue'
import type { DataColumn } from '@/features/app/components/table/useColumns'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { firewallPaths } from '../../paths'
import RuleList from '../../ruleList/RuleList.vue'
import { selectorText } from '../../ruleList/selectors'
import { shownValue, type Rule } from '../../ruleList/ruleListSlices'
import { useDNatStore } from '../stores/dNat'

/** Destination NAT (nat_rule.volt, `d_nat`): upstream's columns. */
const store = useDNatStore()
const { t } = useTranslation()
const { label } = useFieldText('firewall.nat.d_nat')
onMounted(() => {
  void store.networks.load()
  void store.ports.load()
})

const network = (rule: Rule, key: 'source' | 'destination') =>
  selectorText(
    store.networks.data,
    rule.fields[`${key}.network`] ?? '',
    rule.fields[`${key}.not`] === '1'
  )
const port = (rule: Rule, key: string) => selectorText(store.ports.data, rule.fields[key] ?? '')
const yesNo = (value: string | undefined) => (value === '1' ? t('common.yes') : t('common.no'))

const columns = computed((): DataColumn<Rule>[] => [
  {
    key: 'sequence',
    title: t('firewall.rule_list.columns.sequence'),
    value: (rule) => rule.sequence,
    hidden: true,
  },
  { key: 'interface', title: label('interface'), value: (rule) => shownValue(rule, 'interface') },
  {
    key: 'ipprotocol',
    title: label('ipprotocol'),
    value: (rule) => shownValue(rule, 'ipprotocol'),
  },
  { key: 'protocol', title: label('protocol'), value: (rule) => shownValue(rule, 'protocol') },
  {
    key: 'source.network',
    title: t('firewall.nat.d_nat.columns.source'),
    value: (rule) => network(rule, 'source'),
    cellProps: { class: 'text-break' },
  },
  {
    key: 'source.port',
    title: t('firewall.nat.d_nat.columns.port'),
    value: (rule) => port(rule, 'source.port'),
  },
  {
    key: 'destination.network',
    title: t('firewall.nat.d_nat.columns.destination'),
    value: (rule) => network(rule, 'destination'),
    cellProps: { class: 'text-break' },
  },
  {
    key: 'destination.port',
    title: t('firewall.nat.d_nat.columns.port'),
    value: (rule) => port(rule, 'destination.port'),
  },
  {
    key: 'target',
    title: label('target'),
    value: (rule) => selectorText(store.networks.data, rule.fields.target ?? ''),
    cellProps: { class: 'text-break' },
  },
  {
    key: 'local-port',
    title: label('local-port'),
    // Upstream shows the destination port where the rule keeps it.
    value: (rule) => port(rule, rule.fields['local-port'] ? 'local-port' : 'destination.port'),
  },
  { key: 'nordr', title: label('nordr'), value: (rule) => yesNo(rule.fields.nordr), hidden: true },
  { key: 'pass', title: label('pass'), value: (rule) => shownValue(rule, 'pass'), hidden: true },
  { key: 'tag', title: label('tag'), value: (rule) => rule.fields.tag ?? '', hidden: true },
  {
    key: 'tagged',
    title: label('tagged'),
    value: (rule) => rule.fields.tagged ?? '',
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
      :list-path="firewallPaths.natDNat"
      name="firewall-d-nat"
      :caption="$t('firewall.nat.d_nat.caption')"
      :empty="$t('firewall.nat.d_nat.empty')"
      :add="$t('firewall.nat.d_nat.add')"
    />
  </TabPage>
</template>
