<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { alertModel } from '../models'
import { useMonitAlertsStore } from '../stores/alerts'

/** Drawer of an alert (alerts.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useMonitAlertsStore()

const form = useModelForm({
  schema: alertModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.monitAlerts,
  idPrefix: 'monit-alert',
  textBase: 'services.monit.alerts',
  name: (saved) => saved.recipient,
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
      <TextField v-bind="form.text('recipient')" />
      <TextField v-bind="form.text('description')" />
      <CheckField v-bind="form.check('noton')" />
      <TagSelectField v-bind="form.tags('events')" />
      <TextAreaField v-bind="form.text('format')" />
      <TextField v-bind="form.text('reminder')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
