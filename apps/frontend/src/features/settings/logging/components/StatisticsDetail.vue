<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import { useMessage } from '@/lib/useMessage'
import { msg } from '@shared/i18n/message'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import InfoList from '../../components/common/InfoList.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { settingsPaths } from '../../paths'
import { useSyslogStatisticsStore } from '../stores/statistics'
import { formatCounter } from './formatCounter'

/**
 * Drawer for one statistics object; `id` is its key (see the store). It reads the
 * list, so it follows a refresh, and says so when the object is no longer in it.
 * Nothing in it can be edited.
 */
const props = defineProps<{ id: string }>()

const { t } = useTranslation()
const { render } = useMessage()
const store = useSyslogStatisticsStore()
const { list } = store

const object = computed(() => list.rows.find(({ id }) => id === props.id))

const state = computed(() => {
  if (object.value) return undefined
  if (list.loading || (!store.isLoaded && !list.error)) return { state: 'loading' as const }
  // The page behind says that the list did not load.
  if (list.error) return undefined
  return { state: 'empty' as const, message: render(msg('settings.common.drawer.not_found')) }
})

const info = computed((): [label: string, value: string][] =>
  object.value
    ? [
        [t('settings.logging.statistics.fields.source.label'), object.value.source],
        [t('settings.logging.statistics.fields.type.label'), object.value.type],
        [t('settings.logging.statistics.fields.source_id.label'), object.value.sourceId],
        [t('settings.logging.statistics.fields.instance.label'), object.value.instance],
        [t('settings.logging.statistics.fields.state.label'), object.value.state],
        ...(object.value.description
          ? ([
              [t('settings.logging.statistics.fields.description.label'), object.value.description],
            ] as [string, string][])
          : []),
      ]
    : []
)

/** Names are the firewall's own and are not translated. */
const counters = computed((): [label: string, value: string][] =>
  (object.value?.counters ?? []).map(({ name, value }) => [name, formatCounter(value)])
)
</script>

<template>
  <DetailDrawer
    :title="object?.source || $t('settings.logging.statistics.title_one')"
    :close-to="settingsPaths.loggingStatistics"
  >
    <StateNotice v-bind="state" />
    <template v-if="object">
      <SettingsCard :title="$t('settings.logging.statistics.sections.object')">
        <template #info>
          <InfoList :items="info" />
        </template>
      </SettingsCard>
      <SettingsCard :title="$t('settings.logging.statistics.sections.counters')">
        <template #info>
          <InfoList :items="counters" />
        </template>
      </SettingsCard>
    </template>
    <template #footer="{ close }">
      <DrawerFooter @close="close" />
    </template>
  </DetailDrawer>
</template>
