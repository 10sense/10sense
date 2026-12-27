<script setup lang="ts">
import type { PlotKind } from './chartjs'
import barsImage from './placeholder-bars.svg'
import dotsImage from './placeholder-dots.svg'
import doughnutImage from './placeholder-doughnut.svg'
import linesImage from './placeholder-lines.svg'

/**
 * Where a chart's plot will be, until it has values: a picture of one, without
 * any numbers, from the left edge on: there are no scale labels to leave room for.
 */
defineProps<{
  type: PlotKind
  /** Its width to its height: the chart's. */
  ratio: number
  /** Nothing loads: it does not pulse, as under the notice of a failed load. */
  still?: boolean
}>()

const images: Record<PlotKind, string> = {
  line: linesImage,
  scatter: dotsImage,
  bar: barsImage,
  doughnut: doughnutImage,
}
</script>

<template>
  <v-responsive
    :aspect-ratio="ratio"
    aria-hidden="true"
  >
    <!-- Stretched to the box, whatever the picture's own shape: a height in per cent needs a box that has one. -->
    <div class="position-absolute top-0 left-0 w-100 h-100 pt-2 pr-3 pb-6">
      <img
        :src="images[type]"
        class="d-block w-100 h-100"
        :class="{ 'plot-placeholder': !still }"
        alt=""
      />
    </div>
  </v-responsive>
</template>

<style scoped>
/* CSS kept: Vuetify has no pulse; v-skeleton-loader's shimmer only goes on its own boxes. */
.plot-placeholder {
  animation: pulse 2s ease-in-out infinite;
}
@keyframes pulse {
  50% {
    opacity: 0.6;
  }
}
@media (prefers-reduced-motion: reduce) {
  .plot-placeholder {
    animation: none;
  }
}
</style>
