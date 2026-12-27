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
const props = defineProps<
  {
    /** What it is a chart of, for screen readers. */
    label: string
    config: ChartConfig
    /** Faded while it loads again. */
    dimmed?: boolean
  } & (
    | {
        /** Its width to its height: as wide as its place, and as high as that makes it. */
        ratio: number
        height?: never
      }
    | {
        /** A height of its own, as a CSS length: a sparkline's. */
        height: string
        ratio?: never
      }
  )
>()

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
  ...props.config.data,
  datasets: props.config.data.datasets.map((set, i) => paint(theme.current.value, set, i)),
}))
/** Chart.js keeps the ratio itself; it fills a box of a height of its own (the default, `frame`). */
const options = computed(() =>
  props.ratio === undefined
    ? props.config.options
    : { ...props.config.options, maintainAspectRatio: true, aspectRatio: props.ratio }
)
</script>

<template>
  <!-- Chart.js sizes the canvas to a positioned box. With a ratio the box has it too, before the chart is drawn. -->
  <v-responsive
    :aspect-ratio="ratio"
    :height="height"
    class="position-relative"
    :class="{ reloading: dimmed }"
  >
    <Chart
      :key="look"
      :type="config.type"
      :data="data as never"
      :options="options as never"
      :update-mode="config.updateMode"
      dataset-id-key="id"
      role="img"
      :aria-label="label"
    />
  </v-responsive>
</template>
