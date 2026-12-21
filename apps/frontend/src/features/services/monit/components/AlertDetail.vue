<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { alertModel } from '../models'
import { useMonitAlertsStore } from '../stores/alerts'

/** Drawer of an alert (alerts.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useMonitAlertsStore()

const form = useModelForm({
  schema: alertModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.monitAlerts,
  idPrefix: 'monit-alert',
  textBase: 'services.monit.alerts',
})

/** The alert as loaded or last saved, by its recipient. */
const name = computed(() => form.saved?.recipient ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('services.monit.alerts.title_one') : t('services.monit.alerts.add')"
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('recipient')" />
      <TextField v-bind="form.text('description')" />
      <CheckField v-bind="form.check('noton')" />
      <TagSelectField v-bind="form.tags('events')" />
      <TextAreaField v-bind="form.text('format')" />
      <TextField
        v-bind="form.text('reminder')"
        inputmode="numeric"
      />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.monit.alerts.remove.title')"
      :message="t('services.monit.alerts.remove.message')"
      :label="t('services.monit.alerts.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
