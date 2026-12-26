<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import InfoList from '../../components/InfoList.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import { settingsPaths } from '../../paths'
import { useProcessesStore } from '../stores/processes'

/**
 * Drawer for one thread; `id` is its thread id. It reads the list, so it follows
 * a refresh, and says so when the thread has ended and is no longer in it.
 * Nothing in it can be edited.
 */
const props = defineProps<{ id: string }>()

const { t } = useTranslation()
const store = useProcessesStore()
const { list } = store

const thread = computed(() => list.rows.find(({ id }) => id === props.id))

const title = computed(() => {
  const row = thread.value
  if (!row) return t('settings.activity.processes.title_fallback', { id: props.id })
  if (!row.command) return t('settings.activity.processes.title_fallback', { id: row.id })
  return row.pid
    ? t('settings.activity.processes.title_with_pid', { command: row.command, pid: row.pid })
    : row.command
})

const info = computed((): [label: string, value: string][] =>
  thread.value
    ? [
        [t('settings.activity.processes.fields.command.label'), thread.value.command],
        [t('settings.activity.processes.fields.pid.label'), thread.value.pid],
        [t('settings.activity.processes.fields.thread_id.label'), thread.value.id],
        [t('settings.activity.processes.fields.user.label'), thread.value.user],
        [t('settings.activity.processes.fields.cpu.label'), thread.value.cpu],
        [t('settings.activity.processes.fields.core.label'), thread.value.core],
        [t('settings.activity.processes.fields.time.label'), thread.value.time],
        [t('settings.activity.processes.fields.state.label'), thread.value.state],
        [t('settings.activity.processes.fields.priority.label'), thread.value.priority],
        [t('settings.activity.processes.fields.nice.label'), thread.value.nice],
        [t('settings.activity.processes.fields.size.label'), thread.value.size],
        [t('settings.activity.processes.fields.resident.label'), thread.value.resident],
      ]
    : []
)
</script>

<template>
  <RecordDrawer
    :title="title"
    :close-to="settingsPaths.activityProcesses"
    :record="thread"
    :loaded="store.isLoaded && !list.error"
    :failed="!!list.error"
    :denied="list.denied"
    :loading="list.loading"
  >
    <SectionCard :title="$t('settings.activity.processes.sections.thread')">
      <template #info>
        <InfoList :items="info" />
      </template>
    </SectionCard>
  </RecordDrawer>
</template>
