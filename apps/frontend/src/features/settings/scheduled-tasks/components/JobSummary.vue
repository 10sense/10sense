<script setup lang="ts">
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { ModelForm } from '@/lib/modelSchema'
import type { jobModel } from '../models'
import InfoList from '../../components/common/InfoList.vue'
import Notice from '@/features/app/components/Notice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'

/** The cards of a job that another module created: its values as text. */
defineProps<{
  job: ModelForm<typeof jobModel>
  /** The command as the user knows it. */
  command: string
}>()

const text = useFieldText('settings.scheduled_tasks')
</script>

<template>
  <SettingsCard :title="$t('settings.scheduled_tasks.sections.job')">
    <template #notice>
      <Notice variant="secondary">
        {{ $t('settings.scheduled_tasks.read_only', { origin: job.origin }) }}
      </Notice>
    </template>
    <template #info>
      <InfoList
        :items="[
          [text.label('enabled'), job.enabled ? $t('common.yes') : $t('common.no')],
          [text.label('description'), job.description],
          [text.label('command'), command],
        ]"
      />
    </template>
  </SettingsCard>

  <SettingsCard :title="$t('settings.scheduled_tasks.sections.schedule')">
    <template #info>
      <InfoList
        class="schedule"
        :items="[
          [text.label('minutes'), job.minutes],
          [text.label('hours'), job.hours],
          [text.label('days'), job.days],
          [text.label('months'), job.months],
          [text.label('weekdays'), job.weekdays],
          [text.label('parameters'), job.parameters],
        ]"
      />
    </template>
  </SettingsCard>
</template>

<style scoped>
/* Each line of the parameters is one, with the spaces in it. */
.schedule {
  white-space: pre-wrap;
}
</style>
