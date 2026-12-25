<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { userRuleModel } from '../models'
import { useIdsUserRulesStore } from '../stores/userRules'

/** Drawer of a user defined rule (dialogUserDefined.xml); adds one without `id`.
 * Its description names it, so the card has no heading. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useIdsUserRulesStore()

const form = useModelForm({
  schema: userRuleModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.idsUserRules,
  idPrefix: 'ids-user-rule',
  textBase: 'services.intrusion_detection.user_rules',
  name: (saved) => saved.description,
  removal,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('description')" />
      <TextField v-bind="form.text('source')" />
      <TextField v-bind="form.text('destination')" />
      <TextField v-bind="form.text('fingerprint')" />
      <SelectField v-bind="form.select('action')" />
      <CheckField v-bind="form.check('bypass')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
