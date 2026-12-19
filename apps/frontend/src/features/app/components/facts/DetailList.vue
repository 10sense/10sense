<script setup lang="ts">
import DetailItem from './DetailItem.vue'

/**
 * Labelled details, label beside value (a description list): short values,
 * e.g. in a list row. Pairs from `items`, or `DetailItem`s inside.
 */
defineProps<{ items?: [label: string, value: string][] }>()
defineSlots<{ default?(): unknown }>()
</script>

<template>
  <v-row
    tag="dl"
    :gap="4"
    class="ma-0"
  >
    <DetailItem
      v-for="[label, value] in items"
      :key="label"
      :label="label"
      >{{ value }}</DetailItem
    >
    <slot />
  </v-row>
</template>
