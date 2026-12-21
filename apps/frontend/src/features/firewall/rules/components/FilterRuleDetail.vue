<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import FormGroup from '@/features/app/components/record/FormGroup.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { rulesPath } from '../../paths'
import RuleAudit from '../../ruleList/RuleAudit.vue'
import SuggestField from '../../ruleList/SuggestField.vue'
import { ruleName } from '../../ruleList/ruleListSlices'
import { filterModel } from '../models'
import { allRules, floatingRules, useFilterRulesStore } from '../stores/filterRules'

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
  if (!networks.data) void networks.load()
  if (!ports.data) void ports.load()
})

const view = computed(() =>
  typeof route.params.view === 'string' && route.params.view ? route.params.view : allRules
)
const closeTo = computed(() => props.closeTo ?? rulesPath(view.value))

const form = useModelForm({
  schema: filterModel,
  editor,
  id: () => props.id,
  closeTo: closeTo.value,
  idPrefix: 'firewall-rule',
  textBase: 'firewall.rules',
  applies: {
    icmptype: (draft) => draft.protocol === 'ICMP',
    icmp6type: (draft) => draft.protocol === 'IPV6-ICMP',
  },
})

/** A new rule is on the view's interface or group, if it is one. */
watch(
  () => form.draft !== null,
  (loaded) => {
    if (!loaded || props.id || view.value === allRules || view.value === floatingRules) return
    if (form.options('interface').some(({ value }) => value === view.value)) {
      form.set('interface', [view.value])
    }
  },
  { immediate: true }
)

/** The rule as loaded or last saved. */
const name = computed(() =>
  form.saved
    ? ruleName({ description: form.saved.description, sequence: Number(form.saved.sequence) })
    : ''
)
const networkOptions = computed(() => networks.data ?? [])
const portOptions = computed(() => ports.data ?? [])

