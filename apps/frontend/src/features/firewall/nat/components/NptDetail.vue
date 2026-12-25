<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { firewallPaths } from '../../paths'
import RuleAudit from '../../ruleList/RuleAudit.vue'
import { ruleName } from '../../ruleList/ruleListSlices'
import { nptModel } from '../models'
import { useNptStore } from '../stores/npt'

/** Drawer of an NPTv6 rule (dialogNptRule.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useNptStore()

const form = useModelForm({
  schema: nptModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.natNpt,
  idPrefix: 'firewall-npt',
  textBase: 'firewall.nat.npt',
  name: ({ description, sequence }) => ruleName({ description, sequence: Number(sequence) }),
  removal,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard :title="t('firewall.rule_list.sections.organization')">
      <CheckField v-bind="form.check('enabled')" />
      <TextField
        v-bind="form.text('sequence')"
        inputmode="numeric"
      />
      <TagSelectField v-bind="form.multi('categories')" />
      <TextField v-bind="form.text('description')" />
    </SectionCard>

    <SectionCard :title="t('firewall.rule_list.sections.interface')">
      <SelectField v-bind="form.select('interface')" />
    </SectionCard>

    <SectionCard :title="t('firewall.rule_list.sections.mapping')">
      <TextField v-bind="form.text('source_net')" />
      <TextField v-bind="form.text('destination_net')" />
      <SelectField v-bind="form.select('trackif')" />
    </SectionCard>

    <SectionCard :title="t('firewall.rule_list.sections.options')">
      <CheckField v-bind="form.check('log')" />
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
  </EditorDrawer>
</template>
