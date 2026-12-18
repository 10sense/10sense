<script setup lang="ts">
import { severityColor } from '@/features/app/components/table/status'
import { storeToRefs } from 'pinia'
import { useDashboardStore } from '../stores/dashboardStore'
import DashboardCard from './DashboardCard.vue'

const { gateways: data, gatewaysError: error } = storeToRefs(useDashboardStore())
</script>

<template>
  <DashboardCard
    :title="$t('dashboard.gateways.title')"
    :error="error"
    :loaded="data !== null"
  >
    <p
      v-if="data?.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.gateways.empty') }}
    </p>
    <v-table
      v-else
      class="mb-0"
    >
      <thead>
        <tr>
          <th scope="col">{{ $t('dashboard.gateways.columns.gateway') }}</th>
          <th scope="col">{{ $t('dashboard.gateways.columns.status') }}</th>
          <th scope="col">{{ $t('dashboard.gateways.columns.rtt') }}</th>
          <th scope="col">{{ $t('dashboard.gateways.columns.rttd') }}</th>
          <th scope="col">{{ $t('dashboard.gateways.columns.loss') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="gateway in data"
          :key="gateway.id"
        >
          <td role="rowheader">
            {{ gateway.name }}
            <span v-if="gateway.active">{{ $t('dashboard.gateways.active') }}</span>
            <small class="d-block font-weight-regular text-medium-emphasis">
              {{ gateway.interfaceName }} {{ gateway.address }}
            </small>
          </td>
          <td>
            <v-status-chip :color="severityColor(gateway.severity)">{{
              gateway.status
            }}</v-status-chip>
          </td>
          <td>{{ gateway.rtt ?? $t('dashboard.gateways.not_available') }}</td>
          <td>{{ gateway.rttd ?? $t('dashboard.gateways.not_available') }}</td>
          <td>{{ gateway.loss ?? $t('dashboard.gateways.not_available') }}</td>
        </tr>
      </tbody>
    </v-table>
  </DashboardCard>
</template>
