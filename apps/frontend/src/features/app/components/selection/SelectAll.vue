<script setup lang="ts">
import { inject } from 'vue'
import { BFormCheckbox } from 'bootstrap-vue-next'
import { selectionKey } from './context'

/** Selects, or clears, every visible item of the enclosing `SelectableList`. */
defineProps<{
  /** Accessible name, e.g. "Select all routes"; defaults to "Select all". */
  label?: string
}>()

const list = inject(selectionKey)!
</script>

<template>
  <BFormCheckbox
    :aria-label="label ?? $t('common.select_all')"
    :model-value="list.selection().allSelected"
    :indeterminate="list.selection().someSelected"
    @update:model-value="list.selection().setAll(!list.selection().allSelected)"
  />
</template>
