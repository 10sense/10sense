<script setup lang="ts">
import dotsImage from './placeholder-dots.svg'
import linesImage from './placeholder-lines.svg'

/**
 * Where a chart's plot will be, until it has values: a picture of one, without
 * any numbers, from the left edge on: there are no scale labels to leave room for.
 */
defineProps<{ height: number; dots?: boolean }>()
</script>

<template>
  <div
    class="pt-2 pr-3 pb-6"
    :style="{ height: `${height}px` }"
    aria-hidden="true"
  >
    <img
      :src="dots ? dotsImage : linesImage"
      class="plot-placeholder d-block w-100 h-100"
      alt=""
    />
  </div>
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
