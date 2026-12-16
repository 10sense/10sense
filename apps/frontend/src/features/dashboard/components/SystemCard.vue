<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useDashboardStore } from '../stores/dashboardStore'
import DashboardCard from './DashboardCard.vue'

const { system: data, systemError: error } = storeToRefs(useDashboardStore())
</script>

<template>
  <DashboardCard
    :title="$t('dashboard.system_information.title')"
    :error="error"
    :loaded="data !== null"
  >
    <dl
      v-if="data"
      class="dl-grid gr-2 gc-6"
    >
      <dt class="font-weight-bold">{{ $t('dashboard.system_information.fields.name.label') }}</dt>
      <dd>{{ data.information.name }}</dd>

      <dt class="font-weight-bold">
        {{ $t('dashboard.system_information.fields.versions.label') }}
      </dt>
      <dd>
        <ul class="list-none mb-0">
          <li
            v-for="version in data.information.versions"
            :key="version"
          >
            {{ version }}
          </li>
        </ul>
      </dd>

      <dt class="font-weight-bold">{{ $t('dashboard.system_information.fields.uptime.label') }}</dt>
      <dd>{{ data.time.uptime }}</dd>

      <dt class="font-weight-bold">
        {{ $t('dashboard.system_information.fields.load_average.label') }}
      </dt>
      <dd>{{ data.time.loadavg }}</dd>

      <dt class="font-weight-bold">
        {{ $t('dashboard.system_information.fields.current_time.label') }}
      </dt>
      <dd>{{ data.time.datetime }}</dd>

      <dt class="font-weight-bold">
        {{ $t('dashboard.system_information.fields.last_config_change.label') }}
      </dt>
      <dd>{{ data.time.config }}</dd>
    </dl>
  </DashboardCard>
</template>
