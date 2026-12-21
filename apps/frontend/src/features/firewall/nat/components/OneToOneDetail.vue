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
import SuggestField from '../../ruleList/SuggestField.vue'
import RuleAudit from '../../ruleList/RuleAudit.vue'
import { ruleName } from '../../ruleList/ruleListSlices'
import { oneToOneModel } from '../models'
import { useOneToOneStore } from '../stores/oneToOne'

/** Drawer of a One-to-One NAT rule (dialogOneToOneRule.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const store = useOneToOneStore()
const { editor, removal, networks } = store
onMounted(() => {
  if (!networks.data) void networks.load()
})

const form = useModelForm({
  schema: oneToOneModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.natOneToOne,
  idPrefix: 'firewall-one-to-one',
  textBase: 'firewall.nat.one_to_one',
})

/** The rule as loaded or last saved. */
const name = computed(() =>
  form.saved
    ? ruleName({ description: form.saved.description, sequence: Number(form.saved.sequence) })
    : ''
)
const networkOptions = computed(() => networks.data ?? [])

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('firewall.nat.one_to_one.title_one') : t('firewall.nat.one_to_one.new')"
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
      <TextField v-bind="form.text('description')" />
    </FormCard>

    <FormCard :title="t('firewall.rule_list.sections.interface')">
      <SelectField v-bind="form.select('interface')" />
    </FormCard>

    <FormCard :title="t('firewall.rule_list.sections.mapping')">
      <SelectField v-bind="form.select('type')" />
      <TextField v-bind="form.text('external')" />
      <CheckField
        v-if="form.revealed('source_not')"
        v-bind="form.check('source_not')"
      />
      <SuggestField
        v-bind="form.text('source_net')"
        :options="networkOptions"
      />
    </FormCard>

    <FormCard :title="t('firewall.rule_list.sections.destination')">
      <CheckField
        v-if="form.revealed('destination_not')"
        v-bind="form.check('destination_not')"
      />
      <SuggestField
        v-bind="form.text('destination_net')"
        :options="networkOptions"
      />
    </FormCard>

    <FormCard :title="t('firewall.rule_list.sections.options')">
      <CheckField v-bind="form.check('log')" />
      <SelectField v-bind="form.select('natreflection')" />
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
