<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import ListField from '@/features/app/components/form/ListField.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedPanel from '@/features/app/components/form/AdvancedPanel.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { firewallPaths } from '../../paths'
import RuleAudit from '../../ruleList/RuleAudit.vue'
import SuggestField from '../../ruleList/SuggestField.vue'
import { ruleName } from '../../ruleList/ruleListSlices'
import { dnatModel } from '../models'
import { useDNatStore } from '../stores/dNat'

/** Drawer of a Destination NAT rule (dialogDNatRule.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const store = useDNatStore()
const { editor, removal, networks, ports } = store
onMounted(() => {
  if (!networks.data || networks.error) void networks.load()
  if (!ports.data || ports.error) void ports.load()
})

const form = useRecordForm({
  schema: dnatModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.natDNat,
  idPrefix: 'firewall-d-nat',
  textBase: 'firewall.nat.d_nat',
  name: ({ descr, sequence }) => ruleName({ description: descr, sequence: Number(sequence) }),
  removal,
  defaults: true,
  lookupError: () => networks.error ?? ports.error,
})

const networkOptions = computed(() => networks.data ?? [])
const portOptions = computed(() => ports.data ?? [])
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard :title="t('firewall.rule_list.sections.organization')">
      <CheckField v-bind="form.check('disabled')" />
      <TextField
        v-bind="form.text('sequence')"
        inputmode="numeric"
      />
      <ListField v-bind="form.multi('category')" />
      <TextField v-bind="form.text('descr')" />
    </SectionCard>

    <SectionCard :title="t('firewall.rule_list.sections.interface')">
      <InterfacesField v-bind="form.interfaces('interface')" />
      <SelectField v-bind="form.select('ipprotocol')" />
      <SelectField v-bind="form.select('protocol')" />
    </SectionCard>

    <SectionCard :title="t('firewall.rule_list.sections.source')">
      <CheckField v-bind="form.check('source.not')" />
      <SuggestField
        v-bind="form.text('source.network')"
        :options="networkOptions"
      />
      <SuggestField
        v-bind="form.text('source.port')"
        :options="portOptions"
      />
    </SectionCard>

    <SectionCard :title="t('firewall.rule_list.sections.destination')">
      <CheckField v-bind="form.check('destination.not')" />
      <SuggestField
        v-bind="form.text('destination.network')"
        :options="networkOptions"
      />
      <SuggestField
        v-bind="form.text('destination.port')"
        :options="portOptions"
      />
    </SectionCard>

    <SectionCard :title="t('firewall.rule_list.sections.translation')">
      <SuggestField
        v-bind="form.text('target')"
        :options="networkOptions"
      />
      <SuggestField
        v-bind="form.text('local-port')"
        :options="portOptions"
      />
      <SelectField v-bind="form.select('poolopts')" />
    </SectionCard>

    <SectionCard :title="t('firewall.rule_list.sections.options')">
      <CheckField v-bind="form.check('log')" />
      <SelectField v-bind="form.select('pass')" />
      <AdvancedPanel v-bind="form.panel('nordr', 'nosync', 'natreflection', 'tag', 'tagged')">
        <CheckField v-bind="form.check('nordr')" />
        <CheckField v-bind="form.check('nosync')" />
        <SelectField v-bind="form.select('natreflection')" />
        <TextField v-bind="form.text('tag')" />
        <TextField v-bind="form.text('tagged')" />
      </AdvancedPanel>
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
