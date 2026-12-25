<script setup lang="ts">
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { ModelValuesOf } from '@/lib/model/schema'
import type { jobModel } from '../models'
import InfoList from '../../components/InfoList.vue'
import Notice from '@/features/app/components/Notice.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'

/** The cards of a job that another module created: its values as text. */
defineProps<{
  job: ModelValuesOf<typeof jobModel>
  /** The command as the user knows it. */
  command: string
}>()

const text = useFieldText('settings.scheduled_tasks')
</script>

<template>
  <SectionCard :title="$t('settings.scheduled_tasks.sections.job')">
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
  </SectionCard>

  <SectionCard :title="$t('settings.scheduled_tasks.sections.schedule')">
    <template #info>
      <InfoList
        class="text-pre-wrap"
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
  </SectionCard>
</template>
