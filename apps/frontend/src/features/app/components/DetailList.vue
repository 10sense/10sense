<script setup lang="ts">
/** Labelled details of a list row (a description list of label/value pairs). */
defineProps<{ items: [label: string, value: string][] }>()
</script>

<template>
  <v-row
    tag="dl"
    dense
    class="mb-0"
  >
    <template
      v-for="[label, value] in items"
      :key="label"
    >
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
        >{{ value }}</v-col
      >
    </template>
  </v-row>
</template>
