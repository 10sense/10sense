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
      class="row mb-0"
    >
      <dt class="col-sm-5">{{ $t('dashboard.system_information.fields.name.label') }}</dt>
      <dd class="col-sm-7">{{ data.information.name }}</dd>

      <dt class="col-sm-5">{{ $t('dashboard.system_information.fields.versions.label') }}</dt>
      <dd class="col-sm-7">
        <ul class="list-unstyled mb-0">
          <li
            v-for="version in data.information.versions"
            :key="version"
          >
            {{ version }}
          </li>
        </ul>
      </dd>

      <dt class="col-sm-5">{{ $t('dashboard.system_information.fields.uptime.label') }}</dt>
      <dd class="col-sm-7">{{ data.time.uptime }}</dd>

      <dt class="col-sm-5">{{ $t('dashboard.system_information.fields.load_average.label') }}</dt>
      <dd class="col-sm-7">{{ data.time.loadavg }}</dd>

      <dt class="col-sm-5">{{ $t('dashboard.system_information.fields.current_time.label') }}</dt>
      <dd class="col-sm-7">{{ data.time.datetime }}</dd>

      <dt class="col-sm-5">
        {{ $t('dashboard.system_information.fields.last_config_change.label') }}
      </dt>
      <dd class="col-sm-7">{{ data.time.config }}</dd>
    </dl>
  </DashboardCard>
</template>
