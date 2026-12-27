<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import ListField from '@/features/app/components/form/ListField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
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
  if (!networks.data || networks.error) void networks.load()
})

const form = useRecordForm({
  schema: oneToOneModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.natOneToOne,
  idPrefix: 'firewall-one-to-one',
  textBase: 'firewall.nat.one_to_one',
  name: ({ description, sequence }) => ruleName({ description, sequence: Number(sequence) }),
  removal,
  lookupError: () => networks.error,
})

const networkOptions = computed(() => networks.data ?? [])
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard :title="t('firewall.rule_list.sections.organization')">
      <CheckField v-bind="form.check('enabled')" />
      <TextField
        v-bind="form.text('sequence')"
        inputmode="numeric"
      />
      <ListField v-bind="form.multi('categories')" />
      <TextField v-bind="form.text('description')" />
    </SectionCard>

    <SectionCard :title="t('firewall.rule_list.sections.interface')">
      <SelectField v-bind="form.select('interface')" />
    </SectionCard>

    <SectionCard :title="t('firewall.rule_list.sections.mapping')">
      <SelectField v-bind="form.select('type')" />
      <TextField v-bind="form.text('external')" />
      <CheckField v-bind="form.check('source_not')" />
      <SuggestField
        v-bind="form.text('source_net')"
        :options="networkOptions"
      />
    </SectionCard>

    <SectionCard :title="t('firewall.rule_list.sections.destination')">
      <CheckField v-bind="form.check('destination_not')" />
      <SuggestField
        v-bind="form.text('destination_net')"
        :options="networkOptions"
      />
    </SectionCard>

    <SectionCard :title="t('firewall.rule_list.sections.options')">
      <CheckField v-bind="form.check('log')" />
      <SelectField v-bind="form.select('natreflection')" />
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
