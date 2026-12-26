<script setup lang="ts">
import { computed } from 'vue'
import { useIntervalFn, useNow } from '@vueuse/core'
import { formatDateTime, formatRelativeTime } from '@/lib/format'

/**
 * How long ago a time was ("5 seconds ago"), or how soon it comes ("in 3
 * hours"), kept up to date; hovering shows the time itself.
 */
const props = defineProps<{
  /** In milliseconds. */
  time: number
}>()

const now = useNow({ scheduler: (tick) => useIntervalFn(tick, 1000) })
/** A time just set may be ahead of the clock's last tick: that is now, not the future. */
const DRIFT = 2000
const text = computed(() => {
  const distance = props.time - now.value.getTime()
  return formatRelativeTime(distance > 0 && distance < DRIFT ? 0 : distance)
})
</script>

<template>
  <v-tooltip
    :text="formatDateTime(time)"
    location="top"
  >
    <template #activator="{ props: tip }">
      <time
        v-bind="tip"
        :datetime="new Date(time).toISOString()"
        >{{ text }}</time
      >
    </template>
  </v-tooltip>
</template>
