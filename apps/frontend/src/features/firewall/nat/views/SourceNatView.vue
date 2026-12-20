<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import type { DataColumn } from '@/features/app/components/table/useColumns'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { firewallPaths } from '../../paths'
import RuleList from '../../ruleList/RuleList.vue'
import { selectorText } from '../../ruleList/selectors'
import { shownValue, type Rule } from '../../ruleList/ruleListSlices'
import { useSourceNatStore } from '../stores/sourceNat'

/**
 * Source NAT (nat_rule.volt, `source_nat`): the mode, then the rules it puts
 * in force, in upstream's columns. Disabled, there are none; automatic, only
 * the firewall's own, read only.
 */
const store = useSourceNatStore()
const { mode } = store
const { t } = useTranslation()
const text = useFieldText('firewall.nat.source_nat.mode')
onMounted(() => {
  void mode.load()
  void store.networks.load()
  void store.ports.load()
})

const error = computed(() => mode.loadError ?? store.list.error)
const retry = () => Promise.all([mode.load(), store.list.load()])

const network = (rule: Rule, key: 'source' | 'destination' | 'target') =>
  selectorText(
    store.networks.data,
    rule.fields[key === 'target' ? key : `${key}_net`] ?? '',
    rule.fields[`${key}_not`] === '1'
  )
const port = (rule: Rule, key: string) => selectorText(store.ports.data, rule.fields[key] ?? '')
const { label } = useFieldText('firewall.nat.source_nat')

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
    key: 'source_net',
    title: t('firewall.nat.source_nat.columns.source'),
    value: (rule) => network(rule, 'source'),
    cellProps: { class: 'text-break' },
  },
  {
    key: 'source_port',
    title: t('firewall.nat.source_nat.columns.port'),
    value: (rule) => port(rule, 'source_port'),
  },
  {
    key: 'destination_net',
    title: t('firewall.nat.source_nat.columns.destination'),
    value: (rule) => network(rule, 'destination'),
    cellProps: { class: 'text-break' },
  },
  {
    key: 'destination_port',
    title: t('firewall.nat.source_nat.columns.port'),
    value: (rule) => port(rule, 'destination_port'),
  },
  {
    key: 'target',
    title: label('target'),
    // Upstream's word for the default: the address of the rule's interface.
    value: (rule) => network(rule, 'target') || t('firewall.nat.source_nat.interface_address'),
    cellProps: { class: 'text-break' },
  },
  { key: 'target_port', title: label('target_port'), value: (rule) => port(rule, 'target_port') },
  {
    key: 'staticnatport',
    title: label('staticnatport'),
    value: (rule) => (rule.fields.staticnatport === '1' ? t('common.yes') : t('common.no')),
    hidden: true,
  },
  {
    key: 'nonat',
    title: label('nonat'),
    value: (rule) => (rule.fields.nonat === '1' ? t('common.yes') : t('common.no')),
    hidden: true,
  },
  {
    key: 'poolopts',
    title: label('poolopts'),
    value: (rule) => shownValue(rule, 'poolopts'),
    hidden: true,
  },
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
    :error="error"
    :retry="retry"
  >
    <SettingsForm
      skeleton
      wide
      :form="mode"
      id-prefix="firewall-source-nat-mode"
      :field-label="text.label"
    >
      <template #default="{ form: values, options, errors }">
        <v-card
          :aria-label="$t('firewall.nat.source_nat.mode.title')"
          class="mb-5"
        >
          <v-card-item>
            <SelectField
              id="firewall-source-nat-mode-snat_mode"
              v-model="values.snat_mode"
              name="snat_mode"
              required
              :label="text.label('snat_mode')"
              :help="text.help('snat_mode')"
              :options="options"
              :error="errors.snat_mode"
            />
          </v-card-item>
        </v-card>
      </template>
    </SettingsForm>
    <v-alert
      v-if="store.listedMode === 'disabled'"
      color="info"
      role="note"
      class="mb-3"
    >
      {{ $t('firewall.nat.source_nat.disabled') }}
    </v-alert>
    <RuleList
      v-else-if="store.listedMode"
      :rules="store"
      :columns="columns"
      :list-path="firewallPaths.natSourceNat"
      name="firewall-source-nat"
      :readonly="store.listedMode === 'automatic'"
      :caption="$t('firewall.nat.source_nat.caption')"
      :empty="$t('firewall.nat.source_nat.empty')"
      :add="$t('firewall.nat.source_nat.add')"
    />
  </TabPage>
</template>
