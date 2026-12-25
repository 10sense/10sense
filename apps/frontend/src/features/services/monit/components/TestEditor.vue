<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { servicesPaths } from '../../paths'
import { testModel } from '../models'
import { useMonitTestsStore } from '../stores/tests'

/** Drawer of a test (tests.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useMonitTestsStore()

const form = useRecordForm({
  schema: testModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.monitTests,
  idPrefix: 'monit-test',
  textBase: 'services.monit.tests',
  name: (saved) => saved.name,
  removal,
  // The program to execute applies to the Execute action only.
  applies: { path: (draft) => draft.action === 'exec' },
})
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
      <RecordHeading
        v-if="form.name"
        :name="form.name"
      />
      <TextField v-bind="form.text('name')" />
      <TextField v-bind="form.text('condition')" />
      <SelectField v-bind="form.select('action')" />
      <TextField
        v-if="form.applies('path')"
        v-bind="form.text('path')"
      />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </FormDrawer>
</template>
