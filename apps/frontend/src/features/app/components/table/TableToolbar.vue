<script setup lang="ts" generic="T extends object">
import TableTools from './TableTools.vue'
import type { DataTableState } from './useDataTable'

/**
 * The bar above a table: search and filters on the left; at the right, list-wide
 * tools such as `CsvImportExport` (`tools`), then `TableTools`. The spacer keeps
 * the tools' items children of the bar, so a tool's error line can span it.
 */
defineProps<{ table?: DataTableState<T>; refreshable?: boolean; loading?: boolean }>()
const emit = defineEmits<{ refresh: [] }>()
defineSlots<{ default?(): unknown; tools?(): unknown }>()
</script>

<template>
  <div class="d-flex flex-wrap gap-2 mb-2">
    <slot />
    <div
      class="ms-auto"
      aria-hidden="true"
    />
    <slot name="tools" />
    <TableTools
      :table="table"
      :refreshable="refreshable"
      :loading="loading"
      @refresh="emit('refresh')"
    />
  </div>
</template>
