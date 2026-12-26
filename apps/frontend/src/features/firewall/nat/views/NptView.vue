<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import TabPage from '@/features/app/components/TabPage.vue'
import type { DataColumn } from '@/features/app/components/table/useColumns'
import { firewallPaths } from '../../paths'
import RuleList from '../../ruleList/RuleList.vue'
import { shownValue, type Rule } from '../../ruleList/ruleListSlices'
import { useNptStore } from '../stores/npt'

/** NPTv6 (nat_rule.volt, `npt`): upstream's columns. */
const store = useNptStore()
const { t } = useTranslation()

const columns = computed((): DataColumn<Rule>[] => [
  {
    key: 'sequence',
    title: t('firewall.rule_list.columns.sequence'),
    value: (rule) => rule.sequence,
    hidden: true,
  },
  {
    key: 'interface',
    title: t('firewall.nat.npt.fields.interface.label'),
    value: (rule) => shownValue(rule, 'interface'),
  },
  {
    key: 'source_net',
    title: t('firewall.nat.npt.fields.source_net.label'),
    value: (rule) => rule.fields.source_net ?? '',
    cellProps: { class: 'text-mono text-break' },
  },
  {
    key: 'destination_net',
    title: t('firewall.nat.npt.fields.destination_net.label'),
    value: (rule) => rule.fields.destination_net ?? '',
    cellProps: { class: 'text-mono text-break' },
  },
  {
    key: 'trackif',
    title: t('firewall.nat.npt.fields.trackif.label'),
    value: (rule) => shownValue(rule, 'trackif'),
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
      :list-path="firewallPaths.natNpt"
      name="firewall-npt"
      :caption="$t('firewall.nat.npt.caption')"
      :empty="$t('firewall.nat.npt.empty')"
      :add="$t('firewall.nat.npt.add')"
    />
  </TabPage>
</template>
