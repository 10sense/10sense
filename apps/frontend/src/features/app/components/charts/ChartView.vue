<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import { useTheme } from 'vuetify'
import { usePreferredReducedMotion } from '@vueuse/core'
import { Chart } from 'vue-chartjs'
// Registers the parts of Chart.js that charts are drawn with.
import './chartjs'
import type { ChartConfig } from './chartjs'
import { paint, setChartDefaults } from './frame'

/**
 * A chart (Chart.js) on its own: a preset's configuration drawn in the
 * theme's colours, with a tooltip. `ChartFrame` puts it under a title; a
 * sparkline is one by itself. Updates keep the chart: lines hidden in its
 * legend stay hidden, and a live chart scrolls on.
 */
const {
  label,
  config,
  height,
  dimmed = false,
} = defineProps<{
  /** What it is a chart of, for screen readers. */
  label: string
  config: ChartConfig
  /** Of the plot: pixels, or a CSS length. */
  height: number | string
  /** Faded while it loads again. */
  dimmed?: boolean
}>()

const theme = useTheme()
const motion = usePreferredReducedMotion()

const still = computed(() => motion.value === 'reduce')
watchEffect(() => setChartDefaults(theme.current.value, { still: still.value }))
/**
 * Chart.js takes its defaults when a chart is made: a new one in the other
 * theme, or without motion. Rare enough that lines hidden in a legend may show again.
 */
const look = computed(() => `${theme.global.name.value}/${still.value}`)
const data = computed(() => ({
  ...config.data,
  datasets: config.data.datasets.map((set, i) => paint(theme.current.value, set, i)),
}))
</script>

<template>
  <!-- Chart.js sizes the canvas to a positioned box. -->
  <v-sheet
    :height="height"
    color="transparent"
    class="position-relative"
    :class="{ 'opacity-50': dimmed }"
  >
    <Chart
      :key="look"
      :type="config.type"
      :data="data as never"
      :options="config.options as never"
      :update-mode="config.updateMode"
      dataset-id-key="id"
      role="img"
      :aria-label="label"
    />
  </v-sheet>
</template>
