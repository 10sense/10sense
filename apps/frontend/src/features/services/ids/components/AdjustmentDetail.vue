<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { adjustmentModel } from '../models'
import { useIdsAdjustmentsStore } from '../stores/adjustments'

/** Drawer of a rule adjustment (dialogPolicyRule.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useIdsAdjustmentsStore()

const form = useModelForm({
  schema: adjustmentModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.idsAdjustments,
  idPrefix: 'ids-adjustment',
  textBase: 'services.intrusion_detection.adjustments',
  name: (saved) => saved.sid,
  removal,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <RecordHeading
        v-if="form.name"
        :name="form.name"
      />
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('sid')" />
      <SelectField v-bind="form.select('action')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
