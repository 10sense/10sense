<script setup lang="ts">
/** The facts of a status entry: two columns, `FactItem`s inside. */
defineSlots<{ default(): unknown }>()
</script>

<template>
  <v-row
    tag="dl"
    dense
    class="mb-0"
  >
    <slot />
  </v-row>
</template>
