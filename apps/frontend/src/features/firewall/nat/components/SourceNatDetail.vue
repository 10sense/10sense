<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { firewallPaths } from '../../paths'
import RuleAudit from '../../ruleList/RuleAudit.vue'
import SuggestField from '../../ruleList/SuggestField.vue'
import { ruleName } from '../../ruleList/ruleListSlices'
import { sourceNatModel } from '../models'
import { useSourceNatStore } from '../stores/sourceNat'

/** Drawer of a Source NAT rule (dialogSNatRule.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const store = useSourceNatStore()
const { editor, removal, networks, ports } = store
onMounted(() => {
  if (!networks.data) void networks.load()
  if (!ports.data) void ports.load()
})

const form = useModelForm({
  schema: sourceNatModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.natSourceNat,
  idPrefix: 'firewall-source-nat',
  textBase: 'firewall.nat.source_nat',
})

/** The rule as loaded or last saved. */
const name = computed(() =>
  form.saved
    ? ruleName({ description: form.saved.description, sequence: Number(form.saved.sequence) })
    : ''
)
const networkOptions = computed(() => networks.data ?? [])
const portOptions = computed(() => ports.data ?? [])

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('firewall.nat.source_nat.title_one') : t('firewall.nat.source_nat.new')"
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
      <SelectField v-bind="form.select('interface')" />
      <SelectField v-bind="form.select('ipprotocol')" />
      <SelectField v-bind="form.select('protocol')" />
    </FormCard>

    <FormCard :title="t('firewall.rule_list.sections.source')">
      <CheckField v-bind="form.check('source_not')" />
      <SuggestField
        v-bind="form.text('source_net')"
        :options="networkOptions"
      />
      <SuggestField
        v-bind="form.text('source_port')"
        :options="portOptions"
      />
    </FormCard>

    <FormCard :title="t('firewall.rule_list.sections.destination')">
      <CheckField v-bind="form.check('destination_not')" />
      <SuggestField
        v-bind="form.text('destination_net')"
        :options="networkOptions"
      />
      <SuggestField
        v-bind="form.text('destination_port')"
        :options="portOptions"
      />
    </FormCard>

    <FormCard :title="t('firewall.rule_list.sections.translation')">
      <SuggestField
        v-bind="form.text('target')"
        :options="networkOptions"
        :placeholder="t('firewall.nat.source_nat.interface_address')"
      />
      <SuggestField
        v-bind="form.text('target_port')"
        :options="portOptions"
      />
      <SelectField
        v-if="form.revealed('poolopts')"
        v-bind="form.select('poolopts')"
      />
      <TextField
        v-if="form.revealed('poolopts_sourcehashkey')"
        v-bind="form.text('poolopts_sourcehashkey')"
      />
      <CheckField v-bind="form.check('staticnatport')" />
      <CheckField v-bind="form.check('endpoint-independent')" />
    </FormCard>

    <FormCard :title="t('firewall.rule_list.sections.options')">
      <CheckField
        v-if="form.revealed('nonat')"
        v-bind="form.check('nonat')"
      />
      <CheckField v-bind="form.check('log')" />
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
