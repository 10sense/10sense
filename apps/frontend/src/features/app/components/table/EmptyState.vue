<script setup lang="ts">
/**
 * What an empty list shows: one sentence. Goes in the `empty` slot of
 * `ListTable` or `DataTable`; the list's `AddButton` stays below its pager.
 */
defineProps<{ text: string }>()
</script>

<template>
  <p class="text-medium-emphasis mt-3 mb-0">{{ text }}</p>
</template>
