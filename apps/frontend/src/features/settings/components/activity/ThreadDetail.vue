<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import { useMessage } from '@/lib/useMessage'
import { msg } from '@shared/i18n/message'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import InfoList from '../common/InfoList.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { settingsPaths } from '../../paths'
import { useProcessesStore } from '../../stores/activity/processes'

/**
 * Drawer for one thread; `id` is its thread id. It reads the list, so it follows
 * a refresh, and says so when the thread has ended and is no longer in it.
 * Nothing in it can be edited.
 */
const props = defineProps<{ id: string }>()

const { t } = useTranslation()
const { render } = useMessage()
const store = useProcessesStore()
const { list } = store

const thread = computed(() => list.rows.find(({ id }) => id === props.id))

const state = computed(() => {
  if (thread.value) return undefined
  if (list.loading || (!store.isLoaded && !list.error)) return { state: 'loading' as const }
  // The page behind says that the list did not load.
  if (list.error) return undefined
  return { state: 'empty' as const, message: render(msg('settings.common.drawer.not_found')) }
})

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
  <DetailDrawer
    :title="title"
    :close-to="settingsPaths.activityProcesses"
  >
    <StateNotice v-bind="state" />
    <SettingsCard
      v-if="thread"
      :title="$t('settings.activity.processes.sections.thread')"
    >
      <template #info>
        <InfoList :items="info" />
      </template>
    </SettingsCard>
    <template #footer="{ close }">
      <DrawerFooter @close="close" />
    </template>
  </DetailDrawer>
</template>
