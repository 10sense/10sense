<script setup lang="ts">
import { computed } from 'vue'
import { severityColor } from '@/features/app/components/table/status'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { loadGateways } from './data'
import { optionValue } from './options'
import { gatewayChoices, gatewaysOptions } from './schemas'

const props = defineProps<WidgetProps>()

const { data, error } = useWidgetPoll(loadGateways)

/** The gateways chosen in the options; all when none of them is left. */
const shown = computed(() => {
  if (!data.value) return []
  const choices = gatewayChoices(data.value)
  const option = { ...gatewaysOptions.gateways, choices, value: choices.map((c) => c.value) }
  const chosen = new Set(optionValue(option, props.config.gateways) as string[])
  return data.value.filter((gateway) => chosen.has(gateway.id))
})
</script>

<template>
  <WidgetFrame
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
          v-for="gateway in shown"
          :key="gateway.id"
        >
          <th scope="row">
            {{ gateway.name }}
            <span v-if="gateway.active">{{ $t('dashboard.gateways.active') }}</span>
            <small class="d-block font-weight-regular text-medium-emphasis">
              {{ gateway.interfaceName }} {{ gateway.address }}
            </small>
          </th>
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
  </WidgetFrame>
</template>
