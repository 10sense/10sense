<script setup lang="ts">
import { computed } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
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

const { editor, removal } = useIdsPoliciesStore()

const form = useModelForm({
  schema: policyModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.idsPolicies,
  idPrefix: 'ids-policy',
  textBase: 'services.intrusion_detection.policies',
  name: (saved) => saved.description,
  removal,
})

/** The metadata the policy matches, one list per property. */
const content = computed(() => form.tags('content'))
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('description')" />
      <TextField v-bind="form.text('prio')" />
      <TagSelectField v-bind="form.tags('rulesets')" />
      <MultiSelectField v-bind="form.multi('action')" />
      <SelectField v-bind="form.select('new_action')" />
      <PolicyContent
        :model-value="content.modelValue"
        :options="content.options ?? []"
        :error="content.error"
        @update:model-value="content['onUpdate:modelValue']"
      />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
