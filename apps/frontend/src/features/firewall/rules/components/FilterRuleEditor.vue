<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import ListField from '@/features/app/components/form/ListField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedPanel from '@/features/app/components/form/AdvancedPanel.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { rulesPath } from '../../paths'
import RuleAudit from '../../ruleList/RuleAudit.vue'
import SuggestField from '../../ruleList/SuggestField.vue'
import { ruleName } from '../../ruleList/ruleListSlices'
import { filterModel } from '../models'
import { allRules, useFilterRulesStore } from '../stores/filterRules'

/**
 * Drawer of a filter rule (dialogFilterRule.xml), its sections upstream's;
 * adds one without `id`, on the interface or group of the view it is added
 * from, as upstream's. The ICMP types show for their protocol only; the
 * source and destination can be several networks.
 */
const props = defineProps<{
  id?: string
  /** Where it closes to: by default the Rules view it is open over. */
  closeTo?: string
}>()

const { t } = useTranslation()
const route = useRoute()
const store = useFilterRulesStore()
const { editor, removal, networks, ports } = store
onMounted(() => {
  if (!networks.data || networks.error) void networks.load()
  if (!ports.data || ports.error) void ports.load()
})

const view = computed(() =>
  typeof route.params.view === 'string' && route.params.view ? route.params.view : allRules
)
const closeTo = computed(() => props.closeTo ?? rulesPath(view.value))

// Before the form below loads a new rule, which starts on the view's interface or group.
watch(view, (value) => (store.newRuleView = value), { immediate: true })

const form = useRecordForm({
  schema: filterModel,
  editor,
  id: () => props.id,
  closeTo: closeTo.value,
  idPrefix: 'firewall-rule',
  textBase: 'firewall.rules',
  name: ({ description, sequence }) => ruleName({ description, sequence: Number(sequence) }),
  removal,
  defaults: true,
  lookupError: () => networks.error ?? ports.error,
  applies: {
    icmptype: (draft) => draft.protocol === 'ICMP',
    icmp6type: (draft) => draft.protocol === 'IPV6-ICMP',
  },
})

const networkOptions = computed(() => networks.data ?? [])
const portOptions = computed(() => ports.data ?? [])

