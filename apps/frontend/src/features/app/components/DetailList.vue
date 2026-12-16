<script setup lang="ts">
/** Labelled details of a list row (a description list of label/value pairs). */
defineProps<{ items: [label: string, value: string][] }>()
</script>

<template>
  <dl class="dl-grid">
    <template
      v-for="[label, value] in items"
      :key="label"
    >
      <dt class="font-weight-regular text-medium-emphasis">{{ label }}</dt>
      <dd class="text-break">{{ value }}</dd>
    </template>
  </dl>
</template>
