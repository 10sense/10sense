<script setup lang="ts">
import { computed } from 'vue'

/**
 * A string on one line, cut in the middle when it does not fit: its start, an
 * ellipsis and its end. For keys, MAC and IPv6 addresses and the like, which
 * are told apart by both ends. The whole string stays in the DOM, for copying
 * and screen readers, and shows on hover.
 */
const props = defineProps<{ text: string }>()

/** In two halves, of whole code points: they share the width there is. */
const halves = computed(() => {
  const chars = Array.from(props.text)
  const middle = Math.ceil(chars.length / 2)
  return [chars.slice(0, middle).join(''), chars.slice(middle).join('')] as const
})
</script>

<template>
  <span
    class="middle-truncate d-flex"
    :title="text"
  >
    <span class="start">{{ halves[0] }}</span>
    <!-- Laid out from its end, so that it is its start that is cut off. -->
    <span class="end d-flex justify-end">{{ halves[1] }}</span>
  </span>
</template>

<style scoped>
.middle-truncate {
  min-width: 0;
}
/* `pre`, so that a space where the string is split is not lost. */
.start,
.end {
  overflow: hidden;
  white-space: pre;
}
.start {
  text-overflow: ellipsis;
}
</style>
