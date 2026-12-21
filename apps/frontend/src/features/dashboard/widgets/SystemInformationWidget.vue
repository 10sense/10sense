<script setup lang="ts">
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { systemLoader } from './data'
import DetailList from '@/features/app/components/facts/DetailList.vue'
import DetailItem from '@/features/app/components/facts/DetailItem.vue'
import { settingsPaths } from '@/features/settings/paths'
import { useDashboardStore } from '../stores/dashboardStore'

defineProps<WidgetProps>()

const store = useDashboardStore()
// Name and versions are fetched again only after the Refresh button.
let seen = store.reloads
const { data, error } = useWidgetPoll(systemLoader(() => seen !== (seen = store.reloads)))
</script>

<template>
  <WidgetFrame
    :error="error"
    :loaded="data !== null"
  >
    <DetailList
      v-if="data"
      :gap="[24, 8]"
    >
      <DetailItem :label="$t('dashboard.system_information.fields.name.label')">{{
        data.information.name
      }}</DetailItem>

      <DetailItem :label="$t('dashboard.system_information.fields.versions.label')">
        <ul class="list-none mb-0">
          <li
            v-for="version in data.information.versions"
            :key="version"
          >
            {{ version }}
          </li>
        </ul>
      </DetailItem>

      <DetailItem
        v-if="data.information.updates"
        :label="$t('dashboard.system_information.fields.updates.label')"
      >
        <RouterLink :to="settingsPaths.updatesStatus">{{ data.information.updates }}</RouterLink>
      </DetailItem>

      <DetailItem :label="$t('dashboard.system_information.fields.uptime.label')">{{
        data.time.uptime
      }}</DetailItem>

      <DetailItem :label="$t('dashboard.system_information.fields.load_average.label')">{{
        data.time.loadavg
      }}</DetailItem>

      <DetailItem :label="$t('dashboard.system_information.fields.current_time.label')">{{
        data.time.datetime
      }}</DetailItem>

      <DetailItem :label="$t('dashboard.system_information.fields.last_config_change.label')">{{
        data.time.config
      }}</DetailItem>
    </DetailList>
  </WidgetFrame>
</template>
