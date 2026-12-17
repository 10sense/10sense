<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import { formatList, formatNumber } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import { msg } from '@shared/i18n/message'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import InfoList from '../common/InfoList.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { settingsPaths } from '../../paths'
import { useMemoryStore } from '../../stores/activity/memory'
import { memoryText } from './formatMemory'

/**
 * Drawer for one malloc type; `id` is the row's id (its name, see the store). It
 * reads the list, so it follows a refresh, and says so when the type is gone.
 * Nothing in it can be edited.
 */
const props = defineProps<{ id: string }>()

const { t } = useTranslation()
const { render } = useMessage()
const store = useMemoryStore()
const { list } = store

const type = computed(() => list.rows.find(({ id }) => id === props.id))

const state = computed(() => {
  if (type.value) return undefined
  if (list.loading || (!store.isLoaded && !list.error)) return { state: 'loading' as const }
  // The page behind says that the list did not load.
  if (list.error) return undefined
  return { state: 'empty' as const, message: render(msg('settings.common.drawer.not_found')) }
})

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
  <DetailDrawer
    :title="title"
    :close-to="settingsPaths.activityStatistics"
  >
    <StateNotice v-bind="state" />
    <SettingsCard
      v-if="type"
      :title="$t('settings.activity.statistics.sections.type')"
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
