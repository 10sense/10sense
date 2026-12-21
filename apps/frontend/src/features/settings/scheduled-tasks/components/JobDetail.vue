<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { settingsPaths } from '../../paths'
import { jobModel } from '../models'
import { ownOrigin, useJobsStore } from '../stores/jobs'
import JobSummary from './JobSummary.vue'

/**
 * Drawer for one job (upstream's dialogEdit.xml). Without `id` it creates one.
 * The firewall checks it as it is edited.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useJobsStore()

const form = useModelForm({
  schema: jobModel,
  editor,
  id: () => props.id,
  closeTo: settingsPaths.scheduledTasks,
  idPrefix: 'job',
  textBase: 'settings.scheduled_tasks',
})

/** The name as saved, not as edited. */
const name = computed(() => form.saved?.description ?? '')
/** Another module created it: its values are text. */
const foreign = computed(() => !!form.saved && form.saved.origin !== ownOrigin)
const title = computed(() =>
  props.id
    ? name.value || t('settings.scheduled_tasks.title_one')
    : t('settings.scheduled_tasks.add')
)

/** The command as the user knows it. */
const commandLabel = computed(() => {
  const saved = form.saved?.command ?? ''
  return form.options('command').find(({ value }) => value === saved)?.label ?? saved
})

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="title"
    :read-only="foreign"
  >
    <JobSummary
      v-if="foreign && form.saved"
      :job="form.saved"
      :command="commandLabel"
    />
    <template v-else>
      <FormCard :title="$t('settings.scheduled_tasks.sections.job')">
        <CheckField v-bind="form.check('enabled')" />
        <TextField v-bind="form.text('description')" />
        <SelectField v-bind="form.select('command')" />
      </FormCard>

      <FormCard :title="$t('settings.scheduled_tasks.sections.schedule')">
        <TextField v-bind="form.text('minutes')" />
        <TextField v-bind="form.text('hours')" />
        <TextField v-bind="form.text('days')" />
        <TextField v-bind="form.text('months')" />
        <TextField v-bind="form.text('weekdays')" />
        <TextAreaField v-bind="form.text('parameters')" />
      </FormCard>

      <RecordRemoval
        v-if="id"
        :id="form.id('danger')"
        :action="removal"
        :title="$t('settings.scheduled_tasks.remove.title', { name })"
        :message="$t('settings.scheduled_tasks.remove.message')"
        :label="$t('settings.scheduled_tasks.remove.label')"
        @confirm="remove(id)"
      />
    </template>
  </EditorDrawer>
</template>
