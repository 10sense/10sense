<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import InfoList from '../../components/InfoList.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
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
const store = useSyslogStatisticsStore()
const { list } = store

const object = computed(() => list.rows.find(({ id }) => id === props.id))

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
  <RecordDrawer
    :title="object?.source || $t('settings.logging.statistics.title_one')"
    :close-to="settingsPaths.loggingStatistics"
    :record="object"
    :loaded="store.isLoaded && !list.error"
    :failed="!!list.error"
    :denied="list.denied"
    :loading="list.loading"
  >
    <SectionCard :title="$t('settings.logging.statistics.sections.object')">
      <template #info>
        <InfoList :items="info" />
      </template>
    </SectionCard>
    <SectionCard :title="$t('settings.logging.statistics.sections.counters')">
      <template #info>
        <InfoList :items="counters" />
      </template>
    </SectionCard>
  </RecordDrawer>
</template>
