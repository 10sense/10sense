<script setup lang="ts">
import { computed } from 'vue'
import { formatBitrate } from '@/lib/format'
import ChartView from '@/features/app/components/charts/ChartView.vue'
import { liveChart } from '@/features/app/components/charts/presets/liveChart'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import { trafficSource } from '@/features/reporting/adapters/trafficSamples'
import { useTrafficStore } from '@/features/reporting/stores/traffic'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetTick } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { readOption } from './options'
import { trafficOptions } from './schemas'

/**
 * Traffic.js: the last 20 seconds of the chosen interfaces' traffic, in and
 * out, as the Traffic Graph page measures it. Upstream reads a stream that
 * measures every second; this polls the counters as often.
 */
const props = defineProps<WidgetProps>()

const POLL_SECONDS = 1
const SECONDS = 20
/** A poll's interval behind, and its answer time: the next value comes before it shows. */
const DELAY = POLL_SECONDS * 1000 + 500

const store = useTrafficStore()
useWidgetTick(async () => {
  await store.pollRates()
  return !store.error
}, POLL_SECONDS)

const colors = useNetworkInterfaceColors(() => store.interfaces.map(({ name }) => name))

const shown = computed(() => {
  const choices = store.interfaces.map(({ id, name }) => ({ value: id, label: name }))
  const chosen = readOption(trafficOptions.interfaces, props.config.interfaces, choices)
  return store.interfaces
    .filter(({ id }) => Array.isArray(chosen) && chosen.includes(id))
    .map(({ id, name }) => ({ id, name, colorSlot: colors.value.get(name) ?? 1 }))
})

const chart = (direction: 'in' | 'out') =>
  liveChart(trafficSource(store.rates, shown.value, direction), {
    seconds: SECONDS,
    delay: DELAY,
    format: formatBitrate,
  })
const charts = computed(() =>
  (['in', 'out'] as const).map((direction) => ({ direction, config: chart(direction) }))
)
</script>

<template>
  <WidgetFrame
    :error="store.error"
    :loaded="store.isLoaded"
  >
    <div
      v-for="{ direction, config } in charts"
      :key="direction"
      class="mb-2"
    >
      <h3 class="text-title-small">{{ $t(`dashboard.traffic_graph.${direction}`) }}</h3>
      <ChartView
        :label="$t(`dashboard.traffic_graph.${direction}`)"
        :config="config"
        height="8rem"
      />
    </div>
  </WidgetFrame>
</template>
