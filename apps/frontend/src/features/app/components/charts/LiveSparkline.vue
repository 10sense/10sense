<script setup lang="ts">
import { computed } from 'vue'
import { useInterval } from '@vueuse/core'
import { dataColor } from '@/features/app/dataColors'
import type { LiveSeries } from './chart'

/** A small `LiveChart` of one line, without axes: a `v-sparkline`, one value a second. */
const props = defineProps<{
  points: LiveSeries['points']
  /** Colour slot (see `dataColor`). */
  colorSlot: number
  /** How much time it shows. */
  seconds: number
  /** How far it runs behind (ms), so that the next values are there before they scroll in. */
  delay: number
}>()

/** Drawn anew once a second. */
const tick = useInterval(1000)

/** The value at each of the last `seconds` seconds: the latest point at or before it. */
const values = computed(() => {
  void tick.value
  const end = Math.floor((Date.now() - props.delay) / 1000) * 1000
  const out: number[] = []
  let i = 0
  for (let n = props.seconds - 1; n >= 0; n--) {
    const time = end - n * 1000
    while (i < props.points.length && props.points[i]!.time <= time) i++
    out.push(i > 0 ? props.points[i - 1]!.value : 0)
  }
  return out
})
</script>

<template>
  <v-sparkline
    :model-value="values"
    :color="dataColor(colorSlot).color"
    :min="0"
    fill
    smooth
    aria-hidden="true"
  />
</template>
