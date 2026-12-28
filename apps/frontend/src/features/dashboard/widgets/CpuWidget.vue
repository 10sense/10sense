<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { getJson } from '@/lib/api'
import { formatPercent } from '@/lib/format'
import ChartView from '@/features/app/components/charts/ChartView.vue'
import { liveSource } from '@/features/app/components/charts/liveSource'
import { liveChart } from '@/features/app/components/charts/presets/liveChart'
import { CpuTypeSchema, CpuUsageEventSchema } from '@shared/zod/diagnostics/system.dto'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useResource } from '../composables/useResource'
import { useWidgetStream } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { readOption } from './options'
import { cpuGraphs, cpuOptions, type CpuGraph } from './schemas'

/**
 * Cpu.js: the CPU model, and a live graph of each share chosen (the total by
 * default), from the firewall's stream: a value a second.
 */
const props = defineProps<WidgetProps>()

/** Shown, in seconds; upstream's smoothie charts show about as much. */
const SECONDS = 30
/** A value a second: the next is there before it comes into view. */
const DELAY = 1500

type Sample = Record<CpuGraph, number> & { time: number }
const samples = shallowRef<Sample[]>([])

const { failed, paused } = useWidgetStream('/diagnostics/cpu_usage/stream', (data) => {
  const usage = CpuUsageEventSchema.parse(JSON.parse(data))
  const now = Date.now()
  const kept = samples.value.filter(({ time }) => now - time < (SECONDS + 5) * 1000)
  samples.value = [...kept, { time: now, ...usage }]
})

// Upstream reads it once, as the tile opens.
const { data: model, refresh } = useResource(
  async () => CpuTypeSchema.parse(await getJson('/diagnostics/cpu_usage/get_cputype'))[0] ?? ''
)
void refresh()

const percent = (value: number) => formatPercent(value / 100, 0)

const charts = computed(() => {
  const chosen = readOption(
    cpuOptions.graphs,
    props.config.graphs,
    [...cpuGraphs].map((value) => ({ value, label: value }))
  )
  return cpuGraphs
    .filter((graph) => Array.isArray(chosen) && chosen.includes(graph))
    .map((graph) => ({
      graph,
      config: liveChart(
        liveSource(['time', ...cpuGraphs], samples.value, [
          { name: graph, colorSlot: 2, value: graph, format: percent },
        ]),
        { seconds: SECONDS, delay: DELAY, format: percent, max: 100, step: 10 }
      ),
    }))
})
</script>

<template>
  <WidgetFrame
    :error="failed ? 'failed' : null"
    :loaded="samples.length > 0 || failed"
    :paused="paused"
  >
    <p
      v-if="model"
      class="text-body-small text-medium-emphasis mb-2"
    >
      {{ model }}
    </p>
    <div
      v-for="{ graph, config } in charts"
      :key="graph"
      class="mb-2"
    >
      <h3 class="text-title-small">{{ $t(`dashboard.cpu.graphs.${graph}`) }}</h3>
      <ChartView
        :label="$t(`dashboard.cpu.graphs.${graph}`)"
        :config="config"
        height="4rem"
      />
    </div>
  </WidgetFrame>
</template>
