<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import { formatList, formatNumber } from '@/lib/format'
import InfoList from '../../components/InfoList.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import { settingsPaths } from '../../paths'
import { useMemoryStore } from '../stores/memory'
import { memoryText } from './formatMemory'

/**
 * Drawer for one malloc type; `id` is the row's id (its name, see the store). It
 * reads the list, so it follows a refresh, and says so when the type is gone.
 * Nothing in it can be edited.
 */
const props = defineProps<{ id: string }>()

const { t } = useTranslation()
const store = useMemoryStore()
const { list } = store

const type = computed(() => list.rows.find(({ id }) => id === props.id))

const title = computed(() => {
  const row = type.value
  if (!row) return props.id
  return row.name || t('settings.activity.statistics.title_unnamed')
})

const info = computed((): [label: string, value: string][] =>
  type.value
    ? [
        [t('settings.activity.statistics.fields.type.label'), type.value.name],
        [t('settings.activity.statistics.fields.in_use.label'), memoryText(type.value.inUse)],
        [
          t('settings.activity.statistics.fields.memory_use.label'),
          memoryText(type.value.memoryUse, 'bytes'),
        ],
        [t('settings.activity.statistics.fields.requests.label'), memoryText(type.value.requests)],
        [
          t('settings.activity.statistics.fields.sizes.label'),
          formatList(type.value.sizes.map(formatNumber)),
        ],
      ]
    : []
)
</script>

<template>
  <RecordDrawer
    :title="title"
    :close-to="settingsPaths.activityStatistics"
    :record="type"
    :loaded="store.isLoaded && !list.error"
    :failed="!!list.error"
    :denied="list.denied"
    :loading="list.loading"
  >
    <SectionCard :title="$t('settings.activity.statistics.sections.type')">
      <template #info>
        <InfoList :items="info" />
      </template>
    </SectionCard>
  </RecordDrawer>
</template>
