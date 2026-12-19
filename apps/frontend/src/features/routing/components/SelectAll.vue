<script setup lang="ts">
import { inject } from 'vue'
import { selectionKey } from './selection'

/** Selects, or clears, every visible item of the enclosing `SelectableList`. */
defineProps<{
  /** Accessible name, e.g. "Select all routes"; defaults to "Select all". */
  label?: string
}>()

const list = inject(selectionKey)!
</script>

<template>
  <v-checkbox-btn
    :aria-label="label ?? $t('common.select_all')"
    :model-value="list.selection().allSelected"
    :indeterminate="list.selection().someSelected"
    @update:model-value="list.selection().setAll(!list.selection().allSelected)"
  />
</template>