const stateTimeouts = [
  'statetimeout',
  'udp-first',
  'udp-single',
  'udp-multiple',
  'adaptivestart',
  'adaptiveend',
] as const
const stateLimits = [
  'max',
  'max-src-nodes',
  'max-src-states',
  'max-src-conn',
  'max-src-conn-rate',
  'max-src-conn-rates',
] as const
const priorities = ['prio', 'set-prio', 'set-prio-low', 'tos'] as const
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard :title="t('firewall.rule_list.sections.organization')">
      <CheckField v-bind="form.check('enabled')" />
      <ListField v-bind="form.multi('categories')" />
      <TextField v-bind="form.text('description')" />
      <!-- Not in a panel: a stored rule's sequence always differs from a new one's. -->
      <TextField
        v-bind="form.text('sequence')"
        inputmode="numeric"
      />
      <CheckField v-bind="form.check('nosync')" />
    </SectionCard>

    <SectionCard :title="t('firewall.rule_list.sections.interface')">
      <CheckField v-bind="form.check('interfacenot')" />
      <InterfacesField v-bind="form.interfaces('interface')" />
      <CheckField v-bind="form.check('received-on-not')" />
      <InterfacesField v-bind="form.interfaces('received-on')" />
    </SectionCard>

    <SectionCard :title="t('firewall.rules.sections.filter')">
      <CheckField v-bind="form.check('quick')" />
      <SelectField v-bind="form.select('action')" />
      <SelectField v-bind="form.select('direction')" />
      <SelectField v-bind="form.select('ipprotocol')" />
      <SelectField v-bind="form.select('protocol')" />
      <ListField
        v-if="form.applies('icmptype')"
        v-bind="form.multi('icmptype')"
      />
      <ListField
        v-if="form.applies('icmp6type')"
        v-bind="form.multi('icmp6type')"
      />
      <CheckField v-bind="form.check('source_not')" />
      <SuggestField
        v-bind="form.text('source_net')"
        :options="networkOptions"
        multiple
      />
      <SuggestField
        v-bind="form.text('source_port')"
        :options="portOptions"
      />
      <CheckField v-bind="form.check('destination_not')" />
      <SuggestField
        v-bind="form.text('destination_net')"
        :options="networkOptions"
        multiple
      />
      <SuggestField
        v-bind="form.text('destination_port')"
        :options="portOptions"
      />
      <CheckField v-bind="form.check('log')" />
      <AdvancedPanel
        v-bind="
          form.panel('allowopts', 'tcpflags1', 'tcpflags2', 'tcpflags_any', 'sched', 'divert-to')
        "
      >
        <CheckField v-bind="form.check('allowopts')" />
        <ListField v-bind="form.multi('tcpflags1')" />
        <ListField v-bind="form.multi('tcpflags2')" />
        <CheckField v-bind="form.check('tcpflags_any')" />
        <SelectField v-bind="form.select('sched')" />
        <SelectField v-bind="form.select('divert-to')" />
      </AdvancedPanel>
    </SectionCard>

    <SectionCard :title="t('firewall.rules.sections.stateful')">
      <SelectField v-bind="form.select('statetype')" />
      <AdvancedPanel v-bind="form.panel('state-policy', 'nopfsync')">
        <SelectField v-bind="form.select('state-policy')" />
        <CheckField v-bind="form.check('nopfsync')" />
      </AdvancedPanel>
      <AdvancedPanel
        v-bind="form.panel(...stateTimeouts)"
        :title="t('firewall.rules.sections.state_timeouts')"
      >
        <TextField
          v-for="key in stateTimeouts"
          :key="key"
          v-bind="form.text(key)"
        />
      </AdvancedPanel>
      <AdvancedPanel
        v-bind="form.panel(...stateLimits, 'overload')"
        :title="t('firewall.rules.sections.state_limits')"
      >
        <TextField
          v-for="key in stateLimits"
          :key="key"
          v-bind="form.text(key)"
        />
        <SelectField v-bind="form.select('overload')" />
      </AdvancedPanel>
    </SectionCard>

    <SectionCard
      collapsible
      v-bind="form.panel('max-pkt-rate-number', 'max-pkt-rate-seconds')"
      :title="t('firewall.rules.sections.rate_limiting')"
    >
      <TextField v-bind="form.text('max-pkt-rate-number')" />
      <TextField v-bind="form.text('max-pkt-rate-seconds')" />
    </SectionCard>

    <SectionCard
      collapsible
      v-bind="form.panel('shaper1', 'shaper2')"
      :title="t('firewall.rules.sections.traffic_shaping')"
    >
      <SelectField v-bind="form.select('shaper1')" />
      <SelectField v-bind="form.select('shaper2')" />
    </SectionCard>

    <SectionCard :title="t('firewall.rules.sections.source_routing')">
      <SelectField v-bind="form.select('gateway')" />
      <AdvancedPanel v-bind="form.panel('disablereplyto', 'replyto')">
        <CheckField v-bind="form.check('disablereplyto')" />
        <SelectField v-bind="form.select('replyto')" />
      </AdvancedPanel>
    </SectionCard>

    <SectionCard
      collapsible
      v-bind="form.panel(...priorities)"
      :title="t('firewall.rules.sections.priority')"
    >
      <SelectField
        v-for="key in priorities"
        :key="key"
        v-bind="form.select(key)"
      />
    </SectionCard>

    <SectionCard
      collapsible
      v-bind="form.panel('tag', 'tagged')"
      :title="t('firewall.rules.sections.tagging')"
    >
      <TextField v-bind="form.text('tag')" />
      <TextField v-bind="form.text('tagged')" />
    </SectionCard>

    <RuleAudit
      :record="form.saved"
      :note="form.text('audit.userdata.note')"
    />

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
      :title="t('firewall.rule_list.remove.title')"
      :message="t('firewall.rule_list.remove.message')"
      :label="t('firewall.rule_list.remove.label')"
    />
  </FormDrawer>
</template>
