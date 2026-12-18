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
    <v-row
      v-if="data"
      tag="dl"
      dense
      class="mb-0"
    >
      <v-col
        tag="dt"
        cols="5"
        class="font-weight-bold"
        >{{ $t('dashboard.system_information.fields.name.label') }}</v-col
      >
      <v-col
        tag="dd"
        cols="7"
        >{{ data.information.name }}</v-col
      >

      <v-col
        tag="dt"
        cols="5"
        class="font-weight-bold"
      >
        {{ $t('dashboard.system_information.fields.versions.label') }}
      </v-col>
      <v-col
        tag="dd"
        cols="7"
      >
        <ul class="list-none mb-0">
          <li
            v-for="version in data.information.versions"
            :key="version"
          >
            {{ version }}
          </li>
        </ul>
      </v-col>

      <v-col
        tag="dt"
        cols="5"
        class="font-weight-bold"
        >{{ $t('dashboard.system_information.fields.uptime.label') }}</v-col
      >
      <v-col
        tag="dd"
        cols="7"
        >{{ data.time.uptime }}</v-col
      >

      <v-col
        tag="dt"
        cols="5"
        class="font-weight-bold"
      >
        {{ $t('dashboard.system_information.fields.load_average.label') }}
      </v-col>
      <v-col
        tag="dd"
        cols="7"
        >{{ data.time.loadavg }}</v-col
      >

      <v-col
        tag="dt"
        cols="5"
        class="font-weight-bold"
      >
        {{ $t('dashboard.system_information.fields.current_time.label') }}
      </v-col>
      <v-col
        tag="dd"
        cols="7"
        >{{ data.time.datetime }}</v-col
      >

      <v-col
        tag="dt"
        cols="5"
        class="font-weight-bold"
      >
        {{ $t('dashboard.system_information.fields.last_config_change.label') }}
      </v-col>
      <v-col
        tag="dd"
        cols="7"
        >{{ data.time.config }}</v-col
      >
    </v-row>
  </DashboardCard>
</template>
