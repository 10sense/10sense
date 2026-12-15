<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailForm from '@/features/app/components/DetailForm.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordDrawer } from '@/features/app/composables/useRecordDrawer'
import RemoveButton from '@/features/app/components/RemoveButton.vue'
import { settingsPaths } from '../../paths'
import { useJobsStore } from '../../stores/scheduled-tasks/jobs'
import ActionError from '@/features/app/components/ActionError.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import JobSummary from './JobSummary.vue'

/** Drawer for one job (upstream's dialogEdit.xml). Without `id` it creates one. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const text = useFieldText('settings.scheduled_tasks')
const { editor, removal } = useJobsStore()
const { draft, errors, save, closeAfter } = useRecordDrawer({
  editor,
  id: () => props.id,
  closeTo: settingsPaths.scheduledTasks,
})

/** The name as saved, not as edited. */
const name = computed(() => editor.detail?.form.description ?? '')
const title = computed(() =>
  props.id
    ? name.value || t('settings.scheduled_tasks.title_one')
    : t('settings.scheduled_tasks.add')
)

/** The commands to choose from, with the job's own if the firewall no longer has it. */
const commands = computed(() => {
  const { commands = [], missingCommand: command } = editor.detail ?? {}
  if (!command) return commands
  return [
    { value: command, label: t('settings.scheduled_tasks.command_missing', { command }) },
    ...commands,
  ]
})

const commandLabel = computed(() => {
  const saved = editor.detail?.form.command ?? ''
  return commands.value.find(({ value }) => value === saved)?.label ?? saved
})

function remove(id: string) {
  void closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <DetailForm
    :title="title"
    :close-to="settingsPaths.scheduledTasks"
    form-id="job-form"
    :editor="editor"
    :read-only="editor.detail?.isForeign"
    @submit="save"
  >
    <template #default="{ detail }">
      <JobSummary
        v-if="detail.isForeign"
        :job="detail.form"
        :origin="detail.origin"
        :command="commandLabel"
      />
      <!-- draft is null for a moment after the record has loaded. -->
      <template v-else-if="draft">
        <SettingsCard :title="$t('settings.scheduled_tasks.sections.job')">
          <CheckField
            id="job-enabled"
            v-model="draft.enabled"
            :label="text.label('enabled')"
            :help="text.help('enabled')"
            :error="errors.enabled"
          />
          <TextField
            id="job-description"
            v-model="draft.description"
            :label="text.label('description')"
            :help="text.help('description')"
            :error="errors.description"
          />
          <SelectField
            id="job-command"
            v-model="draft.command"
            :label="text.label('command')"
            :help="text.help('command')"
            :placeholder="text.placeholder('command')"
            :options="commands"
            :error="errors.command"
          />
        </SettingsCard>

        <SettingsCard :title="$t('settings.scheduled_tasks.sections.schedule')">
          <TextField
            id="job-minutes"
            v-model="draft.minutes"
            :label="text.label('minutes')"
            :help="text.help('minutes')"
            :error="errors.minutes"
          />
          <TextField
            id="job-hours"
            v-model="draft.hours"
            :label="text.label('hours')"
            :help="text.help('hours')"
            :error="errors.hours"
          />
          <TextField
            id="job-days"
            v-model="draft.days"
            :label="text.label('days')"
            :help="text.help('days')"
            :error="errors.days"
          />
          <TextField
            id="job-months"
            v-model="draft.months"
            :label="text.label('months')"
            :help="text.help('months')"
            :error="errors.months"
          />
          <TextField
            id="job-weekdays"
            v-model="draft.weekdays"
            :label="text.label('weekdays')"
            :help="text.help('weekdays')"
            :error="errors.weekdays"
          />
          <TextAreaField
            id="job-parameters"
            v-model="draft.parameters"
            :label="text.label('parameters')"
            :help="text.help('parameters')"
            :error="errors.parameters"
          />
        </SettingsCard>

        <SettingsCard
          v-if="id"
          :title="$t('common.remove')"
        >
          <template #notice>
            <ActionError :action="removal" />
          </template>
          <template #actions>
            <RemoveButton
              :title="$t('settings.scheduled_tasks.remove.title', { name })"
              :message="$t('settings.scheduled_tasks.remove.message')"
              :label="$t('settings.scheduled_tasks.remove.label')"
              @confirm="remove(id)"
            />
          </template>
        </SettingsCard>
      </template>
    </template>
  </DetailForm>
</template>
