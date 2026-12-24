<script setup lang="ts">
import { computed } from 'vue'

/**
 * The letters ifconfig sums up a station or network with, e.g. `EPS`, with a
 * tooltip that explains those it has.
 */
// To the chip, not the tooltip around it.
defineOptions({ inheritAttrs: false })
const props = defineProps<{
  codes: string
  /** Every letter's meaning, one per line: `E: …`. */
  help: string
}>()
const text = computed(() =>
  props.help
    .split('\n')
    .filter((line) => props.codes.includes(line.charAt(0)))
    .join('\n')
)
</script>

<template>
  <v-tooltip
    v-if="codes !== ''"
    :text="text"
    :disabled="text === ''"
    location="top"
    content-class="text-pre-line"
  >
    <template #activator="{ props: activator }">
      <v-chip
        v-bind="{ ...activator, ...$attrs }"
        class="px-4 text-body-small"
        color="info"
        tabindex="0"
        >{{ codes }}</v-chip
      >
    </template>
  </v-tooltip>
</template>