/** A section of only advanced fields shows when one of them does. */
const anyRevealed = (...keys: Parameters<typeof form.revealed>[0][]) =>
  keys.some((key) => form.revealed(key))

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('firewall.rules.title_one') : t('firewall.rules.new')"
  >
    <FormCard :title="t('firewall.rule_list.sections.organization')">
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <CheckField v-bind="form.check('enabled')" />
      <TextField
        v-if="form.revealed('sequence')"
        v-bind="form.text('sequence')"
        inputmode="numeric"
      />
      <TagSelectField v-bind="form.multi('categories')" />
      <CheckField
        v-if="form.revealed('nosync')"
        v-bind="form.check('nosync')"
      />
      <TextField v-bind="form.text('description')" />
    </FormCard>

    <FormCard :title="t('firewall.rule_list.sections.interface')">
      <CheckField
        v-if="form.revealed('interfacenot')"
        v-bind="form.check('interfacenot')"
      />
      <InterfacesField v-bind="form.interfaces('interface')" />
      <CheckField
        v-if="form.revealed('received-on-not')"
        v-bind="form.check('received-on-not')"
      />
      <InterfacesField v-bind="form.interfaces('received-on')" />
    </FormCard>

    <FormCard :title="t('firewall.rules.sections.filter')">
      <CheckField v-bind="form.check('quick')" />
      <SelectField v-bind="form.select('action')" />
      <CheckField
        v-if="form.revealed('allowopts')"
        v-bind="form.check('allowopts')"
      />
      <SelectField v-bind="form.select('direction')" />
      <SelectField v-bind="form.select('ipprotocol')" />
      <SelectField v-bind="form.select('protocol')" />
      <TagSelectField
        v-if="form.applies('icmptype')"
        v-bind="form.multi('icmptype')"
      />
      <TagSelectField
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
      <TagSelectField
        v-if="form.revealed('tcpflags1')"
        v-bind="form.multi('tcpflags1')"
      />
      <TagSelectField
        v-if="form.revealed('tcpflags2')"
        v-bind="form.multi('tcpflags2')"
      />
      <CheckField
        v-if="form.revealed('tcpflags_any')"
        v-bind="form.check('tcpflags_any')"
      />
      <SelectField
        v-if="form.revealed('sched')"
        v-bind="form.select('sched')"
      />
      <SelectField
        v-if="form.revealed('divert-to')"
        v-bind="form.select('divert-to')"
      />
    </FormCard>

    <FormCard :title="t('firewall.rules.sections.stateful')">
      <SelectField v-bind="form.select('statetype')" />
      <SelectField
        v-if="form.revealed('state-policy')"
        v-bind="form.select('state-policy')"
      />
      <CheckField
        v-if="form.revealed('nopfsync')"
        v-bind="form.check('nopfsync')"
      />
      <template
        v-if="
          anyRevealed(
            'statetimeout',
            'udp-first',
            'udp-single',
            'udp-multiple',
            'adaptivestart',
            'adaptiveend'
          )
        "
      >
        <FormGroup :title="t('firewall.rules.sections.state_timeouts')">
          <template
            v-for="key in [
              'statetimeout',
              'udp-first',
              'udp-single',
              'udp-multiple',
              'adaptivestart',
              'adaptiveend',
            ] as const"
            :key="key"
          >
            <TextField
              v-if="form.revealed(key)"
              v-bind="form.text(key)"
              inputmode="numeric"
            />
          </template>
        </FormGroup>
      </template>
      <template
        v-if="
          anyRevealed(
            'max',
            'max-src-nodes',
            'max-src-states',
            'max-src-conn',
            'max-src-conn-rate',
            'max-src-conn-rates',
            'overload'
          )
        "
      >
        <FormGroup :title="t('firewall.rules.sections.state_limits')">
          <template
            v-for="key in [
              'max',
              'max-src-nodes',
              'max-src-states',
              'max-src-conn',
              'max-src-conn-rate',
              'max-src-conn-rates',
            ] as const"
            :key="key"
          >
            <TextField
              v-if="form.revealed(key)"
              v-bind="form.text(key)"
              inputmode="numeric"
            />
          </template>
          <SelectField
            v-if="form.revealed('overload')"
            v-bind="form.select('overload')"
          />
        </FormGroup>
      </template>
    </FormCard>

    <FormCard
      v-if="anyRevealed('max-pkt-rate-number', 'max-pkt-rate-seconds')"
      :title="t('firewall.rules.sections.rate_limiting')"
    >
      <TextField
        v-if="form.revealed('max-pkt-rate-number')"
        v-bind="form.text('max-pkt-rate-number')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('max-pkt-rate-seconds')"
        v-bind="form.text('max-pkt-rate-seconds')"
        inputmode="numeric"
      />
    </FormCard>

    <FormCard
      v-if="anyRevealed('shaper1', 'shaper2')"
      :title="t('firewall.rules.sections.traffic_shaping')"
    >
      <SelectField
        v-if="form.revealed('shaper1')"
        v-bind="form.select('shaper1')"
      />
      <SelectField
        v-if="form.revealed('shaper2')"
        v-bind="form.select('shaper2')"
      />
    </FormCard>

    <FormCard :title="t('firewall.rules.sections.source_routing')">
      <SelectField v-bind="form.select('gateway')" />
      <CheckField
        v-if="form.revealed('disablereplyto')"
        v-bind="form.check('disablereplyto')"
      />
      <SelectField
        v-if="form.revealed('replyto')"
        v-bind="form.select('replyto')"
      />
    </FormCard>

    <FormCard
      v-if="anyRevealed('prio', 'set-prio', 'set-prio-low', 'tos')"
      :title="t('firewall.rules.sections.priority')"
    >
      <template
        v-for="key in ['prio', 'set-prio', 'set-prio-low', 'tos'] as const"
        :key="key"
      >
        <SelectField
          v-if="form.revealed(key)"
          v-bind="form.select(key)"
        />
      </template>
    </FormCard>

    <FormCard
      v-if="anyRevealed('tag', 'tagged')"
      :title="t('firewall.rules.sections.tagging')"
    >
      <TextField
        v-if="form.revealed('tag')"
        v-bind="form.text('tag')"
      />
      <TextField
        v-if="form.revealed('tagged')"
        v-bind="form.text('tagged')"
      />
    </FormCard>

    <RuleAudit
      :record="form.saved"
      :note="form.text('audit.userdata.note')"
    />

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('firewall.rule_list.remove.title')"
      :message="t('firewall.rule_list.remove.message')"
      :label="t('firewall.rule_list.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
