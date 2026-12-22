<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { systemLoader } from './data'
import { settingsPaths } from '@/features/settings/paths'
import { useDashboardStore } from '../stores/dashboardStore'

defineProps<WidgetProps>()

const { t } = useTranslation()
const store = useDashboardStore()
// Name and versions are fetched again only after the Refresh button.
let seen = store.reloads
const { data, error } = useWidgetPoll(systemLoader(() => seen !== (seen = store.reloads)))

/** The facts after the versions and updates, each under its label. */
const times = computed(() => {
  const time = data.value?.time
  if (!time) return []
  return [
    [t('dashboard.system_information.fields.uptime.label'), time.uptime],
    [t('dashboard.system_information.fields.load_average.label'), time.loadavg],
    [t('dashboard.system_information.fields.current_time.label'), time.datetime],
    [t('dashboard.system_information.fields.last_config_change.label'), time.config],
  ] as const
})
</script>

<template>
  <WidgetFrame
    :error="error"
    :loaded="data !== null"
  >
    <v-list
      v-if="data"
      bg-color="transparent"
      :lines="false"
      class="py-0"
    >
      <v-list-subheader class="text-medium-emphasis px-0 text-label-medium">
        {{ $t('dashboard.system_information.fields.name.label') }}
      </v-list-subheader>
      <v-list-item class="px-0 text-high-emphasis">{{ data.information.name }}</v-list-item>

      <v-list-subheader class="px-0 text-medium-emphasis text-label-medium">
        {{ $t('dashboard.system_information.fields.versions.label') }}
      </v-list-subheader>
      <v-list-item
        v-for="version in data.information.versions"
        :key="version"
        class="text-high-emphasis py-0 px-0"
        tag="div"
      >
        {{ version }}
      </v-list-item>

      <template v-if="data.information.updates">
        <v-list-subheader class="px-0 text-medium-emphasis text-label-medium">
          {{ $t('dashboard.system_information.fields.updates.label') }}
        </v-list-subheader>
        <v-list-item
          :to="settingsPaths.updatesStatus"
          class="text-high-emphasis py-0 px-0"
          tag="div"
        >
          {{ data.information.updates }}
        </v-list-item>
      </template>

      <template
        v-for="[label, value] in times"
        :key="label"
      >
        <v-list-subheader class="px-0 text-medium-emphasis text-label-medium">
          {{ label }}
        </v-list-subheader>
        <v-list-item class="px-0 text-high-emphasis">{{ value }}</v-list-item>
      </template>
    </v-list>
  </WidgetFrame>
</template>
