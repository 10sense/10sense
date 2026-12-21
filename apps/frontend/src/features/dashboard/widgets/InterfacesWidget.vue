<script setup lang="ts">
import { severityColor } from '@/features/app/components/table/status'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { loadInterfaces } from './data'

const { data, error } = useWidgetPoll(loadInterfaces)

defineProps<WidgetProps>()
</script>

<template>
  <WidgetFrame
    :error="error"
    :loaded="data !== null"
  >
    <v-table class="mb-0">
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
            <v-status-chip :color="severityColor(item.up ? 'success' : 'danger')">{{
              item.status ?? $t('dashboard.interfaces.status_unknown')
            }}</v-status-chip>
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
  </WidgetFrame>
</template>
