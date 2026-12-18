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
    class="plot-placeholder"
    :style="{ height: `${height}px` }"
    aria-hidden="true"
  >
    <img
      :src="dots ? dotsImage : linesImage"
      alt=""
    />
  </div>
</template>

<style scoped>
/* CSS kept: the pulse animation of the image, and padding that matches the charts' margins. */
.plot-placeholder {
  /* The margins of `LiveChart` and `TimeChart`, without the one for the labels. */
  padding: 8px 12px 24px 0;
}
img {
  display: block;
  width: 100%;
  height: 100%;
  animation: pulse 2s ease-in-out infinite;
}
@keyframes pulse {
  50% {
    opacity: 0.6;
  }
}
@media (prefers-reduced-motion: reduce) {
  img {
    animation: none;
  }
}
</style>
