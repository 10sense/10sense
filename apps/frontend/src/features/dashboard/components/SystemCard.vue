<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useDashboardStore } from '../stores/dashboardStore'
import DashboardCard from './DashboardCard.vue'
import DetailList from '@/features/app/components/facts/DetailList.vue'
import DetailItem from '@/features/app/components/facts/DetailItem.vue'

const { system: data, systemError: error } = storeToRefs(useDashboardStore())
</script>

<template>
  <DashboardCard
    :title="$t('dashboard.system_information.title')"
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
  </DashboardCard>
</template>
