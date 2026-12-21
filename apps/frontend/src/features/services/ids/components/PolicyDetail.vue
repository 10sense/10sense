<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { policyModel } from '../models'
import { useIdsPoliciesStore } from '../stores/policies'
import PolicyContent from './PolicyContent.vue'

/** Drawer of a policy (dialogPolicy.xml); adds one without `id`. Its
 * description names it, so the card has no heading. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useIdsPoliciesStore()

const form = useModelForm({
  schema: policyModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.idsPolicies,
  idPrefix: 'ids-policy',
  textBase: 'services.intrusion_detection.policies',
})

/** The metadata the policy matches, one list per property. */
const content = computed(() => form.tags('content'))

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, form.saved?.description ?? ''))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="
      id
        ? t('services.intrusion_detection.policies.title_one')
        : t('services.intrusion_detection.policies.add')
    "
  >
    <FormCard>
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('description')" />
      <TextField
        v-bind="form.text('prio')"
        inputmode="numeric"
      />
      <TagSelectField v-bind="form.tags('rulesets')" />
      <MultiSelectField v-bind="form.multi('action')" />
      <SelectField v-bind="form.select('new_action')" />
      <PolicyContent
        :model-value="content.modelValue"
        :options="content.options ?? []"
        :error="content.error"
        @update:model-value="content['onUpdate:modelValue']"
      />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.intrusion_detection.policies.remove.title')"
      :message="t('services.intrusion_detection.policies.remove.message')"
      :label="t('services.intrusion_detection.policies.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
