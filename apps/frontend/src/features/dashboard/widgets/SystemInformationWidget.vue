<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useResource } from '../composables/useResource'
import { useWidgetTick } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { loadSystemTime } from './data'
import { settingsPaths } from '@/features/settings/paths'
import { useDashboardStore } from '../stores/dashboardStore'
import { useSystemInformationStore } from '@/store/systemInformation'

defineProps<WidgetProps>()

const { t } = useTranslation()
const dashboard = useDashboardStore()
const system = useSystemInformationStore()
const { information } = system
const { data: time, error: timeError, refresh: refreshTime } = useResource(loadSystemTime)

// The time on every tick; name and versions only while there is no current
// answer (`ensure`), and after the Refresh button.
let seen = dashboard.reloads
useWidgetTick(async () => {
  const again = seen !== dashboard.reloads
  seen = dashboard.reloads
  await Promise.all([refreshTime(), again ? system.refresh() : system.ensure()])
  return !timeError.value && !information.error
})

/** The facts after the versions and updates, each under its label. */
const times = computed(() => {
  if (!time.value) return []
  const { uptime, loadavg, datetime, config } = time.value
  return [
    [t('dashboard.system_information.fields.uptime.label'), uptime],
    [t('dashboard.system_information.fields.load_average.label'), loadavg],
    [t('dashboard.system_information.fields.current_time.label'), datetime],
    [t('dashboard.system_information.fields.last_config_change.label'), config],
  ] as const
})
</script>

<template>
  <WidgetFrame
    :error="information.error ?? timeError"
    :loaded="information.data !== null && time !== null"
  >
    <v-list
      v-if="information.data"
      bg-color="transparent"
      :lines="false"
      class="py-0"
    >
      <v-list-subheader class="text-medium-emphasis px-0 text-label-medium">
        {{ $t('dashboard.system_information.fields.name.label') }}
      </v-list-subheader>
      <v-list-item class="px-0 text-high-emphasis">{{ information.data.name }}</v-list-item>

      <v-list-subheader class="px-0 text-medium-emphasis text-label-medium">
        {{ $t('dashboard.system_information.fields.versions.label') }}
      </v-list-subheader>
      <v-list-item
        v-for="version in information.data.versions"
        :key="version"
        class="text-high-emphasis py-0 px-0"
        tag="div"
      >
        {{ version }}
      </v-list-item>

      <template v-if="information.data.updates">
        <v-list-subheader class="px-0 text-medium-emphasis text-label-medium">
          {{ $t('dashboard.system_information.fields.updates.label') }}
        </v-list-subheader>
        <v-list-item
          :to="settingsPaths.updatesStatus"
          class="text-high-emphasis py-0 px-0"
          tag="div"
        >
          {{ information.data.updates }}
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
