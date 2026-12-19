<script setup lang="ts">
/**
 * Charts side by side from `lg`, one below the other below that. Each chart
 * is in a `v-col` of the slot: its size is set here.
 */
const defaults = { VCol: { cols: 12, lg: 6 } }
</script>

<template>
  <v-row
    :gap="16"
    class="align-start mb-3"
  >
    <v-defaults-provider :defaults="defaults">
      <slot />
    </v-defaults-provider>
  </v-row>
</template>
