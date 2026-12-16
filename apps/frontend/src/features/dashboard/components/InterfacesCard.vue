<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { BBadge } from 'bootstrap-vue-next'
import { useDashboardStore } from '../stores/dashboardStore'
import DashboardCard from './DashboardCard.vue'

const { interfaces: data, interfacesError: error } = storeToRefs(useDashboardStore())
</script>

<template>
  <DashboardCard
    :title="$t('dashboard.interfaces.title')"
    :error="error"
    :loaded="data !== null"
  >
    <v-table class="align-middle mb-0">
      <thead>
        <tr>
          <th scope="col">{{ $t('dashboard.interfaces.columns.interface') }}</th>
          <th scope="col">{{ $t('dashboard.interfaces.columns.status') }}</th>
          <th scope="col">{{ $t('dashboard.interfaces.columns.media') }}</th>
          <th scope="col">{{ $t('dashboard.interfaces.columns.addresses') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="item in data"
          :key="item.id"
        >
          <th scope="row">
            {{ item.name }}
            <small class="d-block font-weight-regular text-medium-emphasis">{{
              item.device
            }}</small>
          </th>
          <td>
            <BBadge :variant="item.up ? 'success' : 'danger'">{{
              item.status ?? $t('dashboard.interfaces.status_unknown')
            }}</BBadge>
          </td>
          <td>{{ item.media }}</td>
          <td>
            <div
              v-for="address in item.addresses"
              :key="address"
            >
              {{ address }}
            </div>
          </td>
        </tr>
      </tbody>
    </v-table>
  </DashboardCard>
</template>
