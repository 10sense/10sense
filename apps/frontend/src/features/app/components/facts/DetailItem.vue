<script setup lang="ts">
/** One label and its value in a `DetailList`, side by side. */
defineProps<{ label: string }>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <v-col
    tag="dt"
    cols="5"
    class="font-weight-regular text-medium-emphasis"
    >{{ label }}</v-col
  >
  <v-col
    tag="dd"
    cols="7"
    class="text-break"
  >
    <slot />
  </v-col>
</template>
