<script setup lang="ts">
import { computed } from 'vue'
import { formatBytes, formatNumber } from '@/lib/format'
import ChartView from '@/features/app/components/charts/ChartView.vue'
import { categorySource } from '@/features/app/components/charts/categorySource'
import { pie } from '@/features/app/components/charts/presets/pie'
import { useTranslation } from 'i18next-vue'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import { useTile, WIDE_COLUMNS, type WidgetProps } from './tile'
import { loadInterfaceCounters } from './data'

/**
 * InterfaceStatistics.js: each interface's counters as a table when the tile
 * is wide; else a donut of the packets each has moved.
 */
defineProps<WidgetProps>()

const { t } = useTranslation()
const { data, error } = useWidgetPoll(loadInterfaceCounters)
const { columns } = useTile()
const wide = computed(() => columns.value >= WIDE_COLUMNS)

const config = computed(() =>
  pie(
    categorySource(
      t('dashboard.interface_statistics.packets'),
      (data.value ?? [])
        .map(({ name, packetsIn, packetsOut }) => ({ label: name, value: packetsIn + packetsOut }))
        .sort((a, b) => b.value - a.value),
      formatNumber
    )
  )
)

const columnKeys = [
  'bytes_in',
  'bytes_out',
  'packets_in',
  'packets_out',
  'errors_in',
  'errors_out',
  'collisions',
] as const
</script>

<template>
  <WidgetFrame
    :error="error"
    :loaded="data !== null"
  >
    <v-table
      v-if="wide"
      density="compact"
      class="mb-0"
    >
      <thead>
        <tr>
          <th scope="col">{{ $t('dashboard.interface_statistics.columns.interface') }}</th>
          <th
            v-for="key in columnKeys"
            :key="key"
            scope="col"
            class="text-end"
          >
            {{ $t(`dashboard.interface_statistics.columns.${key}`) }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="item in data"
          :key="item.id"
        >
          <th scope="row">{{ item.name }}</th>
          <td class="text-end">{{ formatBytes(item.bytesIn) }}</td>
          <td class="text-end">{{ formatBytes(item.bytesOut) }}</td>
          <td class="text-end">{{ formatNumber(item.packetsIn) }}</td>
          <td class="text-end">{{ formatNumber(item.packetsOut) }}</td>
          <td class="text-end">{{ formatNumber(item.errorsIn) }}</td>
          <td class="text-end">{{ formatNumber(item.errorsOut) }}</td>
          <td class="text-end">{{ formatNumber(item.collisions) }}</td>
        </tr>
      </tbody>
    </v-table>
    <ChartView
      v-else
      :label="$t('dashboard.interface_statistics.packets')"
      :config="config"
      height="12rem"
    />
  </WidgetFrame>
</template>
