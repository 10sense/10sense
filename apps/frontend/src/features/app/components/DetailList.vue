<script setup lang="ts">
/** Labelled details of a list row (a description list of label/value pairs). */
defineProps<{ items: [label: string, value: string][] }>()
</script>

<template>
  <dl class="row row-cols-2 g-1 mb-0">
    <template
      v-for="[label, value] in items"
      :key="label"
    >
      <dt class="col-5 font-weight-regular text-medium-emphasis">{{ label }}</dt>
      <dd class="col-7 mb-0 text-break">{{ value }}</dd>
    </template>
  </dl>
</template>
